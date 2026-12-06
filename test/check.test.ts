// Findings of the check (chiken check): the example data folders pass, misspelled groups settings, headings that are not read.

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { en } from '../src/i18n/en';
import { checkCodes, fixture, REPO, inproc } from './helpers';

test('the data folder passes the check', async (t) => {
  const { cli } = inproc(fixture(t));
  const r = await cli('check');
  assert.ok(r.ok, r.out);
});

test('the README example (examples/acme) passes the check', async () => {
  inproc(path.join(REPO, 'examples', 'acme')).run('check');
});

test('misspelled groups settings fail the check and the build', async (t) => {
  const { root, cli } = inproc(fixture(t));
  const y = path.join(root, 'chiken.yaml');
  const orig = fs.readFileSync(y, 'utf8');
  fs.writeFileSync(y, orig.replace('exclude: [private]', 'exlude: [private]'));
  assert.equal((await cli('check')).ok, false);
  assert.equal((await cli('build')).ok, false);
  fs.writeFileSync(y, orig);
  const p = path.join(root, 'problems', fs.readdirSync(path.join(root, 'problems')).find((f) => f.startsWith('P03'))!);
  fs.writeFileSync(p, fs.readFileSync(p, 'utf8').replace('groups: [private]', 'group: [private]'));
  assert.equal((await cli('check')).ok, false);
  // An existing error does not stop an unrelated write
  assert.ok((await cli('tag', 'conf/talk1#1', 'P02')).ok);
});

test('a heading chiken reads with a note after it is reported with where the note goes', async (t) => {
  const d = fixture(t);
  const f = path.join(d, 'questions', 'Q01 How short can the lock waits be.md');
  fs.appendFileSync(f, `\n## ${en.sections.question.answer} (2026-12-05, my reading)\n\nShort.\n`);
  const out = await inproc(d).run('check');
  assert.match(out, new RegExp(`does not read the heading "${en.sections.question.answer} \\(2026-12-05, my reading\\)" \\(it is not shown\\)\\. Write the heading as "${en.sections.question.answer}" alone`));
});

test('sections in chiken.yaml rename the body headings, and headings that are not read are reported', async (t) => {
  const d = fixture(t);
  // The fixture is written with the default English headings (writtenIn: en). Change them to words that are not the defaults
  fs.appendFileSync(path.join(d, 'chiken.yaml'), 'sections:\n  problem:\n    now: Today\n    why: Why\n  action:\n    verify: Verify\n    until: Until\n    why: Why it may work\n');
  for (const f of fs.readdirSync(path.join(d, 'problems'))) {
    const p = path.join(d, 'problems', f);
    fs.writeFileSync(p, fs.readFileSync(p, 'utf8').replace(`## ${en.sections.problem.now}\n`, '## Today\n') + (f.startsWith('P01') ? '\n## Notes\n\n- not read\n' : ''));
  }
  const { run } = inproc(d);
  const out = await run('check');
  assert.match(out, /chiken does not read the heading "Notes"/);
  assert.doesNotMatch(out, /does not read the heading "Today"/);
  assert.match(out, /^0 errors/m);
  const made = JSON.parse(await run('--json', 'problem', 'add', '--name', 'A problem with custom headings', '--area', 'arch', '--now', 'a', '--why', 'b', '--origin', 'self')).data;
  assert.match(fs.readFileSync(path.join(d, made.file), 'utf8'), /## Today\n\n- a\n\n## Why\n\nb/);
  const act = JSON.parse(await run('--json', 'action', 'add', '--name', 'An action with custom headings', '--problem', made.id, '--kind', 'try', '--verify', 'v', '--until', 'u', '--why', 'w', '--origin', 'self')).data;
  assert.match(fs.readFileSync(path.join(d, act.file), 'utf8'), /## Verify\n\nv\n\n## Until\n\nu\n\n## Why it may work\n\nw/);
  const shown = JSON.parse(await run('--json', 'show', act.id));
  assert.equal(shown.version, 3);
  assert.equal(shown.data.verify, 'v');
  assert.deepEqual(shown.data.before, []);
});

test('a field of the wrong shape is reported with its file and field, and does not stop the other commands', async (t) => {
  const d = fixture(t);
  const { cli } = inproc(d);
  const p = path.join(d, 'problems', 'P02 Changes to large tables cause locks.md');
  const src = fs.readFileSync(p, 'utf8');
  // A list written as one value, and a list with an empty entry
  fs.writeFileSync(p, src.replace(/goals:\n  - \{id: G01, reason: [^}]*\}\n/, 'goals: G01\n').replace(/before:\n/, 'before:\n  -\n'));
  const a = path.join(d, 'actions', 'A001 Split one screen out into an API.md');
  fs.writeFileSync(a, fs.readFileSync(a, 'utf8').replace('problem: P01\n', 'problem: P01\nserves: [[null]]\ngroups: private\n'));
  const r = await cli('check');
  assert.equal(r.ok, false);
  assert.match(r.out, /P02 Changes to large tables cause locks\.md: goals must be a list/);
  assert.match(r.out, /P02 Changes to large tables cause locks\.md: before has 1 entry of the wrong shape/);
  assert.match(r.out, /A001 Split one screen out into an API\.md: serves has 1 entry of the wrong shape/);
  assert.match(r.out, /A001 Split one screen out into an API\.md: groups must be a list/);
  // Reading still works: the rest of the problem and the other notes are there
  assert.ok((await cli('show', 'P02')).ok);
  assert.ok((await cli('problem', 'ls')).ok);
  // and fixing the note through the CLI is not stopped by it
  assert.ok((await cli('problem', 'set', 'P01', 'status', 'open')).ok);
});

test('a heading with a comment after it, as the data layout shows, is still read', async (t) => {
  const d = fixture(t);
  const p = path.join(d, 'problems', 'P02 Changes to large tables cause locks.md');
  const before = (await inproc(d).json('show', 'P02')).now;
  assert.ok(before?.length);
  fs.writeFileSync(p, fs.readFileSync(p, 'utf8').replace(`## ${en.sections.problem.now}\n`, `## ${en.sections.problem.now}   <!-- now -->\n`));
  assert.deepEqual((await inproc(d).json('show', 'P02')).now, before);
});

test('a closed problem is not told it has no actions', async (t) => {
  const d = fixture(t);
  const { run } = inproc(d);
  await run('problem', 'set', 'P03', 'status', 'archived');
  assert.ok(!checkCodes(d).some((c) => c === 'no_action P03' || c === 'isolated_problem P03'));
});
