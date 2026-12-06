// Venue photos. Assigned to sessions by capture time per collection; thumbnails and large views are written to thumbs/ in the photo folder.
// Capture times are cached in thumbs/shots.json and not reread while file size and mtime are unchanged (reading one by one takes 6 seconds for 150 photos)

import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import exifr from 'exifr';
import sharp from 'sharp';
import type { Session } from '../domain/types';
import type { Collection, DataFolder } from '../store/markdown-folder/read';

async function shotTime(file: string): Promise<Date | null> {
  try {
    const head = fs.readFileSync(file).subarray(0, 256 * 1024);
    const exif = await exifr.parse(head, ['DateTimeOriginal']);
    if (exif?.DateTimeOriginal instanceof Date) return exif.DateTimeOriginal;
  } catch {
    // Images without EXIF (screenshots) fall through to the creation time below
  }
  try {
    const out = execFileSync('mdls', ['-raw', '-name', 'kMDItemContentCreationDate', file], { encoding: 'utf8' }).trim();
    if (out && out !== '(null)') return new Date(out.replace(' +0000', 'Z').replace(' ', 'T'));
  } catch {
    // Without mdls, use the creation time
  }
  return fs.statSync(file).birthtime;
}

export const SHOTS = 'shots.json';
type ShotEntry = { size: number; mtime: number; at: string | null };
const isoOf = (d: Date | null) => (d && !Number.isNaN(d.getTime()) ? d.toISOString() : null);

// Looks up capture times in thumbs/shots.json of the photo folder. Rereads only missing ones and those whose size or mtime changed, and writes back
export async function shotTimes(files: string[], cacheFile: string): Promise<Map<string, Date | null>> {
  let cache: Record<string, ShotEntry> = {};
  try { cache = JSON.parse(fs.readFileSync(cacheFile, 'utf8')); } catch { /* reread if missing or broken */ }
  const next: Record<string, ShotEntry> = {};
  const out = new Map<string, Date | null>();
  let changed = false;
  for (const f of files) {
    const st = fs.statSync(f);
    const key = path.basename(f);
    const hit = cache[key];
    const e = hit && hit.size === st.size && hit.mtime === st.mtimeMs ? hit : { size: st.size, mtime: st.mtimeMs, at: isoOf(await shotTime(f)) };
    if (e !== hit) changed = true;
    next[key] = e;
    out.set(f, e.at ? new Date(e.at) : null);
  }
  if (changed || Object.keys(cache).length !== files.length) {
    fs.mkdirSync(path.dirname(cacheFile), { recursive: true });
    fs.writeFileSync(cacheFile, `${JSON.stringify(next, null, 1)}\n`);
  }
  return out;
}

// Made again when the image is newer than what was made from it, so an image replaced in place (a face painted over) does not go out as the old one
async function resized(src: string, thumbs: string, size: number, quality: number, tag: string): Promise<string> {
  const dst = path.join(thumbs, `${path.parse(src).name}_${tag}.jpg`);
  if (!fs.existsSync(dst) || fs.statSync(dst).mtimeMs < fs.statSync(src).mtimeMs) {
    fs.mkdirSync(thumbs, { recursive: true });
    // Read as bytes: the image library keeps files it opened by name, and would give back the old image after a replacement in a long-running serve
    await sharp(fs.readFileSync(src)).rotate().resize(size, size, { fit: 'inside', withoutEnlargement: true }).jpeg({ quality }).toFile(dst);
  }
  return dst;
}

async function assignPhotos(photosDir: string, collection: Collection, sessions: Session[]): Promise<Record<string, string[]>> {
  const files = fs
    .readdirSync(photosDir)
    .filter((f) => /^IMG_\d+\.(jpe?g|png|heic)$/i.test(f))
    .sort()
    .map((f) => path.join(photosDir, f));
  const minutes = collection.sessionMinutes ?? 45;
  // Session dates carry a UTC offset (ADR-0016), so they convert to times directly
  const slots = sessions.filter((s) => s.firsthand).map((s) => {
    const start = new Date(s.at).getTime();
    return { id: s.id, start, end: start + minutes * 60_000 };
  });
  const got: Record<string, string[]> = Object.fromEntries(slots.map((s) => [s.id, []]));
  const times = await shotTimes(files, path.join(photosDir, 'thumbs', SHOTS));
  for (const f of files) {
    const t = times.get(f);
    if (!t) continue;
    const slot = slots.find((s) => t.getTime() >= s.start && t.getTime() < s.end);
    if (slot) got[slot.id].push(f);
  }
  return got;
}

// Writes thumbnails and large views as files, loaded by paths relative to the built HTML.
// In a zip, the same images are copied under assets/ and the paths in the HTML rewritten (writeSite).
// A photo that cannot be read (a HEIC the image library cannot decode) is left out with a note, and does not stop the build
async function photosFor(thumbs: string, srcs: string[], log: (s: string) => void): Promise<{ t: string; f: string }[]> {
  const out: { t: string; f: string }[] = [];
  for (const src of srcs) {
    try {
      out.push({ t: await resized(src, thumbs, 560, 72, 't'), f: await resized(src, thumbs, 1800, 78, 'f') });
    } catch (err) {
      log(`left out the photo ${path.basename(src)}: ${(err as Error).message}`);
    }
  }
  return out;
}

export type Photo = { t: string; f: string };

// The thumbnail of the picture of a source (ADR-0050), written to thumbs/ next to it. The cards show only the thumbnail
export const coverThumb = (file: string) => resized(file, path.join(path.dirname(file), 'thumbs'), 560, 72, 't');

// The thumbnail and large view of an image of the material of a source (ADR-0054), written to thumbs/ next to it. Slides need the large view to be read
export const imagePhoto = async (file: string): Promise<Photo> => {
  const thumbs = path.join(path.dirname(file), 'thumbs');
  return { t: await resized(file, thumbs, 560, 72, 't'), f: await resized(file, thumbs, 1800, 78, 'f') };
};

// Photos are assigned to sessions by capture time per collection. Thumbnails and large views are written to thumbs/ in the photo folder
export async function preparePhotos(v: DataFolder, log: (s: string) => void = console.error): Promise<Map<string, Photo[]>> {
  const photoOf = new Map<string, Photo[]>();
  for (const b of v.collections.filter((x) => x.photos)) {
    const dir = path.resolve(v.root, b.dir, b.photos!);
    const sessions = v.map.sessions.filter((s) => v.sourceOf.get(v.map.sources.find((x) => x.session === s.id)?.id ?? '') === b.id);
    const assigned = await assignPhotos(dir, b, sessions);
    for (const [sid, files] of Object.entries(assigned)) photoOf.set(sid, await photosFor(path.join(dir, 'thumbs'), files, log));
  }
  return photoOf;
}

