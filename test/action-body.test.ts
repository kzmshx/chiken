// The content of an action takes the heading of its kind (ADR-0086): what to change for change, what to verify for study and try.

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { readDataFolder } from '../src/store/markdown-folder/read';
import { check } from '../src/store/markdown-folder/file-check';
import { fixture, inproc } from './helpers';

const fileOf = (d: string, id: string) => path.join(d, 'actions', fs.readdirSync(path.join(d, 'actions')).find((x) => x.startsWith(`${id} `))!);
const codes = (d: string) => check(readDataFolder(d)).map((f) => f.code);

test('a change action writes, reads and shows its content under "What to change", and set writes it by verify or change', async (t) => {
  const d = fixture(t);
  const { json, run, cli } = inproc(d);
  const id = (await json('action', 'add', '--name', 'Move the DDL runner into CI', '--problem', 'P02', '--kind', 'change', '--origin', 'ai', '--verify', 'The runner job and its lock settings', '--until', 'A release runs its DDL from CI')).id as string;
  assert.match(fs.readFileSync(fileOf(d, id), 'utf8'), /## What to change\n\nThe runner job and its lock settings\n/);
  assert.doesNotMatch(fs.readFileSync(fileOf(d, id), 'utf8'), /What to verify/);
  assert.equal((await json('show', id)).verify, 'The runner job and its lock settings');
  assert.match((await cli('show', id, '--text')).out, /## What to change\n\nThe runner job and its lock settings/);
  await run('action', 'set', id, 'verify', 'The runner job');
  await run('action', 'set', id, 'change', 'The runner job and its retries');
  assert.equal(fs.readFileSync(fileOf(d, id), 'utf8').match(/## What to change/g)!.length, 1);
  assert.equal((await json('show', id)).verify, 'The runner job and its retries');
  assert.ok(!codes(d).includes('content_heading'));
});

test('changing the kind of an action renames the heading of its content, and content under the other heading is read and told', async (t) => {
  const d = fixture(t);
  const { run, json } = inproc(d);
  // A001 is a try action
  await run('action', 'set', 'A001', 'kind', 'change');
  assert.match(fs.readFileSync(fileOf(d, 'A001'), 'utf8'), /^## What to change$/m);
  await run('action', 'set', 'A001', 'kind', 'study');
  assert.match(fs.readFileSync(fileOf(d, 'A001'), 'utf8'), /^## What to verify$/m);
  // A005 is a change action; written by hand under the other heading, it is still read
  const f = fileOf(d, 'A005');
  fs.writeFileSync(f, fs.readFileSync(f, 'utf8').replace('## What to change', '## What to verify'));
  assert.ok((await json('show', 'A005')).verify);
  assert.ok(codes(d).includes('content_heading'));
  // set writes it under the right heading, in place, and the heading of the other kind is gone
  await run('action', 'set', 'A005', 'verify', 'The runner job');
  const text = fs.readFileSync(f, 'utf8');
  assert.match(text, /^## What to change\n\nThe runner job\n/m);
  assert.doesNotMatch(text, /What to verify/);
  assert.ok(!codes(d).includes('content_heading'));
});

test('migration from format 16 to 17 renames the heading of what to verify to what to change on change actions only, keeping the text', async (t) => {
  const d = fixture(t);
  const { run } = inproc(d);
  const cfg = path.join(d, 'chiken.yaml');
  fs.writeFileSync(cfg, fs.readFileSync(cfg, 'utf8').replace(/^format: 18/m, 'format: 16'));
  const f = fileOf(d, 'A005');
  const before = fs.readFileSync(f, 'utf8');
  fs.writeFileSync(f, before.replace('## What to change', '## What to verify'));
  const study = fs.readFileSync(fileOf(d, 'A003'), 'utf8');
  await run('migrate');
  assert.equal(fs.readFileSync(f, 'utf8'), before);
  assert.equal(fs.readFileSync(fileOf(d, 'A003'), 'utf8'), study);
  assert.match(fs.readFileSync(cfg, 'utf8'), /^format: 18$/m);
});
