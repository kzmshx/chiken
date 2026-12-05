// Sources and collections: adding, moving to another ID, removing, and repointing what refers to them

import type { Edit, Snapshot } from '../store/store';
import { TAKEN, baseOf } from '../domain/fixed-values';
import { localDate } from '../domain/levels';
import { today, touch } from './shared';
import { fail, notFound } from '../runtime/errors';

const SHORT_ID = /^[a-z0-9][a-z0-9-]*$/;

// Creates a source skeleton: inside a collection (notes among its notes), or among the sources of its year for a source without a collection.
// Dates are --at (the date of the source itself) and --taken-at (the day it was taken). A source in an event with a date and time becomes a session (ADR-0016)
// The result of a trial is kept as a record note (--type record) with --action (ADR-0015)
export function addSource(e: Edit, s: Snapshot, a: { medium: string; title: string; id: string; collection?: string; type?: string; taken?: string; at?: string; takenAt?: string; file?: string; url?: string; org?: string; who?: string; action?: string }) {
  const media = s.kb.vocab.medium.map((x) => x.id);
  if (!media.includes(a.medium)) fail(`medium must be one of: ${media.join(', ')} (to add one, use vocab.medium in chiken.yaml)`);
  const note = baseOf(s.kb.vocab.medium, a.medium) === 'note';
  if (!note && !a.taken) fail(`--taken is required (${TAKEN.join(', ')})`);
  if (!SHORT_ID.test(a.id)) fail(`--id takes lowercase letters, digits and hyphens: ${a.id}`);
  if (a.action && (!note || a.type !== 'record')) fail('--action goes on a record note (source add note --type record)');
  if (a.action && !s.kb.actions.some((x) => x.id === a.action)) notFound(`no such action: ${a.action}`);
  for (const [f, x] of [['taken', a.taken], ['at', a.at], ['takenAt', a.takenAt]] as const) { const bad = e.fieldRules.error('source', f, x); if (bad) fail(bad); }
  let id = a.id;
  if (a.collection) {
    const b = s.collections.find((x) => x.id === a.collection) ?? notFound(`no such collection: ${a.collection} (collections: ${s.collections.map((x) => x.id).join(', ') || 'none'})`);
    if (a.at?.includes('T') && b.dates?.length && !b.dates.includes(a.at.slice(0, 10))) fail(`${a.at.slice(0, 10)} is not in the dates of ${b.id} (dates in _index.md: ${b.dates.join(', ')})`);
    id = `${b.id}/${a.id}`;
  }
  if (s.sourceIds.has(id)) fail(`duplicate source ID: ${id}`, 'exists');
  const file = e.createSource({ collection: a.collection, note, year: (a.at ?? today()).slice(0, 4) }, a.file ?? a.title, { id, medium: a.medium, type: a.type, taken: note ? undefined : a.taken, title: a.title, org: a.org, who: a.who, at: a.at, takenAt: a.takenAt, url: a.url, action: a.action }, `# ${a.title}\n`);
  return { id, file };
}

// Adds a collection. An event is kept under the name "YYYY-MM name" by default
export function addCollection(e: Edit, s: Snapshot, a: { id: string; name: string; kind: string; type?: string; dates?: string[]; dir?: string; url?: string }) {
  if (!SHORT_ID.test(a.id)) fail(`--id takes lowercase letters, digits and hyphens: ${a.id}`);
  if (s.collections.some((c) => c.id === a.id)) fail(`duplicate collection ID: ${a.id}`, 'exists');
  const kinds = s.kb.vocab.collection.map((x) => x.id);
  if (!kinds.includes(a.kind)) fail(`collection kind must be one of: ${kinds.join(', ')} (to add one, use vocab.collection in chiken.yaml)`);
  for (const d of a.dates ?? []) if (!/^\d{4}-\d{2}-\d{2}$/.test(d) || Number.isNaN(Date.parse(d))) fail(`--dates takes comma-separated YYYY-MM-DD: ${d}`);
  const base = baseOf(s.kb.vocab.collection, a.kind);
  const dates = a.dates?.length ? [...a.dates].sort() : undefined;
  const name = a.dir ?? (base === 'event' && dates ? `${dates[0].slice(0, 7)} ${a.name}` : a.name);
  const file = e.createCollection(base, name, { id: a.id, kind: a.kind, type: a.type, name: a.name, dates, url: a.url }, `# ${a.name}\n`);
  return { id: a.id, file };
}

