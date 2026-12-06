// The edit mode server (chiken serve). Starts the server process and checks it over HTTP.

import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { test } from 'node:test';
import { fixture, inproc, REPO, runner } from './helpers';

// Starts the server on a free port and returns its address and the token written in the page. stop() ends the whole process group
async function start(argv: (a: string[]) => string[], extra: string[]) {
  const port = 5290 + Math.floor(Math.random() * 100);
  const proc = spawn(process.execPath, argv(['serve', ...extra, '--port', String(port)]), { cwd: REPO, stdio: 'ignore', detached: true });
  // Stop the whole process group so that no child of the server is left. Windows cannot target a group, so only the server itself is stopped there
  const stop = () => { try { process.kill(-proc.pid!, 'SIGTERM'); } catch { proc.kill(); } };
  const base = `http://127.0.0.1:${port}`;
  let html = '';
  for (let i = 0; i < 120 && !html; i++) {
    await new Promise((ok) => setTimeout(ok, 500));
    html = await fetch(`${base}/`).then((r) => (r.ok ? r.text() : ''), () => '');
  }
  if (!html) stop();
  assert.ok(html, 'the server does not start');
  const token = /name="chiken-token" content="([0-9a-f]+)"/.exec(html)?.[1];
  assert.ok(token);
  return { base, token, stop };
}

test('the edit mode server refuses API calls without the token and files that are not photos', async (t) => {
  const d = fixture(t);
  const { argv } = runner(d);
  const { json } = inproc(d);
  const { base, token, stop } = await start(argv, []);
  try {
    assert.equal((await fetch(`${base}/api/payload`)).status, 403);
    // No other page may frame the edit screen
    const page = await fetch(`${base}/`);
    assert.equal(page.headers.get('x-frame-options'), 'DENY');
    assert.match(page.headers.get('content-security-policy') ?? '', /frame-ancestors 'none'/);
    assert.equal(page.headers.get('x-content-type-options'), 'nosniff');
    assert.equal((await fetch(`${base}/api/payload`, { headers: { 'x-chiken-token': token } })).status, 200);
    assert.equal((await fetch(`${base}/api/op`, { method: 'POST', headers: { 'x-chiken-token': token, 'content-type': 'text/plain' }, body: '{"argv":["problem","rm","P01"]}' })).status, 415);
    // Writes from the screen arrive as the same argv as the CLI and run through the same command table. Read commands are not run
    const op = (args: unknown) => fetch(`${base}/api/op`, { method: 'POST', headers: { 'x-chiken-token': token, 'content-type': 'application/json' }, body: JSON.stringify({ argv: args }) });
    const ok = await op(['problem', 'set', 'P02', 'groups', 'draft']);
    assert.equal(ok.status, 200, await ok.clone().text());
    assert.equal(((await ok.json()) as { ok: boolean }).ok, true);
    assert.deepEqual((await json('show', 'P02')).groups, ['draft']);
    assert.equal((await op(['problem', 'ls'])).status, 400);
    assert.equal((await op('problem set P02 groups')).status, 400);
    assert.equal((await op(['problem', 'set', 'P02', 'groups', ''])).status, 200);
    assert.equal((await fetch(`${base}/file/chiken.yaml`)).status, 404);
    assert.equal((await fetch(`${base}/file/..%2F..%2Fetc%2Fpasswd`)).status, 404);
  } finally {
    stop();
  }
});

test('serve --view opens the screen for viewing only and refuses writes', async (t) => {
  const d = fixture(t);
  const { argv } = runner(d);
  const { json } = inproc(d);
  const { base, token, stop } = await start(argv, ['--view']);
  try {
    assert.equal((await fetch(`${base}/api/payload`, { headers: { 'x-chiken-token': token } })).status, 200);
    const op = await fetch(`${base}/api/op`, { method: 'POST', headers: { 'x-chiken-token': token, 'content-type': 'application/json' }, body: JSON.stringify({ argv: ['problem', 'set', 'P02', 'groups', 'draft'] }) });
    assert.equal(op.status, 403);
    assert.ok(!(((await json('show', 'P02')).groups ?? []) as string[]).includes('draft'));
  } finally {
    stop();
  }
});

test('the server bumps the version of the data when the CLI writes to the data folder, so an open screen reads it again', async (t) => {
  const d = fixture(t);
  const { argv } = runner(d);
  const { run } = inproc(d);
  const { base, token, stop } = await start(argv, ['--view']);
  try {
    const headers = { 'x-chiken-token': token };
    const loaded = await fetch(`${base}/api/payload`, { headers });
    const at = Number(loaded.headers.get('x-chiken-data'));
    assert.ok(at > 0);
    const dataOf = async () => ((await (await fetch(`${base}/api/version`, { headers })).json()) as { data: number }).data;
    assert.equal(await dataOf(), at);
    await run('problem', 'set', 'P02', 'groups', 'draft');
    let now = at;
    for (let i = 0; i < 40 && now === at; i++) { await new Promise((ok) => setTimeout(ok, 100)); now = await dataOf(); }
    assert.ok(now > at, 'the data version did not change after a write by the CLI');
    assert.equal(Number((await fetch(`${base}/api/payload`, { headers })).headers.get('x-chiken-data')), now);
  } finally {
    stop();
  }
});
