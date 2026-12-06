// The edit of a knowledge base kept in a Markdown folder (the promise in src/store/store.ts). Every write goes through the transaction (transaction.ts).
// Knows where each kind of note lives, how files are named, how wiki links point to notes, and how chiken.yaml and areas.md are written.

import fs from 'node:fs';
import path from 'node:path';
import YAML from 'yaml';
import { LAYOUT, headingsOf, linkRoot, mdFiles, readDataFolder, type DataFolder } from './read';
import { sectionOf } from '../markdown-body';
import { SETTABLE, fieldError, fieldValue, isList, settable } from './layout';
import { editFm, editFmDoc, keyOf, newMd, parseMd, yamlText } from './frontmatter';
import type { Tx } from './transaction';
import { langOf } from '../../i18n';
import { fail, notFound } from '../../runtime/errors';
import type { AreaFields, Edit, FieldRules, Fields, MilestoneFields, Snapshot, SourcePlace } from '../store';
import { ID_PATTERNS, noteKindOf, numberOf, type NoteKind } from '../../domain/ids';

// Characters not allowed in file names become U+30FB (katakana middle dot). The name is cut at 60 characters so the file name stays within the limits
// of file systems (255 bytes; a Japanese character takes 3). The name itself lives in the title line of the body, not in the file name
const NAME_MAX = 60;
export const safeName = (name: string) => [...name.replace(/[\\/:*?"<>|#^[\]]/g, '\u30fb').trim()].slice(0, NAME_MAX).join('').trim();

const FOLDER: Record<NoteKind, string> = { goal: LAYOUT.goals, problem: LAYOUT.problems, approach: LAYOUT.approaches, action: LAYOUT.actions, question: LAYOUT.questions };
// The folder of a collection under sources/, by its core kind
const COLLECTION_FOLDER: Record<string, string> = { event: 'events', series: 'series', book: 'books' };

// Puts a key into chiken.yaml before the first of the keys given (the long blocks at the end), or at the end
export function insertConfigKey(doc: YAML.Document, key: string, node: YAML.Node, before = ['milestones', 'tickets', 'checks', 'sections', 'vocab', 'exports']) {
  const items = (doc.contents as YAML.YAMLMap).items;
  const at = items.findIndex((p) => before.includes(String(keyOf(p))));
  const pair = doc.createPair(key, node);
  if (at >= 0) items.splice(at, 0, pair);
  else items.push(pair);
}
// lastIds as one line ({goal: 4, problem: 12, …})
export function lastIdsNode(doc: YAML.Document, ids: Partial<Record<NoteKind, number>>) {
  const node = doc.createNode(ids) as YAML.YAMLMap;
  node.flow = true;
  return node;
}

export const fieldRules: FieldRules = {
  settable,
  settableOf: (k) => SETTABLE[k],
  isList,
  value: fieldValue,
  error: fieldError,
};

export const snapshotOf = (v: DataFolder): Snapshot => ({
  kb: v.map,
  sourceIds: new Set(v.sourceOf.keys()),
  collections: v.collections,
  headings: headingsOf(v.config),
  lang: langOf(v.config.writtenIn),
  lastIds: v.config.lastIds ?? {},
});

export class FolderEdit implements Edit {
  readonly fieldRules = fieldRules;
  // The data folder as it was read last. Files are looked up in it, as the snapshot the edit sees
  private v: DataFolder;
  constructor(readonly tx: Tx, v?: DataFolder) { this.v = v ?? readDataFolder(tx.root); }

  get root() { return this.tx.root; }
  read(): Snapshot { this.v = readDataFolder(this.root); return snapshotOf(this.v); }
  // The snapshot of the data folder as read, without reading it again
  current(): Snapshot { return snapshotOf(this.v); }
  private rel(file: string) { return path.relative(this.root, file); }
  private fileOf(id: string) { return this.v.files.get(id) ?? notFound(`not found: ${id}`); }
  // Reads from the transaction rather than the disk so earlier edits in the same command are visible (on dry-run, edits do not reach the disk)
  private md(id: string) { const file = this.fileOf(id); return parseMd(this.tx.read(file), file); }

  has(id: string) { return this.v.files.has(id); }
  where(id: string) { return this.rel(this.fileOf(id)); }
  fields(id: string): Fields { return this.md(id).fm; }
  body(id: string) { return this.md(id).body; }
  section(id: string, heading: string) { return sectionOf(this.body(id), heading); }
  update(id: string, fn: (f: Fields) => boolean | void, opts: { body?: (b: string) => string } = {}) { return editFm(this.tx, this.fileOf(id), fn, opts); }

  create(kind: NoteKind, id: string, name: string, fields: Fields, body: string, opts: { mustBeNew?: boolean } = {}) {
    const file = path.join(this.root, FOLDER[kind], `${id} ${safeName(name)}.md`);
    if (opts.mustBeNew && fs.existsSync(file)) fail(`file already exists: ${file}`, 'exists');
    this.tx.writeRaw(file, newMd(fields, body));
    this.keepLastId(kind, id);
    return this.rel(file);
  }
  // Keeps the highest number given to the kind in chiken.yaml, so that a removed number is not given again (ADR-0096)
  private keepLastId(kind: NoteKind, id: string) {
    if (!ID_PATTERNS[kind].test(id)) return;
    const n = numberOf(kind, id);
    this.editConfig((doc) => {
      if ((Number(doc.getIn(['lastIds', kind])) || 0) >= n) return;
      if (!YAML.isMap(doc.get('lastIds'))) insertConfigKey(doc, 'lastIds', lastIdsNode(doc, {}));
      doc.setIn(['lastIds', kind], n);
    });
  }
  private sourceFile(place: SourcePlace, base: string) {
    if (!place.collection) return path.join(this.root, LAYOUT.sources, 'items', place.year, base);
    const c = this.v.collections.find((x) => x.id === place.collection) ?? notFound(`no such collection: ${place.collection}`, place.collection);
    return path.join(this.root, c.dir, place.note ? 'notes' : '', base);
  }
  createSource(place: SourcePlace, name: string, fields: Fields, body: string) {
    const file = this.sourceFile(place, `${safeName(name)}.md`);
    if (fs.existsSync(file)) fail(`file already exists: ${file}`, 'exists');
    this.tx.writeRaw(file, newMd(fields, body));
    return this.rel(file);
  }
  createCollection(base: string | undefined, name: string, fields: Fields, body: string) {
    const file = path.join(this.root, LAYOUT.sources, COLLECTION_FOLDER[base ?? ''] ?? 'collections', safeName(name), '_index.md');
    if (fs.existsSync(file)) fail(`file already exists: ${file}`, 'exists');
    this.tx.writeRaw(file, newMd(fields, body));
    return this.rel(file);
  }
  rename(id: string, name: string | undefined, fn: (f: Fields) => void, opts: { body?: (b: string) => string } = {}) {
    const file = this.fileOf(id);
    const to = name ? path.join(path.dirname(file), `${id} ${safeName(name)}.md`) : file;
    if (to !== file && fs.existsSync(to)) fail(`file already exists: ${to}`);
    editFm(this.tx, file, fn, { ...opts, to });
    const relinked = this.relinkFiles(file, to, [to]);
    return { file: this.rel(to), relinked };
  }
  moveSource(id: string, place: SourcePlace, fn: (f: Fields) => void) {
    const file = this.fileOf(id);
    const dest = this.sourceFile(place, path.basename(file));
    if (dest !== file && fs.existsSync(dest)) fail(`file already exists: ${dest}`, 'exists');
    editFm(this.tx, file, fn, { to: dest });
    return this.rel(dest);
  }
  relink(from: string, to: string) {
    const file = this.fileOf(from);
    return this.relinkFiles(file, this.fileOf(to), [file]);
  }
  // Repoints wiki links in the data folder (paths relative to linkBase, separated by /) from the from file to the to file
  private relinkFiles(from: string, to: string, skip: string[]): string[] {
    const base = linkRoot(this.root, this.v.config);
    const refOf = (f: string) => path.relative(base, f).replace(/\.md$/, '').split(path.sep).join('/');
    const oldRef = refOf(from);
    const newRef = refOf(to);
    const relinked: string[] = [];
    if (oldRef === newRef) return relinked;
    for (const f of mdFiles(this.root)) {
      if (skip.includes(f) || f.includes(`${path.sep}.chiken${path.sep}`)) continue;
      const text = this.tx.read(f);
      if (!text.includes(`[[${oldRef}`)) continue;
      this.tx.writeRaw(f, text.split(`[[${oldRef}`).join(`[[${newRef}`));
      relinked.push(this.rel(f));
    }
    return relinked;
  }
  remove(id: string) {
    const file = this.fileOf(id);
    // A note written by hand has no number kept yet: keep it as it goes
    const kind = noteKindOf(id);
    if (kind && path.dirname(file) === path.join(this.root, FOLDER[kind])) this.keepLastId(kind, id);
    this.tx.remove(file);
  }

  // Pictures of sources go to sources/covers/, named by the source ID (a collection ID joined with a hyphen), so moving a note leaves the path as it is
  putCover(id: string, data: Uint8Array, ext: string) {
    const file = path.join(this.root, LAYOUT.covers, `${id.replace('/', '-')}.${ext}`);
    this.tx.writeBytes(file, data);
    return this.rel(file).split(path.sep).join('/');
  }
  removeCover(id: string) {
    const cur = this.fields(id).cover;
    if (!cur) return;
    const file = path.resolve(this.root, String(cur));
    // Only files under sources/covers/ are removed; a cover written by hand elsewhere is left
    if (path.relative(path.join(this.root, LAYOUT.covers), file).startsWith('..') || !fs.existsSync(file)) return;
    this.tx.remove(file);
  }
  // Images of the material go to sources/images/, named by the source ID and a number (01, 02, ...), in one folder so their thumbnails never share a name
  putImage(id: string, n: number, data: Uint8Array, ext: string) {
    const file = path.join(this.root, LAYOUT.images, `${id.replace('/', '-')}-${String(n).padStart(2, '0')}.${ext}`);
    this.tx.writeBytes(file, data);
    return this.rel(file).split(path.sep).join('/');
  }
  removeImage(rel: string) {
    const file = path.resolve(this.root, rel);
    // Only files under sources/images/ are removed; an image written by hand elsewhere is left
    if (path.relative(path.join(this.root, LAYOUT.images), file).startsWith('..') || !fs.existsSync(file)) return;
    this.tx.remove(file);
  }

  // Milestones live in chiken.yaml. Edited as a YAML document, keeping comments and style
  private editConfig(fn: (doc: YAML.Document) => void) {
    const file = path.join(this.root, LAYOUT.config);
    const doc = YAML.parseDocument(this.tx.read(file));
    fn(doc);
    this.tx.writeRaw(file, yamlText(doc));
  }
  addMilestone(x: MilestoneFields) {
    this.editConfig((doc) => {
      let seq = doc.get('milestones');
      if (!YAML.isSeq(seq)) {
        seq = doc.createNode([]);
        insertConfigKey(doc, 'milestones', seq as YAML.Node, ['checks', 'sections', 'vocab', 'exports']);
      }
      const node = doc.createNode(x) as YAML.YAMLMap;
      node.flow = true;
      (seq as YAML.YAMLSeq).add(node);
    });
  }
  setMilestone(id: string, field: string, value: string | number | [number, number] | boolean | undefined) {
    this.editConfig((doc) => {
      const seq = doc.get('milestones') as YAML.YAMLSeq;
      const node = seq.items.find((n) => YAML.isMap(n) && String(n.get('id')) === id) as YAML.YAMLMap;
      if (value === undefined) node.delete(field);
      else node.set(field, value);
    });
  }
  removeMilestone(id: string) {
    this.editConfig((doc) => {
      const seq = doc.get('milestones') as YAML.YAMLSeq;
      seq.items = seq.items.filter((n) => !(YAML.isMap(n) && String(n.get('id')) === id));
      if (!seq.items.length) doc.delete('milestones');
    });
  }
  // Adds an area at the end of areas in areas.md (the order sets the screen order and colors). Comments and style are kept
  addArea(a: AreaFields) {
    const file = path.join(this.root, LAYOUT.areas);
    editFmDoc(this.tx, file, (doc) => {
      const areas = doc.get('areas') as { add: (x: unknown) => void } | undefined ?? fail(`${LAYOUT.areas} has no areas`);
      areas.add(doc.createNode({ id: a.id, name: a.name, ...(a.context ? { context: a.context } : {}), sum: a.sum }));
    });
    return LAYOUT.areas;
  }
}

// The transaction under an edit, for the commands that work on the files themselves (migrate)
export const txOf = (e: Edit): Tx => (e instanceof FolderEdit ? e.tx : fail('this command works only on a data folder'));
