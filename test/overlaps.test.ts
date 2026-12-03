// Overlaps when adding an insight (story S11): insights of other sources that support the same targets and share a rare word (a name) or nearly the same sentence.

import assert from 'node:assert/strict';
import path from 'node:path';
import fs from 'node:fs';
import { test } from 'node:test';
import { indexInsightLinks, overlapsOf, SAME } from '../src/domain/insight-links';
import type { InsightLink } from '../src/domain/types';
import { fixture, inproc } from './helpers';

const link = (insight: string, to: string) => ({ insight, to, toEntity: to.startsWith('P') ? 'Problem' : 'Action' }) as InsightLink;
// Filler that uses common words only, so that the rare-word bar has a data folder of some size
const filler = Array.from({ length: 600 }, (_, i) => ({ id: `misc#${i + 1}`, source: 'misc', text: 'The team reviews the release and the tests every week.' }));

test('a fact written in other words is found by the rare name both use; same source, other targets and common words are left out', () => {
  const insights = [
    ...filler,
    { id: 'talk#1', source: 'talk', text: 'Acmecorp approves infrastructure pull requests automatically when only dev paths change.' },
    { id: 'talk#2', source: 'talk', text: 'Acmecorp keeps a human on production changes.' },
    { id: 'notes#1', source: 'notes', text: 'At Acmecorp, an AI review with no blocking finding lets the change merge.' },
    { id: 'blog#1', source: 'blog', text: 'Acmecorp moved to a monorepo.' },
  ];
  const links = indexInsightLinks([link('talk#1', 'P01'), link('talk#2', 'P01'), link('notes#1', 'P01'), link('blog#1', 'P09'), ...filler.map((i) => link(i.id, 'P01'))]);
  const r = overlapsOf('Acmecorp merges dev-only infrastructure changes after an AI review.', 'new', ['P01'], insights, links);
  assert.deepEqual(r.map((o) => o.id).sort(), ['notes#1', 'talk#1', 'talk#2']);
  assert.ok(r.every((o) => o.words.includes('acmecorp') && o.to[0] === 'P01'));
  assert.ok(!r.some((o) => o.words.includes('the')));
  // From the same source as the new insight: not proposed
  assert.ok(!overlapsOf('Acmecorp again.', 'talk', ['P01'], insights, links).some((o) => o.id.startsWith('talk#')));
  // No targets: nothing to compare against
  assert.deepEqual(overlapsOf('Acmecorp again.', 'new', [], insights, links), []);
});

test('a near copy of a sentence is found without a rare word, and near copies come first; at most 3', () => {
  const insights = [
    ...filler,
    { id: 'a#1', source: 'a', text: 'Security alerts are gathered in one chat channel and a dedicated team checks the critical ones.' },
    ...['b', 'c', 'd'].map((s) => ({ id: `${s}#1`, source: s, text: `Zephyrdb-${s} is used for search.` })),
  ];
  const zephyr = 'Zephyrdb-b Zephyrdb-c Zephyrdb-d';
  const links = indexInsightLinks(insights.map((i) => link(i.id, 'P02')));
  const r = overlapsOf(`Security alerts are gathered in a chat channel and a dedicated team checks critical ones. ${zephyr}`, 'new', ['P02'], insights, links);
  assert.equal(r.length, 3);
  assert.equal(r[0].id, 'a#1');
  assert.ok(r[0].similarity >= SAME);
  assert.ok(overlapsOf('Something else entirely about cats.', 'new', ['P02'], insights, links).length === 0);
});

test('insight add lists overlaps under the result and in the JSON, and writes the insight anyway', async (t) => {
  const { root, cli } = inproc(fixture(t));
  const r = await cli('insight', 'add', 'conf/r1', '--text', 'Switch back with one line of routing when a screen breaks.', '--kind', 'fact', '--author', 'ai', '--to', 'P01');
  assert.ok(r.ok);
  assert.match(r.out, /may overlap: conf\/talk1#1 \[P01\] \(.*shares .*routing/);
  const env = JSON.parse((await cli('--json', 'insight', 'add', 'conf/r1', '--text', 'Move to the new structure one screen at a time and switch back with one line of routing.', '--kind', 'fact', '--author', 'ai', '--to', 'P01')).out);
  assert.ok(env.data.overlaps.some((o: { id: string; similarity: number }) => o.id === 'conf/talk1#1' && o.similarity >= SAME));
  const f = path.join(root, 'ops-overlap.jsonl');
  fs.writeFileSync(f, '["insight","add","conf/r1","--text","Move to the new structure screen by screen and switch back with a line of routing.","--kind","fact","--author","ai","--to","P01"]\n');
  assert.match((await cli('apply', f)).out, /insight add → conf\/r1#\d+\n {4}may overlap: conf\/talk1#1/);
});
