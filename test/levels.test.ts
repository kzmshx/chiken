// 段（ADR-0029）: Goal・アプローチ・大きさとマイルストーン。木の読み方、命令、点検、エクスポート。

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { buildTree, currentMilestone, derivedStatus, ledgerOf, levelOf, localDate, nowOf } from '../schema/tree';
import { readRoot } from '../node/root/read';
import { check } from '../node/root/check';
import { fixture, inproc } from './helpers';

const codes = (root: string) => check(readRoot(root)).map((f) => `${f.code} ${f.id ?? ''}`.trim());

test('木: ID から段を引き、主の親でたどり、SP と時間を主の親の木で足す', (t) => {
  assert.deepEqual(['G01', 'P02', 'AP01', 'A001', 'A1', 'conf/talk1'].map(levelOf), ['goal', 'problem', 'approach', 'action', undefined, undefined]);
  const m = readRoot(fixture(t)).map;
  const tree = buildTree(m);
  assert.equal(tree.parentOf('A003'), 'AP01');
  assert.equal(tree.parentOf('AP01'), 'P02');
  assert.equal(tree.parentOf('P02'), 'G01');
  assert.equal(tree.parentOf('G01'), undefined);
  assert.equal(tree.goalOf('A004'), 'G01');
  assert.equal(tree.problemOf(m.actions.find((a) => a.id === 'A004')!), 'P02');
  assert.equal(tree.problemOf(m.actions.find((a) => a.id === 'A005')!), undefined); // 維持の Goal の直下
  // G01 の下: A002（P02 の直下、SP なし）、A003（1）、A004（2）
  assert.deepEqual(tree.actionsUnder('G01').map((a) => a.id).sort(), ['A002', 'A003', 'A004']);
  assert.equal(tree.spOf('G01'), 3);
  assert.equal(tree.spOf('G01', '2027Q1'), 3);
  assert.equal(tree.spOf('G01', '2027Q2'), 0);
  assert.equal(tree.hoursOf('AP01'), 3);
  assert.equal(tree.approachStatus('AP01'), 'doing');
});

test('アプローチの状態は下のアクションから決まり、今のマイルストーンは日付から決まる', () => {
  const s = (...xs: string[]) => derivedStatus(xs.map((status) => ({ status: status as 'idea' })));
  assert.equal(s(), 'idea');
  assert.equal(s('dropped', 'dropped'), 'dropped');
  assert.equal(s('done', 'doing'), 'doing');
  assert.equal(s('done', 'dropped'), 'done');
  assert.equal(s('done', 'idea'), 'idea');
  const ms = [{ id: 'q1', start: '2027-01-01', end: '2027-03-31' }, { id: 'q2', start: '2027-04-01', end: '2027-06-30' }];
  assert.equal(currentMilestone(ms, '2027-02-10')?.id, 'q1');
  assert.equal(currentMilestone(ms, '2026-12-01')?.id, 'q1'); // 始まる前は、次に始まるもの
  assert.equal(currentMilestone(ms, '2027-07-01'), undefined);
});

test('今日の日付は手元の時刻で決める（UTC では日本の 0〜9 時に前の日になる）', () => {
  const tz = process.env.TZ;
  process.env.TZ = 'Asia/Tokyo';
  try {
    assert.equal(localDate(new Date('2026-12-02T16:00:00Z')), '2026-12-03');
    assert.equal(localDate(new Date('2026-12-02T14:59:59Z')), '2026-12-02');
  } finally {
    if (tz === undefined) delete process.env.TZ; else process.env.TZ = tz;
  }
});

