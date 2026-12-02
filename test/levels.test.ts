// 段（ADR-0029）: Goal・アプローチ・大きさとマイルストーン。木の読み方、命令、点検、エクスポート。

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { buildTree, currentMilestone, derivedStatus, levelOf } from '../schema/tree';
import { readRoot } from '../node/root/read';
import { check } from '../node/root/check';
import { fixture, inproc } from './helpers';

const codes = (root: string, today = '2027-02-01') => check(readRoot(root), today).map((f) => `${f.code} ${f.id ?? ''}`.trim());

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

test('Goal とアプローチを足して課題とアクションを束ね、主の親を付け替え、一覧と show で SP の和を見る', async (t) => {
  const { root, cli, json, run } = inproc(fixture(t));
  const g = await json('goal', 'add', '--name', '画面と API を分けて出せる', '--kind', 'improve', '--origin', 'self', '--state', '画面と API を別々の日に出せる');
  assert.equal(g.id, 'G03');
  assert.match(fs.readFileSync(path.join(root, g.file), 'utf8'), /## 目指す姿\n\n画面と API を別々の日に出せる/);
  // 課題を Goal に結ぶ。理由は要る。--main で主の Goal にする
  assert.equal((await cli('link', '--from', 'G03', '--to', 'P02')).ok, false);
  await run('link', '--from', 'G03', '--to', 'P02', '--reason', 'テーブルの変更が画面の出し方を縛る', '--main');
  const p2 = await json('show', 'P02');
  assert.deepEqual(p2.goals.map((x: { id: string; main: boolean }) => `${x.id}:${x.main}`), ['G03:true', 'G01:false']);
  await run('link', '--from', 'G01', '--to', 'P02', '--main');
  assert.deepEqual((await json('show', 'P02')).goals.map((x: { id: string }) => x.id), ['G01', 'G03']);
  await run('unlink', '--from', 'G03', '--to', 'P02');
  assert.deepEqual((await json('show', 'P02')).goals.map((x: { id: string }) => x.id), ['G01']);
  // アプローチを足し、アクションをその下に移す。主の親は 1 つなので、problem は外れる
  const ap = await json('approach', 'add', '--name', '1 画面ずつ切り出す', '--problem', 'P01', '--basis', 'conf/talk1#1', '--origin', 'ai', '--why', '戻しやすい');
  assert.equal(ap.id, 'AP02');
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
  assert.equal((await cli('action', 'add', '--name', '直に置く', '--goal', 'G03', '--kind', 'try', '--origin', 'ai')).ok, false);
  assert.equal((await cli('action', 'add', '--name', '親が 2 つ', '--problem', 'P01', '--approach', 'AP01', '--kind', 'try', '--origin', 'ai')).ok, false);
  const kept = await json('action', 'add', '--name', '踏み台を更新する', '--goal', 'G02', '--kind', 'change', '--sp', '1', '--origin', 'self');
  assert.doesNotMatch(fs.readFileSync(path.join(root, kept.file), 'utf8'), /効きそうな理由/);
});

test('点検: 主の親の数、維持の Goal、マイルストーンと工数、アプローチの下の数、大きさ、閉じたものの下の進行中', (t) => {
  const d = fixture(t);
  const file = (dir: string, id: string) => path.join(d, dir, fs.readdirSync(path.join(d, dir)).find((f) => f.startsWith(id))!);
  const edit = (dir: string, id: string, f: (s: string) => string) => fs.writeFileSync(file(dir, id), f(fs.readFileSync(file(dir, id), 'utf8')));
  assert.deepEqual(codes(d).filter((c) => !c.startsWith('isolated_problem')), []);
  // 理由と根拠は、アプローチの下と維持の Goal の直下では求めない（fixture の A003・A004・A005 は持たない）
  edit('actions', 'A003', (s) => s.replace('approach: AP01', 'approach: AP01\nproblem: P02').replace('milestone: 2027Q1', 'milestone: 2030Q9').replace('sp: 1\n', ''));
  edit('actions', 'A005', (s) => s.replace('goal: G02', 'goal: G01'));
  edit('actions', 'A004', (s) => s.replace('approach: AP01', 'problem: P02'));
  edit('goals', 'G01', (s) => s.replace('budget: {2027Q1: 6}', 'budget: {2027Q2: 6, 2031Q1: 1}'));
  edit('problems', 'P02', (s) => s.replace('origin: ai\n', 'origin: ai\nstatus: resolved\n'));
  const got = codes(d);
  for (const c of ['parent_count A003', 'missing_ref A003', 'no_sp A003', 'keep_only A005', 'missing_ref G01', 'no_budget G01', 'approach_one_action AP01', 'active_under_closed A004']) assert.ok(got.includes(c), `${c} in ${got.join(', ')}`);
  // 今のマイルストーンがないとき（すべて終わった後）は、工数の警告を出さない
  assert.ok(!codes(d, '2031-12-31').includes('no_budget G01'));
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
  for (const s of ['契約を切らさずに使い続ける', 'DDL を短い待ちと再試行で流す', 'ライセンスを更新する', 'ロックの待ちの上限を決める']) {
    assert.match(self, new RegExp(s));
    assert.doesNotMatch(org, new RegExp(s));
  }
  assert.match(org, /リリースで手作業の DDL をなくす/);
  const report = fs.readFileSync(path.join(root, '.chiken', 'release', 'conf-team', 'report.md'), 'utf8');
  assert.match(report, /## Goal\n\n### G01 リリースで手作業の DDL をなくす/);
  assert.match(report, /- 主な Goal: G01 リリースで手作業の DDL をなくす: 変更のたびに/);
  assert.doesNotMatch(report, /AP01/);
});
