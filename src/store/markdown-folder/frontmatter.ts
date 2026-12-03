// The one place that reads and writes the frontmatter and body of Markdown notes.
// read.ts (disk) and folder-edit.ts (inside a transaction) read; folder-edit.ts and migrate.ts write.
// Existing notes keep their frontmatter comments and style (order, inline lists); only changed fields are rewritten.
// Only new notes are written from scratch in a fixed style.

import YAML from 'yaml';
import type { Tx } from './transaction';

export type Fm = Record<string, unknown>;

// YAML output style. No line wrapping, no spaces inside the brackets of inline lists
const STYLE = { lineWidth: 0, flowCollectionPadding: false } as const;
export const yamlText = (doc: YAML.Document) => doc.toString(STYLE);

// Lists of only short strings or numbers are written inline
const flowShort = (node: YAML.Node | YAML.Document) => YAML.visit(node, { Seq(_, n) { if (n.items.every((x) => YAML.isScalar(x) && String(x.value).length <= 32)) n.flow = true; } });

// Splits into frontmatter and body, normalizing line endings to LF. fm is null without frontmatter
export function splitMd(raw: string): { fm: string | null; body: string } {
  const text = raw.replace(/\r\n/g, '\n');
  const m = /^---\n([\s\S]*?)\n---\n?/.exec(text);
  return m ? { fm: m[1], body: text.slice(m[0].length) } : { fm: null, body: text };
}

export function parseMd(raw: string, file: string): { fm: Fm; body: string } {
  const { fm, body } = splitMd(raw);
  if (fm === null) return { fm: {}, body };
  try {
    return { fm: (YAML.parse(fm) ?? {}) as Fm, body };
  } catch (e) {
    throw new Error(`${file}: cannot read the frontmatter YAML (check for leftover git conflict markers)\n${(e as Error).message}`);
  }
}

// Empty values (undefined, null, empty lists) are not written
const empty = (v: unknown) => v === undefined || v === null || (Array.isArray(v) && !v.length);

// Content of a new note
export function newMd(fm: Fm, body: string): string {
  const doc = new YAML.Document(Object.fromEntries(Object.entries(fm).filter(([, v]) => !empty(v))));
  flowShort(doc);
  return `---\n${yamlText(doc)}---\n\n${body.replace(/^\n+/, '').replace(/\s*$/, '\n')}`;
}

export const keyOf = (p: YAML.Pair) => (YAML.isScalar(p.key) ? p.key.value : p.key);

// Edits the frontmatter as a YAML document (when touching the structure rather than values, such as inserting into a list). Nothing is written if fn returns false
export function editFmDoc(tx: Tx, file: string, fn: (doc: YAML.Document) => boolean | void, opts: { body?: (b: string) => string; to?: string } = {}): boolean {
  const { fm, body } = splitMd(tx.read(file));
  if (fm === null) throw new Error(`${file} has no frontmatter`);
  const doc = YAML.parseDocument(fm);
  if (fn(doc) === false && !opts.body && !opts.to) return false;
  const text = `---\n${yamlText(doc)}---\n${opts.body ? opts.body(body) : body}`;
  const to = opts.to ?? file;
  if (to !== file) tx.remove(file);
  tx.writeRaw(to, text);
  return true;
}

// Edits frontmatter values. fn changes the values and may return false if nothing changed.
// Only changed fields are rewritten; deleted and emptied fields are removed. New fields go where the earliest deleted field was, or at the end.
// body edits the body too, and to moves the file (on rename, or when a source ID changes)
export function editFm(tx: Tx, file: string, fn: (fm: Fm) => boolean | void, opts: { body?: (b: string) => string; to?: string } = {}): boolean {
  let changed = false;
  const wrote = editFmDoc(tx, file, (doc) => {
    const fm = (doc.toJS() ?? {}) as Fm;
    if (fn(fm) === false) return false;
    const orig = (doc.toJS() ?? {}) as Fm;
    const items = (doc.contents as YAML.YAMLMap).items;
    const gone = Object.keys(orig).filter((k) => !(k in fm) || empty(fm[k]));
    let slot = gone.length ? Math.min(...gone.map((k) => items.findIndex((p) => keyOf(p) === k))) : -1;
    for (const k of gone) { doc.delete(k); changed = true; }
    for (const [k, v] of Object.entries(fm)) {
      if (empty(v) || JSON.stringify(orig[k]) === JSON.stringify(v)) continue;
      const node = doc.createNode(v) as YAML.Node;
      flowShort(node);
      if (!(k in orig) && slot >= 0) items.splice(slot++, 0, doc.createPair(k, node));
      else doc.set(k, node);
      changed = true;
    }
    return changed;
  }, opts);
  return wrote;
}
