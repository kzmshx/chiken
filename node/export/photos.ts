// 会場の写真。まとまりごとに撮影時刻でセッションに割り当て、縮小画像と大きく見る画像を写真のフォルダの thumbs/ に書く。
// 撮影時刻も thumbs/shots.json に残し、ファイルの大きさと更新日時が同じなら読み直さない（1 枚ずつ読むと、150 枚で 6 秒かかる）

import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import exifr from 'exifr';
import sharp from 'sharp';
import type { Session } from '../../schema/types';
import type { Collection, Root } from '../root/read';

async function shotTime(file: string): Promise<Date | null> {
  try {
    const head = fs.readFileSync(file).subarray(0, 256 * 1024);
    const exif = await exifr.parse(head, ['DateTimeOriginal']);
    if (exif?.DateTimeOriginal instanceof Date) return exif.DateTimeOriginal;
  } catch {
    // EXIF のない画像（画面の写し）は下の作成日時に回す
  }
  try {
    const out = execFileSync('mdls', ['-raw', '-name', 'kMDItemContentCreationDate', file], { encoding: 'utf8' }).trim();
    if (out && out !== '(null)') return new Date(out.replace(' +0000', 'Z').replace(' ', 'T'));
  } catch {
    // mdls がない環境では作成日時を使う
  }
  return fs.statSync(file).birthtime;
}

export const SHOTS = 'shots.json';
type ShotEntry = { size: number; mtime: number; at: string | null };
const isoOf = (d: Date | null) => (d && !Number.isNaN(d.getTime()) ? d.toISOString() : null);

// 撮影時刻を、写真のフォルダの thumbs/shots.json から引く。ないものと、大きさか更新日時が変わったものだけ読み直して書き戻す
export async function shotTimes(files: string[], cacheFile: string): Promise<Map<string, Date | null>> {
  let cache: Record<string, ShotEntry> = {};
  try { cache = JSON.parse(fs.readFileSync(cacheFile, 'utf8')); } catch { /* ない・壊れているときは読み直す */ }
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

async function resized(src: string, thumbs: string, size: number, quality: number, tag: string): Promise<string> {
  const dst = path.join(thumbs, `${path.parse(src).name}_${tag}.jpg`);
  if (!fs.existsSync(dst)) {
    fs.mkdirSync(thumbs, { recursive: true });
    await sharp(src).rotate().resize(size, size, { fit: 'inside', withoutEnlargement: true }).jpeg({ quality }).toFile(dst);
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
  // セッションの日時は時差つき（ADR-0016）なので、そのまま時刻に直せる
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

// 縮小画像と大きく見る画像をファイルにして、書き出す HTML からの相対パスで読む。
// zip では、同じ画像を assets/ の下に写し、HTML の中のパスを書き換える（writeSite）
async function photosFor(thumbs: string, srcs: string[]): Promise<{ t: string; f: string }[]> {
  const out: { t: string; f: string }[] = [];
  for (const src of srcs) {
    out.push({ t: await resized(src, thumbs, 560, 72, 't'), f: await resized(src, thumbs, 1800, 78, 'f') });
  }
  return out;
}

export type Photo = { t: string; f: string };

// 写真はまとまりごとに、撮影時刻でセッションに割り当てる。縮小画像と大きく見る画像を写真のフォルダの thumbs/ に書く
export async function preparePhotos(v: Root): Promise<Map<string, Photo[]>> {
  const photoOf = new Map<string, Photo[]>();
  for (const b of v.collections.filter((x) => x.photos)) {
    const dir = path.resolve(v.root, b.dir, b.photos!);
    const sessions = v.map.sessions.filter((s) => v.sourceOf.get(v.map.sources.find((x) => x.session === s.id)?.id ?? '') === b.id);
    const assigned = await assignPhotos(dir, b, sessions);
    for (const [sid, files] of Object.entries(assigned)) photoOf.set(sid, await photosFor(path.join(dir, 'thumbs'), files));
  }
  return photoOf;
}

