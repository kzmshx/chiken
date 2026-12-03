// Builds the data passed from the data folder to the screen (Payload). Used by exports (build.ts) and edit mode (src/server/server.ts).
// Narrows the knowledge base (scope.ts), assigns photos (photos.ts) and lays out the diagrams (flow.ts).

import type { LaidOutKnowledgeBase, Payload } from '../screen/payload';
import { collectionLabel } from '../domain/fixed-values';
import { catalogOf, langOf } from '../i18n';
import { resolveVocab, type ExportConf, type DataFolder } from '../store/markdown-folder/read';
import { flowLayouts } from './flow';
import { narrow, toSummary } from './scope';
import { coverThumb, imagePhoto, type Photo } from './photos';

// Payload of one export. photoUrl turns a photo's absolute file path into a URL the screen loads
export async function makePayload(v: DataFolder, e: ExportConf, photoOf: Map<string, Photo[]>, photoUrl: (abs: string) => string, log: (s: string) => void = console.log): Promise<{ payload: Payload; map: LaidOutKnowledgeBase; used: Set<string> }> {
  // An export pointing to a missing rule set is an error in the check, and the build stops there
  const rules = e.rules ? v.config.rules?.[e.rules] : undefined;
  // Screen language (ADR-0028): the export's lang, else the data folder's. Display names of core values are looked up again in it, then rules apply (errors were reported on reading)
  const lang = langOf(e.lang ?? v.config.lang);
  const c = catalogOf(lang);
  const m: LaidOutKnowledgeBase = narrow({ ...v, map: { ...v.map, vocab: resolveVocab(v.config.vocab, [], lang) } }, e, rules, log);
  const photosUsed = new Set<string>();
  m.sessions = m.sessions.map((s) => {
    const ph = photoOf.get(s.id) ?? [];
    for (const p of ph) { photosUsed.add(p.t); photosUsed.add(p.f); }
    return { ...s, photos: ph.map((p) => ({ t: photoUrl(p.t), f: photoUrl(p.f) })) };
  });
  // The pictures of sources (ADR-0050) go as thumbnails. A picture that cannot be read is left out with a note, and does not stop the build
  m.sources = await Promise.all(m.sources.map(async (s) => {
    if (!s.cover) return s;
    try {
      const t = await coverThumb(s.cover);
      photosUsed.add(t);
      return { ...s, cover: photoUrl(t) };
    } catch (err) {
      log(`left out the cover of ${s.id}: ${(err as Error).message}`);
      const { cover: _c, ...rest } = s;
      return rest;
    }
  }));
  // The images of the material (ADR-0054) go as thumbnails and large views, like venue photos. The file paths do not go into the export
  m.sources = await Promise.all(m.sources.map(async ({ images, ...s }) => {
    if (!images?.length) return s;
    const pictures: Photo[] = [];
    for (const f of images) {
      try {
        const p = await imagePhoto(f);
        photosUsed.add(p.t); photosUsed.add(p.f);
        pictures.push({ t: photoUrl(p.t), f: photoUrl(p.f) });
      } catch (err) {
        log(`left out an image of ${s.id}: ${(err as Error).message}`);
      }
    }
    return pictures.length ? { ...s, pictures } : s;
  }));
  m.flow = await flowLayouts(m); // Problems and actions differ per export, so lay out with the narrowed data
  // Collections in scope. A collection with no sources left is not shown
  const used = new Set(m.sources.map((s) => s.collection).filter(Boolean));
  const collections = v.collections.filter((b) => (!e.sources || e.sources.includes(b.id)) && used.has(b.id)).map((b) => ({
    id: b.id, name: b.name, kind: b.kind, type: b.type, dates: b.dates, kindLabel: collectionLabel(c, m.vocab, b.kind, b.type),
    summary: toSummary(b.summary, rules),
  }));
  // Map name. If all areas in the export belong to one context, it takes that context's name
  const ctxIds = [...new Set(m.areas.map((a) => a.context).filter(Boolean))];
  const ctx = ctxIds.length === 1 && m.areas.every((a) => a.context === ctxIds[0]) ? m.contexts.find((c) => c.id === ctxIds[0]) : undefined;
  const payload: Payload = {
    lang,
    title: e.title,
    map: m,
    collections,
    front: {
      home: (e.start ?? (e.sources?.length ? 'sources' : 'problems')) === 'sources' ? 'cover' : 'summary',
      library: e.sources?.length === 1 && collections.length === 1 ? collections[0].name : c.side.library,
      map: ctx ? c.side.problemsOf(ctx.name) : c.side.problems,
      context: ctx?.name,
    },
  };
  return { payload, map: m, used: photosUsed };
}