// Repoints references to a source ID (refs of other sources, found of problems, collection summaries) to to, or removes them.
// Insight links live with the source, so they move with it (ADR-0034)
export function retargetSource(e: Edit, s: Snapshot, id: string, to: string | null) {
  const touched: string[] = [];
  for (const x of s.kb.sources.filter((y) => y.id !== id && s.kb.sourceLinks.some((l) => l.from === y.id && l.to === id))) {
    touch(e, s, x.id, (fm) => { fm.refs = ((fm.refs as { id: string }[] | undefined) ?? []).flatMap((r) => (r.id === id ? (to ? [{ ...r, id: to }] : []) : [r])); });
    touched.push(x.id);
  }
  for (const p of s.kb.problems.filter((x) => x.found === id)) {
    touch(e, s, p.id, (fm) => { if (to) fm.found = to; else delete fm.found; });
    touched.push(p.id);
  }
  for (const c of s.collections) {
    const hit = e.update(c.id, (fm) => {
      const themes = (fm.summary as { themes?: { items?: { sessions?: string[] }[] }[] } | undefined)?.themes ?? [];
      let changed = false;
      for (const t of themes) for (const it of t.items ?? []) {
        if (!it.sessions?.includes(id)) continue;
        it.sessions = it.sessions.map((x) => (x === id ? to : x)).filter((x): x is string => !!x);
        changed = true;
      }
      return changed;
    });
    if (hit) touched.push(c.id);
  }
  return touched;
}

// Removes a source, along with references to its insights
export function rmSource(e: Edit, s: Snapshot, id: string) {
  if (!e.has(id)) notFound(`no such source: ${id}`, id);
  if (!s.sourceIds.has(id)) fail(`${id} is not a source`);
  const touched = retargetSource(e, s, id, null);
  e.removeCover(id);
  for (const x of imagesOf(e, id)) e.removeImage(x);
  e.remove(id);
  return { id, touched };
}

// Changes a source ID. <collection>/<short name> moves it into that collection; a short name alone moves it among the sources of its year.
// Insight numbers stay; references (<ID>#<n>) are repointed
export function mvSource(e: Edit, s: Snapshot, id: string, to: string) {
  if (!e.has(id)) notFound(`no such source: ${id}`, id);
  if (!s.sourceIds.has(id)) fail(`${id} is not a source`);
  if (!/^[a-z0-9][a-z0-9-]*(\/[a-z0-9][a-z0-9-]*)?$/.test(to)) fail(`the new ID is <short name> or <collection>/<short name> (lowercase letters, digits and hyphens): ${to}`);
  if (to === id) return { id, to, file: e.where(id), touched: [] as string[] };
  if (s.sourceIds.has(to)) fail(`duplicate source ID: ${to}`, 'exists');
  const fm = e.fields(id);
  const note = baseOf(s.kb.vocab.medium, String(fm.medium ?? 'article')) === 'note';
  const cid = to.includes('/') ? to.split('/')[0] : null;
  if (cid && !s.collections.some((x) => x.id === cid)) notFound(`no such collection: ${cid}`, cid);
  const file = e.moveSource(id, { collection: cid ?? undefined, note, year: String(fm.at ?? localDate()).slice(0, 4) }, (f) => { f.id = to; });
  const touched = retargetSource(e, s, id, to);
  return { id, to, file, touched };
}

