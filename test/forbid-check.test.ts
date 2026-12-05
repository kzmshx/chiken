// Words an export would stop on, found by the check and by the write that adds them, before the build fails on them (0.32.0)

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { fixture, inproc } from './helpers';

test('a word an export would stop on is reported by the write that adds it and by the check', async (t) => {
  const d = fixture(t);
  const { run } = inproc(d);
  // The checks of the example data folder stop on "private/" (forbid in chiken.yaml)
  assert.doesNotMatch(await run('check'), /still holds/);
  const out = await run('problem', 'rename', 'P02', 'Changes to large tables in private/ cause locks', '--force');
  assert.match(out, /P02: still holds "private\/", which export \S+ stops on/);
  assert.match(await run('check'), /P02: still holds "private\/"/);
});
