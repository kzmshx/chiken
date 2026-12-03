// 課題・知見・つながりの書き換え: 足す・変える・名前を変える・消す・結ぶ・まとめる、apply、dry-run、書き方を残すこと、戻し。

import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { fixture, REPO, inproc, runner, tempDir } from './helpers';

const TALK1 = path.join('sources', 'events', '2026-01 Example Conf', 'D1-1000 Talk One.md');

test('課題を足し、知見を結び、名前を変え、消せる', async (t) => {
  const { root, cli, json } = inproc(fixture(t));
  assert.ok((await cli('problem', 'add', '--name', 'A problem for the test', '--area', 'db', '--now', 'state', '--origin', 'ai')).ok);
  assert.equal((await json('problem', 'ls')).length, 4);
  const to = async () => ((await json('show', 'article1#1')).to as { id: string }[]).map((x) => x.id);
  assert.ok((await cli('tag', 'article1#1', 'P04')).ok);
  assert.deepEqual(await to(), ['P02', 'AP01', 'A002', 'G01', 'P04']);
  assert.ok((await cli('problem', 'rename', 'P04', 'A renamed problem')).ok);
  assert.ok(fs.existsSync(path.join(root, 'problems', 'P04 A renamed problem.md')));
  assert.ok((await cli('problem', 'rm', 'P04')).ok);
  assert.deepEqual(await to(), ['P02', 'AP01', 'A002', 'G01']);
});

