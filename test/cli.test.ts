// The contract of the CLI: the noun-verb form, the JSON envelope, exit codes, usage errors, help, read commands.
// Only the contract of the process (exit code, JSON on stdout, error text on stderr) is checked by actually starting the CLI. Everything else is called in the same process

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { fixture, inproc, runner } from './helpers';

test('lists and items can be read', async (t) => {
  const { json } = inproc(fixture(t));
  assert.equal((await json('problem', 'ls')).length, 3);
  assert.equal((await json('insight', 'ls')).length, 6);
  assert.deepEqual((await json('show', 'P02')).before.map((l: { from: string }) => l.from), ['P01']);
});

test('the CLI process writes the JSON envelope to stdout and error text to stderr, and exits with the documented codes', (t) => {
  const { cli, exec } = runner(fixture(t));
  const env = JSON.parse(exec('--json', 'problem', 'ls').out);
  assert.equal(env.version, 3);
  assert.equal(env.ok, true);
  assert.ok(Array.isArray(env.data));
  const nf = exec('--json', 'show', 'P99');
  assert.equal(nf.status, 2);
  assert.equal(JSON.parse(nf.out).error.code, 'not_found');
  const bad = exec('--json', 'problem', 'add', '--name', 'x', '--area', 'db', '--now', 'y');
  assert.equal(bad.status, 1);
  assert.equal(JSON.parse(bad.out).error.code, 'usage'); // --origin cannot be left out
  const old = exec('link', 'P02', 'P01', '--kind', 'pre', '--reason', 'x');
  assert.equal(old.status, 1);
  assert.match(old.err, /--from/);
  const cyc = exec('--json', 'link', '--from', 'P02', '--to', 'P01', '--kind', 'pre', '--reason', 'cycle');
  assert.equal(cyc.status, 3);
  const ce = JSON.parse(cyc.out);
  assert.equal(ce.error.code, 'rolled_back');
  assert.ok(ce.check.findings.some((f: { code: string }) => f.code === 'cycle'));
  assert.match(cli('--version').out, /^\d+\.\d+\.\d+/);
});

test('only the noun-verb form is accepted, and values are checked against the file definitions before writing (the 0.1 syntax is rejected)', async (t) => {
  const { cli, exec } = inproc(fixture(t));
  for (const old of [['ls', 'problems'], ['new', 'problem'], ['set', 'P01', 'status', 'parked'], ['merge', 'conf/talk1#1', 'conf/talk1#2']]) assert.equal((await exec(...old)).status, 1, old.join(' '));
  assert.match((await exec('problem', 'add', '--help')).out, /Examples:/);
  assert.equal(JSON.parse((await exec('--json', 'problem', 'set', 'P02', 'groups', 'draft')).out).data.changed, true);
  assert.equal(JSON.parse((await exec('--json', 'problem', 'set', 'P02', 'groups', 'draft')).out).data.changed, false);
  assert.ok((await cli('problem', 'set', 'P02', 'groups', '')).ok);
  assert.equal((await exec('action', 'set', 'P02', 'kind', 'try')).status, 1); // an ID of another kind
  // Values are checked against the file definitions (src/store/markdown-folder/layout.ts) and stopped before writing
  const bo = await exec('problem', 'set', 'P02', 'origin', 'someone');
  assert.equal(bo.status, 1);
  assert.match(bo.err, /origin must be one of: self, ai/);
  assert.match((await exec('source', 'set', 'article1', 'at', '2026/01/01')).err, /at has a wrong value: 2026\/01\/01 \(YYYY-MM-DD/);
  assert.match((await exec('insight', 'set', 'article1#1', 'kind', 'rumor')).err, /kind must be one of: fact, impression/);
});

test('errors are not silently ignored', async (t) => {
  const { cli } = inproc(fixture(t));
  assert.equal((await cli('insight', 'merge', 'conf/talk1#1', 'conf/talk1#1')).ok, false);
  assert.equal((await cli('problem', 'set', 'P01', 'kind', 'try')).ok, false);
  assert.equal((await cli('problem', 'rm', 'P01', 'P02')).ok, false);
  assert.equal((await cli('nosuchcommand')).ok, false);
  assert.equal((await cli('source', 'add', 'article', '--id', 'Bad Id', '--title', 't', '--taken', 'read')).ok, false);
  assert.equal((await cli('source', 'add', 'article', '--id', 'ok', '--title', 't', '--taken', 'read', '--at', '2026-13-45')).ok, false);
});

test('when CHIKEN_FOLDER and the current folder are in different data folders, writing stops and reading warns', async (t) => {
  // Registered before the fixtures: hooks run in order, and Windows cannot remove the current folder
  const cwd = process.cwd();
  t.after(() => process.chdir(cwd));
  const original = fixture(t);
  const copy = fixture(t);
  process.chdir(path.join(copy, 'problems'));
  const { exec } = inproc(null, { CHIKEN_FOLDER: original });
  const write = ['problem', 'set', 'P02', 'groups', 'draft'];
  const differs = (err: string) => { assert.match(err, /CHIKEN_FOLDER points at/); for (const d of [original, copy]) assert.ok(err.includes(path.basename(d)), err); };
  const plan = path.join(copy, 'plan.json');
  fs.writeFileSync(plan, JSON.stringify([write]));
  for (const words of [write, ['apply', plan], ['build'], ['build', '--dry-run']]) {
    const r = await exec(...words);
    assert.equal(r.status, 1, words.join(' '));
    differs(r.err);
  }
  for (const words of [['problem', 'ls'], [...write, '--dry-run']]) {
    const r = await exec(...words);
    assert.equal(r.status, 0, r.err);
    differs(r.err);
  }
  // Nothing above wrote to either folder, so the same write still changes each. --folder says which, and the same folder is no conflict
  for (const [env, words] of [[original, ['--folder', copy, ...write]], [copy, ['problem', 'set', 'P02', 'groups', '']]] as const) {
    const r = await inproc(null, { CHIKEN_FOLDER: env }).exec('--json', ...words);
    assert.equal(JSON.parse(r.out).data.changed, true, r.out);
    assert.equal(r.err, '');
  }
  assert.equal(JSON.parse((await inproc(original).exec('--json', ...write)).out).data.changed, true);
});
