// dump (ADR-0067): every item and every link at once, in the direction of link --from --to, with questions gathered, texts and insights only when asked.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readDataFolder } from '../src/store/markdown-folder/read';
import { fixture, inproc } from './helpers';

type Link = { type: string; from: string; to: string; kind?: string; reason?: string; main?: boolean };

test('dump --json gives every item of the map and every link between them once, in the direction of link --from --to', async (t) => {
  const d = fixture(t);
  const { json } = inproc(d);
  const m = readDataFolder(d).map;
  const data = await json('dump');
  assert.deepEqual(Object.keys(data.items), ['goals', 'problems', 'approaches', 'actions', 'questions']);
  for (const k of ['goals', 'problems', 'approaches', 'actions', 'questions'] as const) assert.deepEqual(data.items[k].map((x: { id: string }) => x.id), m[k].map((x) => x.id));
  const links: Link[] = data.links;
  assert.equal(links.length, m.goalLinks.length + m.problemLinks.length + m.approachLinks.length + m.actionLinks.length + m.questionLinks.length + m.questionWaits.length + m.serveLinks.length);
  assert.deepEqual(links.map((l) => `${l.type} ${l.from}>${l.to}`), ['goal G01>P02', 'problem P01>P02', 'action A001>A002', 'question A003>Q01', 'serve AP01>G01#1']);
  assert.deepEqual(links[0], { type: 'goal', from: 'G01', to: 'P02', reason: 'Someone has to watch on release day because every change causes locks', main: true });
  assert.equal(links[1].kind, 'ease');
  assert.deepEqual(data.milestones.map((x: { id: string }) => x.id), ['2027Q1', '2027Q2']);
  assert.deepEqual(data.areas.map((x: { id: string }) => x.id), ['arch', 'db']);
  // The fields of the item stay: the main parent, SP, milestone, option
  const a4 = data.items.actions.find((x: { id: string }) => x.id === 'A004');
  assert.deepEqual([a4.approach, a4.sp, a4.milestone], ['AP01', 2, '2027Q1']);
  assert.equal(data.items.actions.find((x: { id: string }) => x.id === 'A002').option, 'Q02');
  assert.equal(data.items.approaches[0].status, 'doing');
});

test('a question gathers its parent, its options with where each stands, and its inputs', async (t) => {
  const { json } = inproc(fixture(t));
  const [q1, q2] = (await json('dump')).items.questions;
  assert.deepEqual(q1.parent, { type: 'goal', id: 'G01' });
  assert.deepEqual(q1.options, []);
  assert.deepEqual(q1.inputs, [{ id: 'A003', reason: 'The study sets the longest wait the screens can bear' }]);
  assert.deepEqual(q2.parent, { type: 'problem', id: 'P02' });
  assert.deepEqual(q2.options, [{ id: 'AP01', state: 'chosen' }, { id: 'A002', state: 'notChosen' }]);
  // The parent is given once
  for (const q of [q1, q2]) assert.deepEqual([q.goal, q.problem, q.approach], [undefined, undefined, undefined]);
});

test('dump carries the ledger of each milestone, the same as milestone ls --json, so one call is enough', async (t) => {
  const d = fixture(t);
  const { run, json } = inproc(d);
  await run('milestone', 'set', '2027Q1', 'capacity', '10');
  const ms = (await json('dump')).milestones;
  assert.deepEqual(ms, await json('milestone', 'ls'));
  assert.deepEqual([ms[0].remaining, ms[0].goals.map((g: { id: string }) => g.id)], [3, ['G01', 'G02']]);
});

test('texts of the body come only with --text, and sources, sessions and insights with their links only with --insights', async (t) => {
  const d = fixture(t);
  const { json } = inproc(d);
  const m = readDataFolder(d).map;
  const bare = await json('dump');
  const a4 = (data: { items: { actions: { id: string }[] } }) => data.items.actions.find((x) => x.id === 'A004') as Record<string, unknown>;
  assert.equal(a4(bare).verify, undefined);
  assert.equal(bare.items.problems[0].now, undefined);
  const text = await json('dump', '--text');
  assert.ok(String(a4(text).verify).length > 0);
  assert.deepEqual(text.items.problems[0].now, m.problems[0].now);
  assert.equal(text.items.insights, undefined);
  const ins = await json('dump', '--insights');
  assert.deepEqual(ins.items.insights.map((x: { id: string }) => x.id), m.insights.map((x) => x.id));
  assert.equal(ins.items.sources.length, m.sources.length);
  const insightLinks = (ins.links as Link[]).filter((l) => l.type === 'insight');
  assert.equal(insightLinks.length, m.insightLinks.length);
  assert.ok(insightLinks.every((l) => m.insights.some((x) => x.id === l.from)));
  assert.equal(ins.items.sources[0].body, undefined);
});