test('着手: 今始められるもの・前に要るものが済んでいないもの・進行中・記録のない済みを分ける', (t) => {
  const m = readRoot(fixture(t)).map;
  const ids = (xs: { id: string }[]) => xs.map((a) => a.id).sort();
  // 2027Q1 の候補は A003（SP 1、アプローチの下）と A005（SP 1、維持の Goal の下）。A004 は進行中
  let n = nowOf(m, '2026-12-02');
  assert.equal(n.milestone?.id, '2027Q1');
  assert.deepEqual(ids(n.ready), ['A003', 'A005']);
  assert.deepEqual(ids(n.blocked), []);
  assert.deepEqual(ids(n.doing), ['A004']);
  assert.deepEqual(ids(n.unrecorded), []);
  // 前に要るアクションが済んでいない、SP がない、アプローチの前に要るアプローチが済んでいない、はどれも始められない
  const withA = { ...m, actionLinks: [...m.actionLinks, { from: 'A004', to: 'A003', kind: 'pre' as const, reason: 'r' }], actions: m.actions.map((a) => (a.id === 'A005' ? { ...a, sp: undefined } : a)) };
  n = nowOf(withA, '2026-12-02');
  assert.deepEqual(ids(n.ready), []);
  assert.deepEqual(ids(n.blocked), ['A003', 'A005']);
  const withAp = { ...m, approaches: [...m.approaches, { ...m.approaches[0], id: 'AP02' }], approachLinks: [{ from: 'AP02', to: 'AP01', kind: 'pre' as const, reason: 'r' }] };
  assert.deepEqual(ids(nowOf(withAp, '2026-12-02').blocked), ['A003']); // AP02 は下がないので候補のまま
  // 済んだのに結果の記録（メモの action）がないもの
  const done = { ...m, actions: m.actions.map((a) => (a.id === 'A001' || a.id === 'A002' ? { ...a, status: 'done' as const } : a)), sources: [...m.sources, { ...m.sources[0], id: 'memo', action: 'A001' }] };
  assert.deepEqual(ids(nowOf(done, '2026-12-02').unrecorded), ['A002']);
  // マイルストーンがすべて終わったあとは、今始められるものを出さない
  assert.deepEqual(ids(nowOf(m, '2027-07-01').ready), []);
});