// Sets the picture of a source (ADR-0050): keeps the image where the store keeps pictures and writes its path in cover.
// The image itself is taken by the caller (the CLI reads a file or the og:image of the page), since an edit does not reach the network
export const COVER_TYPES: Record<string, string> = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/gif': 'gif', 'image/avif': 'avif' };
export function setCover(e: Edit, s: Snapshot, id: string, image: { data: Uint8Array; ext: string; from: string }) {
  if (!e.has(id)) notFound(`no such source: ${id}`, id);
  if (!s.sourceIds.has(id)) fail(`${id} is not a source`);
  if (!Object.values(COVER_TYPES).includes(image.ext)) fail(`a cover is one of ${Object.values(COVER_TYPES).join(', ')}: ${image.from}`);
  const was = e.fields(id).cover;
  const cover = `${id.replace('/', '-')}.${image.ext}`;
  if (was && !String(was).endsWith(`/${cover}`)) e.removeCover(id); // A picture of another kind (png → jpg) is replaced
  const file = e.putCover(id, image.data, image.ext);
  e.update(id, (f) => { if (f.cover === file) return false; f.cover = file; });
  return { id, cover: file, from: image.from };
}

// The images of the material of a source (ADR-0054): slides or pages kept in order, shown in the detail panel and, without a cover, on the card.
// Like a cover, the image is taken by the caller; an edit only keeps it
const imagesOf = (e: Edit, id: string): string[] => { const v = e.fields(id).images; return Array.isArray(v) ? v.map(String) : []; };

export function addImages(e: Edit, s: Snapshot, id: string, images: { data: Uint8Array; ext: string; from: string }[]) {
  if (!e.has(id)) notFound(`no such source: ${id}`, id);
  if (!s.sourceIds.has(id)) fail(`${id} is not a source`);
  for (const x of images) if (!Object.values(COVER_TYPES).includes(x.ext)) fail(`an image is one of ${Object.values(COVER_TYPES).join(', ')}: ${x.from}`);
  const was = imagesOf(e, id);
  // Numbers go on from the largest kept, so removing one in the middle does not reuse its name
  let n = Math.max(0, ...was.map((x) => Number(/-(\d+)\.[a-z]+$/.exec(x)?.[1] ?? 0)));
  const added = images.map((x) => e.putImage(id, ++n, x.data, x.ext));
  e.update(id, (f) => { f.images = [...was, ...added]; });
  return { id, added, from: images.map((x) => x.from), images: [...was, ...added] };
}

// which: the number in the list (1 for the first) or the path written in images
export function rmImage(e: Edit, s: Snapshot, id: string, which: string) {
  if (!e.has(id)) notFound(`no such source: ${id}`, id);
  if (!s.sourceIds.has(id)) fail(`${id} is not a source`);
  const was = imagesOf(e, id);
  const i = /^\d+$/.test(which) ? Number(which) - 1 : was.indexOf(which);
  if (i < 0 || i >= was.length) notFound(`${id} has no image ${which} (it has ${was.length})`, which);
  e.removeImage(was[i]);
  const rest = was.filter((_, k) => k !== i);
  e.update(id, (f) => { f.images = rest.length ? rest : undefined; });
  return { id, removed: was[i], images: rest };
}

// The key points of a source (points in the frontmatter), one per line, replaced as a whole. No lines removes them
export function setSourcePoints(e: Edit, s: Snapshot, id: string, points: string[]) {
  if (!e.has(id)) notFound(`no such source: ${id}`, id);
  if (!s.sourceIds.has(id)) fail(`${id} is not a source`);
  const xs = points.map((x) => x.replace(/^\s*[-*]\s+/, '').trim()).filter(Boolean);
  e.update(id, (fm) => { if (xs.length) fm.points = xs; else delete fm.points; });
  return { id, points: xs };
}

// The body of a source (the Markdown under the frontmatter), replaced as a whole. The frontmatter, with its insights, stays as it is
export function setSourceBody(e: Edit, s: Snapshot, id: string, body: string) {
  if (!e.has(id)) notFound(`no such source: ${id}`, id);
  if (!s.sourceIds.has(id)) fail(`${id} is not a source`);
  const text = body.replace(/\s+$/, '');
  e.update(id, () => {}, { body: () => (text ? `${text}\n` : '') });
  return { id, chars: text.length };
}
