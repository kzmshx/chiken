// The # part of the screen URL (src/screen/state/url.ts, ADR-0031): the view, the picked milestone and the selected item each keep their place

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readHash, writeHash } from '../src/screen/state/url';

test('url: the milestone and the selection are read apart', () => {
  assert.deepEqual(readHash('#plan@2027Q1:A021'), { view: 'plan', milestone: '2027Q1', id: 'A021' });
  assert.deepEqual(readHash('#plan@2027Q1'), { view: 'plan', milestone: '2027Q1', id: null });
  assert.deepEqual(readHash('#plan:A021'), { view: 'plan', milestone: null, id: 'A021' });
  assert.deepEqual(readHash('#plan'), { view: 'plan', milestone: null, id: null });
  assert.deepEqual(readHash(''), { view: '', milestone: null, id: null });
});

test('url: URLs from before the milestone still open', () => {
  assert.deepEqual(readHash('#plist:P01'), { view: 'plist', milestone: null, id: 'P01' });
  assert.deepEqual(readHash(`#sources:${encodeURIComponent('conf/talk1/P01')}`), { view: 'sources', milestone: null, id: 'conf/talk1/P01' });
});

test('url: writing and reading give back the same parts, whatever the IDs hold', () => {
  for (const parts of [
    { view: 'plan', milestone: '2027Q1', id: 'A021' },
    { view: 'plan', milestone: 'Q1 @ HQ: 2027', id: 'conf/talk1' },
    { view: 'plan', milestone: null, id: null },
    { view: 'alist', milestone: null, id: 'A001' },
  ]) assert.deepEqual(readHash(writeHash(parts)), parts);
  assert.equal(writeHash({ view: 'plan', milestone: null, id: 'A021' }), '#plan:A021');
  assert.equal(writeHash({ view: 'plan', milestone: '2027Q1', id: null }), '#plan@2027Q1');
});

test('url: a broken escape does not throw', () => {
  assert.deepEqual(readHash('#plan@%E0%A4%A:A1'), { view: 'plan', milestone: null, id: 'A1' });
});