test('Goal とアプローチを足して課題とアクションを束ね、主の親を付け替え、一覧と show で SP の和を見る', async (t) => {
  const { root, cli, json, run } = inproc(fixture(t));
  const g = await json('goal', 'add', '--name', 'Ship screens and the API separately', '--kind', 'improve', '--origin', 'self', '--state', 'Screens and the API can ship on different days');
  assert.equal(g.id, 'G03');
  assert.match(fs.readFileSync(path.join(root, g.file), 'utf8'), /## Target state\n\nScreens and the API can ship on different days/);
  // 課題を Goal に結ぶ。理由は要る。--main で主の Goal にする
  assert.equal((await cli('link', '--from', 'G03', '--to', 'P02')).ok, false);
  await run('link', '--from', 'G03', '--to', 'P02', '--reason', 'Table changes limit how screens ship', '--main');
  const p2 = await json('show', 'P02');
  assert.deepEqual(p2.goals.map((x: { id: string; main: boolean }) => `${x.id}:${x.main}`), ['G03:true', 'G01:false']);
  await run('link', '--from', 'G01', '--to', 'P02', '--main');
  assert.deepEqual((await json('show', 'P02')).goals.map((x: { id: string }) => x.id), ['G01', 'G03']);
  await run('unlink', '--from', 'G03', '--to', 'P02');
  assert.deepEqual((await json('show', 'P02')).goals.map((x: { id: string }) => x.id), ['G01']);
  // アプローチを足し、アクションをその下に移す。主の親は 1 つなので、problem は外れる
  const ap = await json('approach', 'add', '--name', 'Split out one screen at a time', '--problem', 'P01', '--grounds', 'conf/talk1#1', '--origin', 'ai', '--why', 'Easy to roll back');
  assert.equal(ap.id, 'AP02');
  assert.deepEqual(((await json('show', 'AP02')).insights as { id: string }[]).map((x) => x.id), ['conf/talk1#1']);
  await run('action', 'set', 'A001', 'approach', 'AP02');
  const a1 = fs.readFileSync(path.join(root, 'actions', fs.readdirSync(path.join(root, 'actions')).find((f) => f.startsWith('A001'))!), 'utf8');
  assert.match(a1, /^approach: AP02$/m);
  assert.doesNotMatch(a1, /^problem:/m);
  // 大きさとマイルストーン。3 SP を超える値と、ないマイルストーンは書く前に止める
  await run('action', 'set', 'A001', 'sp', '3');
  assert.equal((await cli('action', 'set', 'A001', 'sp', '5')).ok, false);
  assert.equal((await cli('action', 'set', 'A001', 'hours', 'many')).ok, false);
  await run('action', 'set', 'A001', 'hours', '2.5');
  assert.equal((await cli('action', 'set', 'A001', 'milestone', '2030Q9')).ok, false); // 点検で止めて戻す
  await run('action', 'set', 'A001', 'milestone', '2027Q2');
  const sa = await json('show', 'A001');
  assert.equal(sa.sp, 3);
  assert.equal(sa.hours, 2.5);
  assert.equal(sa.approach, 'AP02');
  // Goal の工数
  await run('goal', 'set', 'G01', 'budget', '2027Q1:6,2027Q2:4');
  assert.match(fs.readFileSync(path.join(root, 'goals', fs.readdirSync(path.join(root, 'goals')).find((f) => f.startsWith('G01'))!), 'utf8'), /budget: \{ 2027Q1: 6, 2027Q2: 4 \}|budget:\n  2027Q1: 6\n  2027Q2: 4/);
  assert.equal((await cli('goal', 'set', 'G01', 'budget', '2027Q1:x')).ok, false);
  const gl = await json('goal', 'ls', '--milestone', '2027Q1');
  assert.deepEqual(gl.find((x: { id: string }) => x.id === 'G01').sp, 3);
  const apl = await json('approach', 'ls');
  assert.deepEqual(apl.map((x: { id: string; status: string; sp: number }) => `${x.id} ${x.status} ${x.sp}`), ['AP01 doing 3', 'AP02 idea 3']);
  assert.deepEqual((await json('action', 'ls', '--goal', 'G01')).map((x: { id: string }) => x.id), ['A002', 'A003', 'A004']);
  assert.deepEqual((await json('action', 'ls', '--problem', 'P02')).map((x: { id: string }) => x.id), ['A002', 'A003', 'A004']);
  // 下にアクションがあるアプローチと、アクションを直に持つ Goal は消せない。Goal を消すと課題の goals からも外す
  assert.equal((await cli('approach', 'rm', 'AP01')).ok, false);
  assert.equal((await cli('goal', 'rm', 'G02')).ok, false);
  await run('goal', 'rm', 'G01');
  assert.deepEqual((await json('show', 'P02')).goals, []);
  // 課題を挟まないアクションは、維持の Goal の直下にだけ置ける
  assert.equal((await cli('action', 'add', '--name', 'Placed directly', '--goal', 'G03', '--kind', 'try', '--origin', 'ai')).ok, false);
  assert.equal((await cli('action', 'add', '--name', 'Two parents', '--problem', 'P01', '--approach', 'AP01', '--kind', 'try', '--origin', 'ai')).ok, false);
  const kept = await json('action', 'add', '--name', 'Update the bastion host', '--goal', 'G02', '--kind', 'change', '--sp', '1', '--origin', 'self');
  assert.doesNotMatch(fs.readFileSync(path.join(root, kept.file), 'utf8'), /Why it may work/);
});

test('点検: 主の親の数、維持の Goal、マイルストーンと工数と上限、アプローチの下の数、大きさ、閉じたものの下の進行中', (t) => {
  const d = fixture(t);
  const file = (dir: string, id: string) => path.join(d, dir, fs.readdirSync(path.join(d, dir)).find((f) => f.startsWith(id))!);
  const edit = (dir: string, id: string, f: (s: string) => string) => fs.writeFileSync(file(dir, id), f(fs.readFileSync(file(dir, id), 'utf8')));
  // fixture は理由のあるつながりとないつながりを両方持つ（理由は任意。ADR-0034）
  assert.deepEqual(codes(d).filter((c) => !c.startsWith('isolated_problem') && c !== 'link_without_reason'), []);
  // 理由と根拠は、アプローチの下と維持の Goal の直下では求めない（fixture の A003・A004・A005 は持たない）
  edit('actions', 'A003', (s) => s.replace('approach: AP01', 'approach: AP01\nproblem: P02').replace('milestone: 2027Q1', 'milestone: 2030Q9').replace('sp: 1\n', ''));
  edit('actions', 'A005', (s) => s.replace('goal: G02', 'goal: G01'));
  edit('actions', 'A004', (s) => s.replace('approach: AP01', 'problem: P02'));
  edit('goals', 'G01', (s) => s.replace('budget: {2027Q1: 6}', 'budget: {2027Q2: 6, 2031Q1: 1}'));
  edit('problems', 'P02', (s) => s.replace('origin: ai\n', 'origin: ai\nstatus: resolved\n'));
  const got = codes(d);
  for (const c of ['parent_count A003', 'missing_ref A003', 'no_sp A003', 'keep_only A005', 'missing_ref G01', 'approach_one_action AP01', 'active_under_closed A004']) assert.ok(got.includes(c), `${c} in ${got.join(', ')}`);
  // 工数は計画なので、割り当てない Goal も、SP が工数を超える Goal も知らせない。上限を超えて割り当てたときだけ知らせる
  assert.ok(!got.some((c) => c.startsWith('no_budget') || c.startsWith('over_capacity')));
  const y = path.join(d, 'chiken.yaml');
  fs.writeFileSync(y, fs.readFileSync(y, 'utf8').replace('{id: 2027Q2, start: 2027-04-01, end: 2027-06-30}', '{id: 2027Q2, start: 2027-04-01, end: 2027-06-30, capacity: 5}'));
  assert.ok(codes(d).includes('over_capacity'));
  // Goal が達したら、下の進行中のアクションを知らせる
  edit('problems', 'P02', (s) => s.replace('status: resolved\n', ''));
  edit('goals', 'G01', (s) => s.replace('status: doing', 'status: done'));
  assert.ok(codes(d).includes('active_under_closed A004'));
});

test('組織向けのエクスポートは private の Goal とアプローチを外し、レポートに Goal とアプローチを書く', async (t) => {
  const d = fixture(t);
  const { root, cli, run } = inproc(d);
  await run('goal', 'set', 'G02', 'groups', 'private');
  await run('approach', 'set', 'AP01', 'groups', 'private');
  assert.ok((await cli('build')).ok);
  const self = fs.readFileSync(path.join(root, 'exports', 'all-self.html'), 'utf8');
  const org = fs.readFileSync(path.join(root, 'exports', 'conf-team.html'), 'utf8');
  for (const s of ['Keep using tools without a lapse in contract', 'Run DDL with short waits and retries', 'Renew the license', 'Decide the maximum lock wait']) {
    assert.match(self, new RegExp(s));
    assert.doesNotMatch(org, new RegExp(s));
  }
  assert.match(org, /No manual DDL at release/);
  const report = fs.readFileSync(path.join(root, '.chiken', 'release', 'conf-team', 'report.md'), 'utf8');
  assert.match(report, /## Goals\n\n### G01 No manual DDL at release/);
  assert.match(report, /- Main goal: G01 No manual DDL at release: Someone has to watch/);
  assert.doesNotMatch(report, /AP01/);
  // 画面の計画は、外したあとのデータで帳簿を作る。外した Goal の工数は割り当てに入らない（ADR-0031）
  const payloadOf = (html: string) => JSON.parse(/<script id="chiken-data" type="application\/json">([\s\S]*?)<\/script>/.exec(html)![1]);
  await run('goal', 'set', 'G02', 'budget', '2027Q1:4');
  assert.ok((await cli('build')).ok);
  const ps = payloadOf(fs.readFileSync(path.join(root, 'exports', 'all-self.html'), 'utf8'));
  const po = payloadOf(fs.readFileSync(path.join(root, 'exports', 'conf-team.html'), 'utf8'));
  assert.equal(ps.front.home, 'summary');
  assert.equal(po.front.home, 'cover'); // インプットを絞ったエクスポートのホームは、まとまりの表紙
  assert.equal(ledgerOf(ps.map, '2027Q1').allocated, 10);
  assert.equal(ledgerOf(po.map, '2027Q1').allocated, 6);
  assert.deepEqual(ledgerOf(po.map, '2027Q1').goals.map((g) => g.id), ['G01']);
});

test('上げる: アクションをアプローチに上げると、理由・課題と、支える知見のつながりがアプローチに移り、ID・状態・つながりはアクションに残る', async (t) => {
  const { root, cli, json, run } = inproc(fixture(t));
  const file = (dir: string, id: string) => path.join(root, dir, fs.readdirSync(path.join(root, dir)).find((f) => f.startsWith(`${id} `))!);
  await run('action', 'set', 'A002', 'status', 'doing');
  const r = await json('action', 'promote', 'A002', '--name', 'Count how locks happen');
  assert.equal(r.approach, 'AP02');
  const ap = fs.readFileSync(file('approaches', 'AP02'), 'utf8');
  assert.match(ap, /^problem: P02$/m);
  assert.deepEqual(((await json('show', 'AP02')).insights as { id: string }[]).map((x) => x.id), ['article1#1']);
  assert.deepEqual(((await json('show', 'A002')).insights as { id: string }[]).map((x) => x.id), []);
  assert.match(ap, /^# Try online schema changes$/m);
  const a2 = fs.readFileSync(file('actions', 'A002'), 'utf8');
  assert.match(a2, /^approach: AP02$/m);
  assert.doesNotMatch(a2, /^problem:/m);
  assert.doesNotMatch(a2, /## Why it may work/);
  assert.match(a2, /^# Count how locks happen$/m);
  assert.match(a2, /^status: doing$/m);
  assert.match(a2, /id: A001, kind: pre/);
  assert.equal((await json('show', 'AP02')).status, 'doing');
  // 課題の直下にないものは上げられない。本人の名前を変えるには force が要る
  assert.equal((await cli('action', 'promote', 'A003')).ok, false);
  assert.equal((await cli('action', 'promote', 'A001', '--name', 'Another name')).ok, false);
  // 上げると足すを apply で 1 回で流せる
  const plan = path.join(root, 'plan.json');
  fs.writeFileSync(plan, JSON.stringify([
    ['action', 'promote', 'A001', '--name', 'Decide the API of one screen', '--force'],
    ['action', 'add', '--name', 'Route one screen through the API', '--approach', 'AP03', '--kind', 'try', '--sp', '2', '--origin', 'ai'],
  ]));
  await run('apply', plan);
  assert.deepEqual((await json('approach', 'ls', '--problem', 'P01')).map((x: { id: string; actions: string[] }) => `${x.id}:${x.actions.join(',')}`), ['AP03:A001,A006']);
});

test('畳む: アクションを手順に畳むと、本文・根拠・つながり・記録・wiki リンクが畳む先に移り、自分を指すつながりは外れる', async (t) => {
  const d = fixture(t);
  const { root, cli, json, run } = inproc(d);
  const file = (dir: string, id: string) => path.join(root, dir, fs.readdirSync(path.join(root, dir)).find((f) => f.startsWith(`${id} `))!);
  const a3 = file('actions', 'A003');
  // A001 が A003 を前に要るとし、記録と wiki リンクが A003 を指す
  await run('link', '--from', 'A003', '--to', 'A001', '--kind', 'pre', '--reason', 'Decide the maximum wait first');
  await run('source', 'add', 'note', '--id', 'wait1', '--title', 'Measured the waits', '--type', 'record', '--action', 'A003', '--at', '2026-01-20');
  const note = path.join(root, 'sources', 'items', '2026', 'Measured the waits.md');
  const refOf = (f: string) => path.relative(path.dirname(root), f).replace(/\.md$/, '').split(path.sep).join('/');
  const ref = refOf(a3);
  fs.appendFileSync(note, `\n[[${ref}|the limit]]\n`);
  const r = await json('action', 'fold', 'A003', '--into', 'A004');
  assert.deepEqual(r.relinked, [path.relative(root, note)]);
  assert.ok(!fs.existsSync(a3));
  const a4 = fs.readFileSync(file('actions', 'A004'), 'utf8');
  assert.match(a4, /## Steps\n\n### Decide the maximum lock wait \(was A003\)\n\n#### What to verify\n\nHow long a wait can be/);
  assert.equal((await json('show', 'A001')).before.map((l: { from: string }) => l.from).join(), 'A004');
  assert.equal((await json('show', 'wait1')).action, 'A004');
  assert.ok(fs.readFileSync(note, 'utf8').includes(`[[${refOf(file('actions', 'A004'))}|the limit]]`));
  // 課題の違うアクションを畳むと、畳む先の also に足し、支える知見のつながりを移す。畳む先を前に要るとしていたつながりは、自分を指すので外す
  await run('action', 'fold', 'A002', '--into', 'A001');
  const a1 = await json('show', 'A001');
  assert.deepEqual(a1.also, ['P02']);
  assert.deepEqual((a1.insights as { id: string }[]).map((x) => x.id), ['conf/talk1#1', 'article1#1']);
  assert.deepEqual(a1.after, []);
  assert.deepEqual(a1.before.map((l: { from: string }) => l.from), ['A004']);
  // 自分には畳めない。本人のアクションを畳むには force が要る
  assert.equal((await cli('action', 'fold', 'A004', '--into', 'A004')).ok, false);
  assert.equal((await cli('action', 'fold', 'A001', '--into', 'A004')).ok, false);
  assert.ok((await cli('action', 'fold', 'A001', '--into', 'A004', '--force')).ok);
  assert.ok((await cli('check')).ok);
});

test('マイルストーン: 足す・直す・消すは chiken.yaml の書き方を残し、使われているものは消せない。一覧で SP と工数を見る', async (t) => {
  const { root, cli, json, run } = inproc(fixture(t));
  const y = path.join(root, 'chiken.yaml');
  fs.writeFileSync(y, fs.readFileSync(y, 'utf8').replace(/^milestones:\n(  - .*\n)+/m, '').replace('name: chiken', 'name: chiken # the name'));
  // 項目がなければ rules の前に作り、1 行で書く
  await run('milestone', 'add', '--id', '2027Q1', '--start', '2027-01-01', '--end', '2027-03-31');
  await run('milestone', 'add', '--id', '2027Q2', '--start', '2027-04-01', '--end', '2027-06-30');
  const text = fs.readFileSync(y, 'utf8');
  assert.match(text, /^name: chiken # the name$/m);
  assert.match(text, /milestones:\n  - \{id: 2027Q1, start: 2027-01-01, end: 2027-03-31\}\n  - \{id: 2027Q2, start: 2027-04-01, end: 2027-06-30\}\nrules:/);
  // 形・日付・順・重なりは書く前に止める
  for (const bad of [['--id', '2027 Q3', '--start', '2027-07-01', '--end', '2027-09-30'], ['--id', 'q3', '--start', '2027-07-01', '--end', '2027-06-30'], ['--id', 'q3', '--start', '2027/07/01', '--end', '2027-09-30'], ['--id', '2027Q1', '--start', '2027-01-01', '--end', '2027-03-31']]) assert.equal((await cli('milestone', 'add', ...bad)).ok, false, bad.join(' '));
  await run('milestone', 'set', '2027Q2', 'end', '2027-06-29');
  assert.match(fs.readFileSync(y, 'utf8'), /\{id: 2027Q2, start: 2027-04-01, end: 2027-06-29\}/);
  assert.equal((await cli('milestone', 'set', '2027Q2', 'start', '2027-07-01')).ok, false);
  // 一覧: アクションの SP と、Goal の工数と SP の和
  const ls = await json('milestone', 'ls');
  const q1 = ls.find((x: { id: string }) => x.id === '2027Q1');
  assert.deepEqual([q1.actions.length, q1.sp, q1.doneSp, q1.hours, q1.allocated, q1.capacity], [3, 4, 0, 3, 6, undefined]);
  assert.deepEqual(q1.goals.map((g: { id: string; sp: number; budget?: number }) => `${g.id} ${g.sp}/${g.budget ?? '-'}`), ['G01 3/6', 'G02 1/-']);
  // 上限を書くと、割り当てを引いた残りが出る。済んだ SP も分けて出す
  await run('milestone', 'set', '2027Q1', 'capacity', '36');
  await run('action', 'set', 'A004', 'status', 'done');
  const q1b = (await json('milestone', 'ls')).find((x: { id: string }) => x.id === '2027Q1');
  assert.deepEqual([q1b.capacity, q1b.allocated, q1b.remaining, q1b.doneSp], [36, 6, 30, 2]);
  assert.match(fs.readFileSync(y, 'utf8'), /\{id: 2027Q1, start: 2027-01-01, end: 2027-03-31, capacity: 36\}/);
  assert.equal((await cli('milestone', 'set', '2027Q1', 'capacity', 'many')).ok, false);
  await run('milestone', 'set', '2027Q1', 'capacity', '');
  assert.match(fs.readFileSync(y, 'utf8'), /\{id: 2027Q1, start: 2027-01-01, end: 2027-03-31\}/);
  assert.match(await run('milestone', 'add', '--id', 'q9', '--start', '2028-01-01', '--end', '2028-03-31', '--capacity', '30'), /capacity 30/);
  await run('milestone', 'rm', 'q9');
  // 使われているものは消せない。使われていなければ消せ、最後の 1 つを消すと項目ごと外す
  assert.equal((await cli('milestone', 'rm', '2027Q1')).ok, false);
  await run('milestone', 'rm', '2027Q2');
  assert.doesNotMatch(fs.readFileSync(y, 'utf8'), /2027Q2/);
  // 鍵と値の項目を set した結果の行
  assert.match(await run('goal', 'set', 'G01', 'budget', '2027Q1:8'), /G01\.budget = 2027Q1:8/);
});
