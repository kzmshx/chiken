// The colors of goals and problems (ADR-0055): a goal takes the color of the number in its ID unless it has one, a problem that of its area,
// and set writes and clears color with the palette names only

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { COLOR, goalColorIndex } from '../src/domain/fixed-values';
import { readDataFolder } from '../src/store/markdown-folder/read';
import { fixture, inproc } from './helpers';

test('a goal takes the color of the number in its ID, round after nine, unless it has one; an ID without a number still gets a color', () => {
  assert.deepEqual(['G01', 'G02', 'G09', 'G10'].map((id) => COLOR[goalColorIndex({ id })]), ['blue', 'orange', 'brown', 'blue']);
  assert.equal(COLOR[goalColorIndex({ id: 'G01', color: 'red' })], 'red');
  assert.ok(goalColorIndex({ id: 'x' }) >= 0 && goalColorIndex({ id: 'x' }) < COLOR.length);
});

test('goal and problem set color writes a palette name, refuses others, and an empty value clears it', async (t) => {
  const d = fixture(t);
  const { run, cli } = inproc(d);
  const m = () => readDataFolder(d).map;
  assert.equal(m().goals.find((g) => g.id === 'G02')!.color, 'green');
  await run('problem', 'set', 'P01', 'color', 'violet');
  assert.equal(m().problems.find((p) => p.id === 'P01')!.color, 'violet');
  assert.equal((await cli('goal', 'set', 'G01', 'color', 'purple')).ok, false);
  await run('goal', 'set', 'G02', 'color', '');
  const file = fs.readdirSync(path.join(d, 'goals')).find((f) => f.startsWith('G02 '))!;
  assert.doesNotMatch(fs.readFileSync(path.join(d, 'goals', file), 'utf8'), /^color:/m);
});