test('apply は複数の書き換えを 1 回で流し、途中で失敗したらすべて戻す。dry-run は書かない', async (t) => {
  const { root, cli, json, exec } = inproc(fixture(t));
  const plan = path.join(tempDir(t, 'plan'), 'plan.ndjson');
  fs.writeFileSync(plan, [
    '["problem", "add", "--name", "Added in one go", "--area", "db", "--now", "x", "--origin", "ai"]',
    '{"cmd": "link", "flags": {"from": "P02", "to": "P04", "kind": "ease", "reason": "in one go"}}',
  ].join('\n'));
  const before = fs.readdirSync(path.join(root, 'problems')).length;
  assert.equal((await exec('apply', plan, '--dry-run')).status, 0);
  assert.equal(fs.readdirSync(path.join(root, 'problems')).length, before);
  fs.writeFileSync(plan, `${fs.readFileSync(plan, 'utf8')}\n["problem", "set", "P99", "status", "done"]\n`);
  const bad = await exec('--json', 'apply', plan);
  assert.equal(bad.status, 2);
  assert.match(JSON.parse(bad.out).error.message, /^entry 3/);
  assert.equal(fs.readdirSync(path.join(root, 'problems')).length, before);
  fs.writeFileSync(plan, fs.readFileSync(plan, 'utf8').replace(/\n\["problem", "set".*\n$/, '\n'));
  const ok = JSON.parse((await exec('--json', 'apply', plan)).out);
  assert.equal(ok.data.results[0].result.id, 'P04');
  assert.deepEqual((await json('show', 'P04')).before.map((l: { from: string }) => l.from), ['P02']);
  assert.ok((await cli('problem', 'rm', 'P04')).ok);
});

test('apply は作った ID を並べ、書き換えで増えた警告を添える。set の --add・--remove は今の値に足し・外す。show --insights は知見を並べる。--version は clone のコミットを出す', async (t) => {
  const { root, cli, json, exec } = inproc(fixture(t));
  const f = path.join(root, 'ops-made.jsonl');
  fs.writeFileSync(f, '["insight","add","conf/r1","--text","An insight linked to nothing","--kind","fact","--author","ai"]\n');
  const r = await cli('apply', f);
  assert.match(r.out, /insight add → conf\/r1#\d+/);
  assert.match(r.out, /insights not linked to anything.*added by this change/);
  const env = JSON.parse((await cli('--json', 'insight', 'add', 'conf/r1', '--text', 'Another insight linked to nothing', '--kind', 'fact', '--author', 'ai')).out);
  assert.ok(env.ok);
  assert.ok(env.check.findings.some((x: { code: string }) => x.code === 'loose_insights'));
  const also = async () => (await json('show', 'A001')).also ?? [];
  const before = (await also());
  await cli('action', 'set', 'A001', 'also', 'P03', '--add');
  assert.deepEqual((await also()), [...before.filter((x: string) => x !== 'P03'), 'P03']);
  await cli('action', 'set', 'A001', 'also', 'P03', '--remove');
  assert.deepEqual((await also()), before.filter((x: string) => x !== 'P03'));
  assert.equal((await exec('action', 'set', 'A001', 'status', 'doing', '--add')).status, 1);
  const shown = (await cli('show', 'P01', '--insights')).out;
  assert.match(shown, /conf\/r1#1 {2}fact\/ai/);
  assert.ok((await json('show', 'P01', '--insights')).insightList.length > 0);
  assert.match((await json('--version')).commit ?? '', /^[0-9a-f]{7,}$/);
});

test('本人が付けた名前は --force なしでは変えない', async (t) => {
  const { cli } = inproc(fixture(t));
  assert.equal((await cli('rename', 'P01', 'Another name')).ok, false);
});

test('輪になるつながりは止めて戻す', async (t) => {
  const { root, cli } = inproc(fixture(t));
  const file = path.join(root, 'problems', 'P01 Screens and API are not separated.md');
  const before = fs.readFileSync(file, 'utf8');
  const r = await cli('link', '--from', 'P02', '--to', 'P01', '--kind', 'pre', '--reason', 'cycle');
  assert.equal(r.ok, false);
  assert.match(r.out, /cycle in/);
  assert.equal(fs.readFileSync(file, 'utf8'), before);
});

test('グループの名前の誤りと、今は使わない share を止める', async (t) => {
  const { cli } = inproc(fixture(t));
  assert.equal((await cli('problem', 'set', 'P01', 'groups', 'Bad_Name')).ok, false);
  assert.equal((await cli('problem', 'set', 'P01', 'share', 'self')).ok, false);
  assert.ok((await cli('problem', 'set', 'P01', 'groups', 'draft')).ok);
  assert.ok((await cli('problem', 'set', 'P01', 'groups', '')).ok);
});

test('知見を足し、同じインプットの知見をまとめられる', async (t) => {
  const { cli, json } = inproc(fixture(t));
  assert.equal((await json('insight', 'add', 'conf/talk1', '--text', 'An added insight', '--kind', 'fact', '--author', 'ai', '--to', 'P01,G01', '--scope', 'A small team', '--cite', 'Slide 3')).id, 'conf/talk1#4');
  assert.ok((await cli('tag', 'conf/talk1#4', 'G01', '--reason', 'Shows the target state as is')).ok);
  const added = await json('show', 'conf/talk1#4');
  assert.equal(added.scope, 'A small team');
  assert.equal(added.cite, 'Slide 3');
  // まとめると、まとめた知見のつながりが理由ごと残す知見に移る
  assert.ok((await cli('insight', 'merge', 'conf/talk1#1', 'conf/talk1#4')).ok);
  assert.equal((await json('insight', 'ls', '--source', 'conf/talk1')).length, 3);
  const kept = (await json('show', 'conf/talk1#1')).to as { id: string; reason?: string }[];
  assert.ok(kept.some((x) => x.id === 'P01'));
  assert.equal(kept.find((x) => x.id === 'G01')?.reason, 'Shows the target state as is');
});

test('同じノートに同時に知見を足しても、どれも消えない', async (t) => {
  const d = fixture(t);
  const { argv } = runner(d);
  const { json } = inproc(d);
  const add = (text: string) => new Promise<void>((ok, ng) => {
    const p = spawn(process.execPath, argv(['insight', 'add', 'conf/talk2', '--text', text, '--kind', 'fact', '--author', 'external']), { cwd: REPO, stdio: 'ignore' });
    p.on('exit', (c) => (c === 0 ? ok() : ng(new Error(`exit ${c}`))));
  });
  await Promise.all(['parallel 1', 'parallel 2', 'parallel 3'].map(add));
  const ins = await json('insight', 'ls', '--source', 'conf/talk2') as { text: string }[];
  for (const text of ['parallel 1', 'parallel 2', 'parallel 3']) assert.ok(ins.some((i) => i.text === text), text);
});

test('dry-run の差分は、同じファイルを何度書き換える命令でも、実際に書く中身と同じ', async (t) => {
  const { root, run } = inproc(fixture(t));
  // merge は、同じインプットのノートに、知見を結び直す書き換え（#2 だけが結んでいる P02 を #1 にも）と、まとめた知見を消す書き換えを続けて当てる
  await run('--json', 'tag', 'conf/talk1#2', 'P02');
  const plan = JSON.parse(await run('--json', '--dry-run', 'insight', 'merge', 'conf/talk1#1', 'conf/talk1#2')).data.planned as { file: string; after: string | null }[];
  await run('--json', 'insight', 'merge', 'conf/talk1#1', 'conf/talk1#2');
  assert.ok(plan.length > 0);
  for (const p of plan) assert.equal(fs.readFileSync(path.join(root, p.file), 'utf8'), p.after, p.file);
});

test('書き換えは、frontmatter のコメントと書き方を残し、変えた項目だけを書き直す', async (t) => {
  const { root, run } = inproc(fixture(t));
  const pf = path.join(root, 'problems', fs.readdirSync(path.join(root, 'problems')).find((f) => f.startsWith('P01'))!);
  fs.writeFileSync(pf, fs.readFileSync(pf, 'utf8').replace(/^id: P01$/m, 'id: P01 # the first problem'));
  await run('problem', 'set', 'P01', 'status', 'resolved');
  const after = fs.readFileSync(pf, 'utf8');
  assert.match(after, /^id: P01 # the first problem$/m);
  assert.match(after, /^status: resolved$/m);
  // 知見を足しても、ほかの知見の 1 行の書き方は変えない
  const tf = path.join(root, TALK1);
  await run('insight', 'add', 'conf/talk1', '--text', 'An added insight', '--kind', 'fact', '--author', 'ai');
  assert.match(fs.readFileSync(tf, 'utf8'), /^title: Moving screens one at a time$/m);
  assert.match(fs.readFileSync(tf, 'utf8'), /^points: \[Move screen by screen, Switching is one line of routing\]$/m);
});

test('改行が CRLF のファイルは、書き換えても CRLF のまま残す', async (t) => {
  const { root, cli } = inproc(fixture(t));
  const f = path.join(root, 'areas.md');
  // 写すときに LF にそろえているので、ここで CRLF にする
  fs.writeFileSync(f, fs.readFileSync(f, 'utf8').replace(/\n/g, '\r\n'));
  assert.ok((await cli('area', 'add', '--id', 'crlf', '--name', 'Line breaks', '--sum', 'Stays CRLF', '--context', 'acme')).ok);
  const after = fs.readFileSync(f, 'utf8');
  assert.ok(after.includes('crlf') && !/[^\r]\n/.test(after));
  assert.ok((await cli('check')).ok);
});
