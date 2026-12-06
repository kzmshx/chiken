// Writes on problems, insights and links: add, set, rename, remove, link, merge, apply, dry-run, keeping the formatting, rollback.

import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { checkCodes, fileOf, fixture, REPO, inproc, runner, tempDir } from './helpers';
import os from 'node:os';
import { lines } from '../src/cli/args';
import { readDataFolder } from '../src/store/markdown-folder/read';

const TALK1 = path.join('sources', 'events', '2026-01 Example Conf', 'D1-1000 Talk One.md');

test('a problem can be added, linked from an insight, renamed and removed', async (t) => {
  const { root, cli, json } = inproc(fixture(t));
  assert.ok((await cli('problem', 'add', '--name', 'A problem for the test', '--area', 'db', '--now', 'state', '--origin', 'ai')).ok);
  assert.equal((await json('problem', 'ls')).length, 4);
  const to = async () => ((await json('show', 'article1#1')).to as { id: string }[]).map((x) => x.id);
  assert.ok((await cli('tag', 'article1#1', 'P04')).ok);
  assert.deepEqual(await to(), ['P02', 'AP01', 'A002', 'G01', 'P04']);
  assert.ok((await cli('problem', 'rename', 'P04', 'A renamed problem')).ok);
  assert.ok(fs.existsSync(path.join(root, 'problems', 'P04 A renamed problem.md')));
  // The insight link to P04 would be dropped with it, so rm stops until it is forced (ADR-0066)
  assert.match((await cli('problem', 'rm', 'P04')).out, /article1#1 loses its insight link to P04/);
  assert.ok((await cli('problem', 'rm', 'P04', '--force')).ok);
  assert.deepEqual(await to(), ['P02', 'AP01', 'A002', 'G01']);
});

test('apply runs several writes in one go and rolls all back if one fails; dry-run writes nothing', async (t) => {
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
  assert.ok((await cli('problem', 'rm', 'P04', '--force')).ok);
});

test('apply lists the created IDs with the warnings the write added; --add and --remove of set add to and remove from the current value; show --insights lists insights; --version prints the commit of a clone', async (t) => {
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

test('apply names the ID an entry makes with as, and later entries use the name in any argument', async (t) => {
  const { root, json, exec } = inproc(fixture(t));
  const plan = path.join(tempDir(t, 'plan'), 'plan.ndjson');
  fs.writeFileSync(plan, [
    '{"cmd": "goal add", "flags": {"name": "Keep the nightly build green", "kind": "keep", "origin": "ai"}, "as": "$keep"}',
    '{"cmd": "action add", "flags": {"name": "Watch the nightly build", "goal": "$keep", "kind": "try", "origin": "ai"}, "as": "$watch"}',
    '{"cmd": "action add", "flags": {"name": "Fix the flaky step", "goal": "$keep", "kind": "try", "origin": "ai"}, "as": "$fix"}',
    '{"cmd": "link", "flags": {"from": "$watch", "to": "$fix", "reason": "Watching shows which step is flaky ($5 a run)"}}',
  ].join('\n'));
  const dry = JSON.parse((await exec('--json', 'apply', plan, '--dry-run')).out);
  const real = JSON.parse((await exec('--json', 'apply', plan)).out);
  // dry-run and the real run give data the same shape
  assert.deepEqual(dry.data.results.map((r: { cmd: string; as?: string }) => [r.cmd, r.as]), real.data.results.map((r: { cmd: string; as?: string }) => [r.cmd, r.as]));
  assert.equal(dry.data.dryRun, true);
  const [g, a1, a2] = real.data.results.map((r: { result: { id: string } }) => r.result.id);
  assert.match(g, /^G\d+$/);
  const shown = await json('show', a2);
  assert.equal(shown.goal, g);
  assert.deepEqual(shown.before.map((l: { from: string }) => l.from), [a1]);
  assert.match(shown.before[0].reason, /\(\$5 a run\)/);
  // For promote, the name holds the new approach, so one file splits an action
  fs.writeFileSync(plan, [
    '{"cmd": "action promote", "args": ["A002"], "flags": {"name": "Read how online schema changes behave"}, "as": "$split"}',
    '{"cmd": "action add", "flags": {"name": "Try online schema changes on one table", "approach": "$split", "kind": "try", "origin": "ai"}}',
  ].join('\n'));
  const split = JSON.parse((await exec('--json', 'apply', plan)).out).data.results;
  assert.equal((await json('show', split[1].result.id)).approach, split[0].result.approach);
  // A name used before the entry that makes it, and a name given twice, stop before anything is written
  fs.writeFileSync(plan, ['{"cmd": "action set", "args": ["$late", "sp", "1"]}', '{"cmd": "goal add", "flags": {"name": "Late", "kind": "keep", "origin": "ai"}, "as": "$late"}'].join('\n'));
  assert.match((await exec('apply', plan)).err, /entry 1 of .* uses \$late before entry 2 makes it/);
  fs.writeFileSync(plan, ['{"cmd": "goal add", "flags": {"name": "One", "kind": "keep", "origin": "ai"}, "as": "$g"}', '{"cmd": "goal add", "flags": {"name": "Two", "kind": "keep", "origin": "ai"}, "as": "$g"}'].join('\n'));
  assert.match((await exec('apply', plan)).err, /\$g is already the name of entry 1/);
  fs.writeFileSync(plan, '{"cmd": "link", "flags": {"from": "A001", "to": "A002", "reason": "x"}, "as": "$x"}');
  assert.match((await exec('apply', plan)).err, /makes no ID to name \$x/);
  assert.equal(fs.readdirSync(path.join(root, 'goals')).filter((f) => /One|Two|Late/.test(f)).length, 0);
});

test('a write reports a counting warning that was there before only when its count rose, with how much', async (t) => {
  const { root, cli, json } = inproc(fixture(t));
  const add = (text: string) => cli('--json', 'insight', 'add', 'conf/r1', '--text', text, '--kind', 'fact', '--author', 'ai');
  await add('A first insight linked to nothing');
  const env = JSON.parse((await add('A second insight linked to nothing')).out);
  const loose = env.check.findings.find((x: { code: string }) => x.code === 'loose_insights');
  assert.equal(loose.more, 1);
  // A write that does not raise the count says nothing of it
  const quiet = JSON.parse((await cli('--json', 'action', 'set', 'A001', 'sp', '2')).out);
  assert.ok(!(quiet.check?.findings ?? []).some((x: { code: string }) => x.code === 'loose_insights'));
  assert.ok(root && (await json('show', 'A001')).sp === 2);
});

test('problem set why writes, rewrites and removes the "why it is a problem" section of the body and leaves the other sections', async (t) => {
  const { root, run, exec } = inproc(fixture(t));
  const dir = path.join(root, 'problems');
  const body = () => fs.readFileSync(path.join(dir, fs.readdirSync(dir).find((f) => f.startsWith('P01'))!), 'utf8');
  const nowBefore = /## Now[\s\S]*?(?=\n## |$)/.exec(body())![0];
  await run('problem', 'set', 'P01', 'why', 'Each release waits 2 to 5 hours, 4 releases a week');
  assert.match(body(), /## Why it is a problem\n\nEach release waits 2 to 5 hours, 4 releases a week\n/);
  await run('problem', 'set', 'P01', 'why', 'Each release waits 3 hours');
  assert.equal(body().match(/## Why it is a problem/g)!.length, 1);
  assert.match(body(), /## Why it is a problem\n\nEach release waits 3 hours\n/);
  assert.doesNotMatch(body(), /2 to 5 hours/);
  assert.ok(body().includes(nowBefore));
  await run('problem', 'set', 'P01', 'why', '');
  assert.doesNotMatch(body(), /Why it is a problem/);
  assert.ok(body().includes(nowBefore.trimEnd()));
  assert.notEqual((await exec('problem', 'set', 'A001', 'why', 'x')).status, 0);
});

test('set writes any section of a body by its key, show --text prints the sections, and the user\'s words on an owner\'s problem need --force (ADR-0083)', async (t) => {
  const { root, run, exec, json, cli } = inproc(fixture(t));
  const fileOf = (dir: string, id: string) => path.join(root, dir, fs.readdirSync(path.join(root, dir)).find((f) => f.startsWith(id))!);
  await run('action', 'set', 'A003', 'until', 'The longest wait the screens bear is written in an ADR');
  assert.match(fs.readFileSync(fileOf('actions', 'A003'), 'utf8'), /## Done when\n\nThe longest wait the screens bear is written in an ADR\n/);
  assert.equal((await json('show', 'A003')).until, 'The longest wait the screens bear is written in an ADR');
  await run('goal', 'set', 'G01', 'state', 'Releases run without anyone watching the database');
  assert.match((await cli('show', 'G01', '--text')).out, /## Target state\n\nReleases run without anyone watching the database/);
  assert.doesNotMatch((await cli('show', 'G01')).out, /## Target state/);
  // A key that is not a section of the kind is refused with the sections it has
  const bad = await exec('approach', 'set', 'AP01', 'verify', 'x');
  assert.notEqual(bad.status, 0);
  // P01 is the owner's: its now is the user's words, its why is not
  const own = await exec('problem', 'set', 'P01', 'now', '- Rewritten by AI');
  assert.notEqual(own.status, 0);
  assert.match(`${own.out}${own.err}`, /origin: self.*--force/);
  await run('problem', 'set', 'P01', 'why', 'Each screen change waits for the API team');
  await run('problem', 'set', 'P01', 'now', '- Rewritten at the user\'s request', '--force');
  assert.match(fs.readFileSync(fileOf('problems', 'P01'), 'utf8'), /## Now\n\n- Rewritten at the user's request\n/);
});

test('ease between actions is refused with what to use instead, and linking the same two items again rewrites the link without unlink', async (t) => {
  const { exec, run, json } = inproc(fixture(t));
  const r = await exec('link', '--from', 'A003', '--to', 'A004', '--kind', 'ease', '--reason', 'Easier after');
  assert.notEqual(r.status, 0);
  assert.match(`${r.out}${r.err}`, /between actions there is only pre \(needed first\), not ease.*options? .*question.*rewrites the link.*no unlink is needed/);
  // P01 → P02 is ease in the fixture; linking again with pre rewrites it in place
  await run('link', '--from', 'P01', '--to', 'P02', '--kind', 'pre', '--reason', 'The API has to exist first');
  assert.deepEqual((await json('dump')).links.filter((l: { type: string }) => l.type === 'problem').map((l: { from: string; kind: string; reason: string }) => [l.from, l.kind, l.reason]), [['P01', 'pre', 'The API has to exist first']]);
});

test('a name with origin self is not changed without --force', async (t) => {
  const { cli } = inproc(fixture(t));
  assert.equal((await cli('rename', 'P01', 'Another name')).ok, false);
});

test('a link that makes a cycle is rejected and rolled back', async (t) => {
  const { root, cli } = inproc(fixture(t));
  const file = path.join(root, 'problems', 'P01 Screens and API are not separated.md');
  const before = fs.readFileSync(file, 'utf8');
  const r = await cli('link', '--from', 'P02', '--to', 'P01', '--kind', 'pre', '--reason', 'cycle');
  assert.equal(r.ok, false);
  assert.match(r.out, /cycle in/);
  assert.equal(fs.readFileSync(file, 'utf8'), before);
});

test('bad group names and the retired share are rejected', async (t) => {
  const { cli } = inproc(fixture(t));
  assert.equal((await cli('problem', 'set', 'P01', 'groups', 'Bad_Name')).ok, false);
  assert.equal((await cli('problem', 'set', 'P01', 'share', 'self')).ok, false);
  assert.ok((await cli('problem', 'set', 'P01', 'groups', 'draft')).ok);
  assert.ok((await cli('problem', 'set', 'P01', 'groups', '')).ok);
});

test('insights can be added, and insights of the same source merged', async (t) => {
  const { cli, json } = inproc(fixture(t));
  assert.equal((await json('insight', 'add', 'conf/talk1', '--text', 'An added insight', '--kind', 'fact', '--author', 'ai', '--to', 'P01,G01', '--scope', 'A small team', '--cite', 'Slide 3')).id, 'conf/talk1#4');
  assert.ok((await cli('tag', 'conf/talk1#4', 'G01', '--reason', 'Shows the target state as is')).ok);
  const added = await json('show', 'conf/talk1#4');
  assert.equal(added.scope, 'A small team');
  assert.equal(added.cite, 'Slide 3');
  // Merging moves the links of the merged insight, with their reasons, to the kept insight
  assert.ok((await cli('insight', 'merge', 'conf/talk1#1', 'conf/talk1#4')).ok);
  assert.equal((await json('insight', 'ls', '--source', 'conf/talk1')).length, 3);
  const kept = (await json('show', 'conf/talk1#1')).to as { id: string; reason?: string }[];
  assert.ok(kept.some((x) => x.id === 'P01'));
  assert.equal(kept.find((x) => x.id === 'G01')?.reason, 'Shows the target state as is');
});

test('insights added to the same note at the same time are all kept', async (t) => {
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

test('the dry-run diff matches what is actually written, even for a command that rewrites the same file more than once', async (t) => {
  const { root, run } = inproc(fixture(t));
  // merge applies two writes in a row to the same source note: relinking insights (P02, linked only from #2, also from #1) and removing the merged insight
  await run('--json', 'tag', 'conf/talk1#2', 'P02');
  const plan = JSON.parse(await run('--json', '--dry-run', 'insight', 'merge', 'conf/talk1#1', 'conf/talk1#2')).data.planned as { file: string; after: string | null }[];
  await run('--json', 'insight', 'merge', 'conf/talk1#1', 'conf/talk1#2');
  assert.ok(plan.length > 0);
  for (const p of plan) assert.equal(fs.readFileSync(path.join(root, p.file), 'utf8'), p.after, p.file);
});

test('writes keep the comments and formatting of the frontmatter and rewrite only the changed fields', async (t) => {
  const { root, run } = inproc(fixture(t));
  const pf = path.join(root, 'problems', fs.readdirSync(path.join(root, 'problems')).find((f) => f.startsWith('P01'))!);
  fs.writeFileSync(pf, fs.readFileSync(pf, 'utf8').replace(/^id: P01$/m, 'id: P01 # the first problem'));
  await run('problem', 'set', 'P01', 'status', 'resolved');
  const after = fs.readFileSync(pf, 'utf8');
  assert.match(after, /^id: P01 # the first problem$/m);
  assert.match(after, /^status: resolved$/m);
  // Adding an insight does not change the one-line formatting of the others
  const tf = path.join(root, TALK1);
  await run('insight', 'add', 'conf/talk1', '--text', 'An added insight', '--kind', 'fact', '--author', 'ai');
  assert.match(fs.readFileSync(tf, 'utf8'), /^title: Moving screens one at a time$/m);
  assert.match(fs.readFileSync(tf, 'utf8'), /^points: \[Move screen by screen, Switching is one line of routing\]$/m);
});

test('a file with CRLF line breaks keeps CRLF after a write', async (t) => {
  const { root, cli } = inproc(fixture(t));
  const f = path.join(root, 'areas.md');
  // The copy is normalized to LF, so make it CRLF here
  fs.writeFileSync(f, fs.readFileSync(f, 'utf8').replace(/\n/g, '\r\n'));
  assert.ok((await cli('area', 'add', '--id', 'crlf', '--name', 'Line breaks', '--sum', 'Stays CRLF', '--context', 'acme')).ok);
  const after = fs.readFileSync(f, 'utf8');
  assert.ok(after.includes('crlf') && !/[^\r]\n/.test(after));
  assert.ok((await cli('check')).ok);
});

test('now keeps a comma inside a number, takes lines, and set turns lines into bullets', async (t) => {
  assert.deepEqual(lines('1,929/2,000 are used,the rest is free'), ['1,929/2,000 are used', 'the rest is free']);
  assert.deepEqual(lines('a, b\nc'), ['a, b', 'c']);
  const d = fixture(t);
  const { run } = inproc(d);
  await run('problem', 'set', 'P02', 'now', 'Every change locks\nSomeone watches each release');
  assert.match(fs.readFileSync(fileOf(d, 'problems', 'P02'), 'utf8'), /- Every change locks\n- Someone watches each release/);
  assert.ok(!checkCodes(d).some((c) => c.startsWith('missing_section')));
});

test('apply names the action that action split makes', async (t) => {
  const d = fixture(t);
  const { exec } = inproc(d);
  const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'chiken-apply-')), 'x.ndjson');
  fs.writeFileSync(file, [
    JSON.stringify({ cmd: 'action split', args: ['A004'], flags: { name: 'Measure the lock waits of one release' }, as: '$first' }),
    JSON.stringify({ cmd: 'action set', args: ['$first', 'until', 'The longest wait is written down'] }),
  ].join('\n'));
  const r = await exec('apply', file);
  assert.equal(r.status, 0, `${r.out}${r.err}`);
  assert.ok(readDataFolder(d).map.actions.some((a) => a.name === 'Measure the lock waits of one release' && a.until === 'The longest wait is written down'));
});
