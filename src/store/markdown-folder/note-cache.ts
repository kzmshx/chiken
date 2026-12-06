// Notes already parsed, kept for the life of the process. Reading a data folder is mostly parsing YAML, and an edit reads the folder before and after it
// (and edit mode once more to redraw), so only the files that changed are parsed again.
// A note is taken from here while its size and modified time (in nanoseconds) are the same; writes through the transaction forget the file as well,
// in case a file is rewritten within the resolution of the clock. Callers may change the frontmatter they get, so each read gets its own copy.
// A read of a whole folder forgets the notes under it that it did not read (renamed or removed files), so the cache does not grow while edit mode runs

import fs from 'node:fs';
import path from 'node:path';
import { parseMd, type Fm } from './frontmatter';

const kept = new Map<string, { size: bigint; mtime: bigint; fm: Fm; body: string }>();
// The notes read during a read of a whole folder
let seen: Set<string> | undefined;

export function readNote(file: string): { fm: Fm; body: string } {
  seen?.add(file);
  const st = fs.statSync(file, { bigint: true });
  const hit = kept.get(file);
  if (hit && hit.size === st.size && hit.mtime === st.mtimeNs) return { fm: structuredClone(hit.fm), body: hit.body };
  const note = parseMd(fs.readFileSync(file, 'utf8'), file);
  kept.set(file, { size: st.size, mtime: st.mtimeNs, fm: structuredClone(note.fm), body: note.body });
  return note;
}

export const forgetNote = (file: string) => { kept.delete(file); };

// Reads a whole folder with read, then forgets the notes kept under it that read did not touch. Notes of other folders stay
export function readingAll<T>(root: string, read: () => T): T {
  const outer = seen;
  const mine = new Set<string>();
  seen = mine;
  try {
    const out = read();
    const under = path.resolve(root) + path.sep;
    for (const f of kept.keys()) if (!mine.has(f) && path.resolve(f).startsWith(under)) kept.delete(f);
    return out;
  } finally {
    seen = outer;
    for (const f of mine) outer?.add(f);
  }
}
// The files kept, for the tests
export const keptFiles = () => [...kept.keys()];
