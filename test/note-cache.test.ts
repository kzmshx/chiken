// Notes parsed once are kept for the life of the process (src/store/markdown-folder/note-cache.ts): a change to a file is always read again,
// what a caller does to the frontmatter it got does not reach the next reader, and a read of a whole folder forgets the files it no longer finds

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { keptFiles, readingAll, readNote } from '../src/store/markdown-folder/note-cache';
import { tempDir } from './helpers';

test('note cache: a rewritten file is read again, even at the same size', (t) => {
  const f = path.join(tempDir(t, 'note-cache'), 'n.md');
  fs.writeFileSync(f, '---\nid: P01\nstatus: open\n---\n\n# A\n');
  assert.equal(readNote(f).fm.status, 'open');
  // Same size, written right away (possibly within the same clock tick)
  fs.writeFileSync(f, '---\nid: P01\nstatus: done\n---\n\n# A\n');
  assert.equal(readNote(f).fm.status, 'done');
});

test('note cache: changing the frontmatter one read got does not change the next read', (t) => {
  const f = path.join(tempDir(t, 'note-cache'), 'n.md');
  fs.writeFileSync(f, '---\nid: P01\ngoals:\n  - {id: G01, reason: why}\n---\n\n# A\n');
  const a = readNote(f);
  delete a.fm.goals;
  (readNote(f).fm.goals as { id: string }[])[0].id = 'G99';
  assert.deepEqual(readNote(f).fm.goals, [{ id: 'G01', reason: 'why' }]);
});

test('note cache: reading a whole folder forgets the notes under it it did not read, and keeps those of other folders', (t) => {
  const a = tempDir(t, 'note-cache');
  const b = tempDir(t, 'note-cache');
  const write = (f: string) => { fs.writeFileSync(f, '---\nid: P01\n---\n\n# A\n'); return f; };
  const [old, stay, other] = [write(path.join(a, 'old.md')), write(path.join(a, 'stay.md')), write(path.join(b, 'other.md'))];
  for (const f of [old, stay, other]) readNote(f);
  fs.renameSync(old, path.join(a, 'new.md'));
  readingAll(a, () => { readNote(stay); readNote(path.join(a, 'new.md')); });
  const kept = keptFiles();
  assert.ok(!kept.includes(old));
  assert.ok(kept.includes(stay) && kept.includes(path.join(a, 'new.md')) && kept.includes(other));
});