test('without --json, dump prints the tree one line per item, with questions under their parent and items with no parent at the end', async (t) => {
  const { run } = inproc(fixture(t));
  const lines = (await run('dump')).trimEnd().split('\n');
  assert.equal(lines[0], 'G01 [improve,open,self,ends 2] No manual DDL at release');
  assert.ok(lines.includes('  Q01 [open,self] How short can the lock waits be? inputs=A003'));
  assert.ok(lines.includes('    Q02 [settled,ai] How to run DDL on large tables? options=AP01(chosen),A002'));
  assert.ok(lines.includes('      A004 [try,doing,ai,sp 2,2027Q1] Try retries in the test environment'));
  assert.ok(lines.includes('    A002 [study,idea,ai,opt Q02] Try online schema changes needs=A001'));
  assert.equal(lines.at(-1), 'P03 [arch,open,self] A personal problem (not shown to the organization)');
});

test('dump --goal narrows the items and links to what is under the given goals, with problems bound by also links and the insights linked to them', async (t) => {
  const d = fixture(t);
  const { json, run, exec } = inproc(d);
  const ids = (data: { items: Record<string, { id: string }[]> }) => Object.fromEntries(Object.entries(data.items).map(([k, xs]) => [k, xs.map((x) => x.id)]));
  const g1 = await json('dump', '--goal', 'G01', '--text');
  assert.deepEqual(ids(g1), { goals: ['G01'], problems: ['P02'], approaches: ['AP01'], actions: ['A002', 'A003', 'A004'], questions: ['Q01', 'Q02'] });
  // Links whose both ends are under the goal: A001 → A002 and P01 → P02 come from outside
  assert.deepEqual((g1.links as Link[]).map((l) => `${l.type} ${l.from}>${l.to}`), ['goal G01>P02', 'question A003>Q01', 'serve AP01>G01#1']);
  assert.ok(String(g1.items.actions.find((x: { id: string }) => x.id === 'A004').verify).length > 0);
  // Milestones stay whole
  assert.deepEqual(g1.milestones, (await json('dump')).milestones);
  // Insight links to the items under the goal, with the insights and sources they come from
  const ins = await json('dump', '--goal', 'G01', '--insights');
  const insightLinks = (ins.links as Link[]).filter((l) => l.type === 'insight');
  assert.ok(insightLinks.length > 0);
  const under = new Set(Object.values(ids(g1)).flat());
  assert.ok(insightLinks.every((l) => under.has(l.to)));
  assert.deepEqual(new Set(ins.items.insights.map((x: { id: string }) => x.id)), new Set(insightLinks.map((l) => l.from)));
  assert.ok(ins.items.insights.every((i: { source: string }) => ins.items.sources.some((s: { id: string }) => s.id === i.source)));
  // Two goals; a problem bound to a goal by an also link comes with that goal, and its actions with it
  await run('link', '--from', 'G02', '--to', 'P02', '--reason', 'The retries run on the licensed tool');
  const g2 = await json('dump', '--goal', 'G02');
  assert.deepEqual(ids(g2), { goals: ['G02'], problems: ['P02'], approaches: ['AP01'], actions: ['A002', 'A003', 'A004', 'A005'], questions: ['Q02'] });
  assert.deepEqual((g2.links as Link[]).filter((l) => l.type === 'goal').map((l) => `${l.from}>${l.to} ${l.main}`), ['G02>P02 false']);
  assert.deepEqual(ids(await json('dump', '--goal', 'G01,G02')).problems, ['P02']);
  // In the tree, the problem shows under the goal it is also bound to when its main goal is not shown, and once under its main goal when it is
  const tree = async (...a: string[]) => (await run('dump', ...a)).trimEnd().split('\n').map((l) => l.split(' [')[0]);
  assert.deepEqual(await tree('--goal', 'G02'), ['G02', '  A005', '  P02', '    Q02', '    A002', '    AP01', '      A003', '      A004']);
  assert.deepEqual((await tree('--goal', 'G02,G01')).filter((l) => l.trim() === 'P02'), ['  P02']);
  assert.equal((await tree('--goal', 'G02,G01')).indexOf('  P02'), (await tree('--goal', 'G02,G01')).indexOf('G01') + 2);
  // An unknown goal is not found
  const r = await exec('dump', '--goal', 'G01,G09');
  assert.equal(r.status, 2);
  assert.match(r.err, /G09/);
});
