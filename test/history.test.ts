// Backups of writes (.chiken/history): old ones are cleared only when they are both old and outside the newest kept

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { HISTORY_KEEP, pruneHistory } from '../src/store/markdown-folder/transaction';
import { fixture, inproc, tempDir } from './helpers';

test('history: a backup goes only when it is older than the days kept and outside the newest kept', (t) => {
  const root = tempDir(t, 'history');
  const dir = path.join(root, '.chiken', 'history');
  const now = Date.now();
  const day = 86_400_000;
  const n = HISTORY_KEEP.last + 3;
  // Stamps sort by time. Outside the newest kept are the 3 oldest: 2 of them old, 1 recent. The newest is old too
  for (let i = 0; i < n; i++) {
    const f = path.join(dir, `2026-01-01T00-00-${String(i).padStart(4, '0')}`);
    fs.mkdirSync(f, { recursive: true });
    fs.writeFileSync(path.join(f, 'x.md'), 'x');
    const old = i < 2 || i === n - 1 ? now - (HISTORY_KEEP.days + 1) * day : now - day;
    fs.utimesSync(f, old / 1000, old / 1000);
  }
  // One recent backup outside the newest kept stays
  const recent = path.join(dir, '2026-01-01T00-00-0002');
  pruneHistory(root, now);
  const left = fs.readdirSync(dir).sort();
  assert.equal(left.length, n - 2);
  assert.ok(!left.includes('2026-01-01T00-00-0000'));
  assert.ok(fs.existsSync(recent));
  assert.ok(left.includes(`2026-01-01T00-00-${String(n - 1).padStart(4, '0')}`));
});

test('history: a write keeps its own backup', async (t) => {
  const d = fixture(t);
  assert.ok((await inproc(d).cli('problem', 'set', 'P02', 'status', 'resolved')).ok);
  assert.equal(fs.readdirSync(path.join(d, '.chiken', 'history')).length >= 1, true);
});
