// Tickets of another tool held by actions (ADR-0069): writing them, reading them back, finding actions by a ticket, the check, dump and the URLs of chiken.yaml.

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { readDataFolder } from '../src/store/markdown-folder/read';
import { check } from '../src/store/markdown-folder/file-check';
import { fixture, inproc } from './helpers';

const fileOf = (d: string, id: string) => path.join(d, 'actions', fs.readdirSync(path.join(d, 'actions')).find((f) => f.startsWith(`${id} `))!);
const codes = (d: string) => check(readDataFolder(d)).map((f) => `${f.code} ${f.id ?? ''}`.trim());

test('action add and action set write tickets as a list in the frontmatter, --add and --remove change it, and the reader gives them back', async (t) => {
  const d = fixture(t);
  const { run, json } = inproc(d);
  const made = await json('action', 'add', '--name', 'Renew the support plan', '--goal', 'G02', '--kind', 'change', '--origin', 'self', '--tickets', 'INF-1,INF-2');
  assert.match(fs.readFileSync(fileOf(d, made.id), 'utf8'), /^tickets: \[INF-1, INF-2\]$/m);
  await run('action', 'set', 'A001', 'tickets', 'INF-5768');
  await run('action', 'set', 'A001', 'tickets', 'GH-12', '--add');
  assert.deepEqual(readDataFolder(d).map.actions.find((a) => a.id === 'A001')!.tickets, ['INF-5768', 'GH-12']);
  await run('action', 'set', 'A001', 'tickets', 'INF-5768', '--remove');
  assert.deepEqual(readDataFolder(d).map.actions.find((a) => a.id === 'A001')!.tickets, ['GH-12']);
  await run('action', 'set', 'A001', 'tickets', '');
  assert.equal(readDataFolder(d).map.actions.find((a) => a.id === 'A001')!.tickets, undefined);
  // A key with a space is not a key
  const bad = await inproc(d).exec('action', 'set', 'A001', 'tickets', 'INF 1');
  assert.equal(bad.status, 1);
});

test('show <ticket> lists the actions that hold it, and the check warns when two actions hold the same ticket', async (t) => {
  const d = fixture(t);
  const { run, json, exec } = inproc(d);
  await run('action', 'set', 'A001', 'tickets', 'INF-5870');
  assert.ok(!codes(d).some((c) => c.startsWith('ticket_shared')));
  const one = await json('show', 'INF-5870');
  assert.equal(one.type, 'ticket');
  assert.deepEqual(one.actions.map((a: { id: string }) => a.id), ['A001']);
  // Holding the same ticket in a second action is a warning, so the write goes through
  await run('action', 'set', 'A004', 'tickets', 'INF-5870');
  assert.ok(codes(d).includes('ticket_shared A001'));
  const two = await json('show', 'INF-5870');
  assert.deepEqual(two.actions.map((a: { id: string }) => a.id), ['A001', 'A004']);
  assert.match((await exec('show', 'INF-5870')).out, /A004 {2}doing {2}SP 2 {2}milestone 2027Q1/);
  // A key no action holds is not found, as before
  assert.equal((await exec('show', 'INF-1')).status, 2);
});

test('dump gives the tickets of each action, and the URLs per prefix come from tickets in chiken.yaml', async (t) => {
  const d = fixture(t);
  const { run, json } = inproc(d);
  const cfg = path.join(d, 'chiken.yaml');
  fs.writeFileSync(cfg, fs.readFileSync(cfg, 'utf8').replace(/^exports:/m, 'tickets:\n  INF: https://example.backlog.jp/view/{id}\nexports:'));
  await run('action', 'set', 'A003', 'tickets', 'INF-5768');
  const data = await json('dump');
  assert.deepEqual(data.items.actions.find((a: { id: string }) => a.id === 'A003').tickets, ['INF-5768']);
  assert.deepEqual(readDataFolder(d).map.ticketUrls, { INF: 'https://example.backlog.jp/view/{id}' });
  assert.ok(!codes(d).some((c) => c.startsWith('unknown_key')));
  assert.match(await run('dump'), /A003 \[[^\]]*\] Decide the maximum lock wait.* tickets=INF-5768/);
});
