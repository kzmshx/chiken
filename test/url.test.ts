// The # part of the screen URL (src/screen/state/url.ts, ADR-0031, ADR-0063): the view, the scope (the picked milestone, the focused goal) and the selected item each keep their place

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readHash, writeHash } from '../src/screen/state/url';

test('url: the milestone and the selection are read apart', () => {
  assert.deepEqual(readHash('#plan@2027Q1:A021'), { view: 'plan', scope: '2027Q1', id: 'A021' });
  assert.deepEqual(readHash('#plan@2027Q1'), { view: 'plan', scope: '2027Q1', id: null });
  assert.deepEqual(readHash('#plan:A021'), { view: 'plan', scope: null, id: 'A021' });
  assert.deepEqual(readHash('#plan'), { view: 'plan', scope: null, id: null });
  assert.deepEqual(readHash(''), { view: '', scope: null, id: null });
});

test('url: URLs from before the milestone still open', () => {
  assert.deepEqual(readHash('#plist:P01'), { view: 'plist', scope: null, id: 'P01' });
  assert.deepEqual(readHash(`#sources:${encodeURIComponent('conf/talk1/P01')}`), { view: 'sources', scope: null, id: 'conf/talk1/P01' });
});

test('url: writing and reading give back the same parts, whatever the IDs hold', () => {
  for (const parts of [
    { view: 'plan', scope: '2027Q1', id: 'A021' },
    { view: 'plan', scope: 'Q1 @ HQ: 2027', id: 'conf/talk1' },
    { view: 'plan', scope: null, id: null },
    { view: 'alist', scope: null, id: 'A001' },
  ]) assert.deepEqual(readHash(writeHash(parts)), parts);
  assert.equal(writeHash({ view: 'plan', scope: null, id: 'A021' }), '#plan:A021');
  assert.equal(writeHash({ view: 'plan', scope: '2027Q1', id: null }), '#plan@2027Q1');
});

test('url: the goal focused on the map scene is read as the scope, and no goal is -', () => {
  assert.deepEqual(readHash('#adiagram@G01:A021'), { view: 'adiagram', scope: 'G01', id: 'A021' });
  assert.deepEqual(readHash('#pdiagram@-'), { view: 'pdiagram', scope: '-', id: null });
  assert.equal(writeHash({ view: 'alist', scope: 'G01', id: null }), '#alist@G01');
});

test('url: several focused goals are joined by commas, each encoded on its own (ADR-0065)', () => {
  assert.equal(writeHash({ view: 'adiagram', scope: 'G01,G03,-', id: 'A021' }), '#adiagram@G01,G03,-:A021');
  assert.deepEqual(readHash('#adiagram@G01,G03,-:A021'), { view: 'adiagram', scope: 'G01,G03,-', id: 'A021' });
  assert.equal(writeHash({ view: 'adiagram', scope: 'G 1,G03', id: null }), '#adiagram@G%201,G03');
});

test('url: a broken escape does not throw', () => {
  assert.deepEqual(readHash('#plan@%E0%A4%A:A1'), { view: 'plan', scope: null, id: 'A1' });
});
