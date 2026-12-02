// 編集モードのサーバー（chiken serve --edit）。サーバーのプロセスを立ち上げ、HTTP で確かめる。

import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { test } from 'node:test';
import { fixture, inproc, REPO, runner } from './helpers';

test('編集モードのサーバーは、トークンのない API と写真でないファイルを断る', async (t) => {
  const d = fixture(t);
  const { argv } = runner(d);
  const { json } = inproc(d);
  const port = 5290 + Math.floor(Math.random() * 100);
  const proc = spawn(process.execPath, argv(['serve', '--edit', '--port', String(port)]), { cwd: REPO, stdio: 'ignore', detached: true });
  const base = `http://127.0.0.1:${port}`;
  try {
    let html = '';
    for (let i = 0; i < 120 && !html; i++) {
      await new Promise((ok) => setTimeout(ok, 500));
      html = await fetch(`${base}/`).then((r) => (r.ok ? r.text() : ''), () => '');
    }
    assert.ok(html, 'the server does not start');
    const token = /name="chiken-token" content="([0-9a-f]+)"/.exec(html)?.[1];
    assert.ok(token);
    assert.equal((await fetch(`${base}/api/payload`)).status, 403);
    assert.equal((await fetch(`${base}/api/payload`, { headers: { 'x-chiken-token': token } })).status, 200);
    assert.equal((await fetch(`${base}/api/op`, { method: 'POST', headers: { 'x-chiken-token': token, 'content-type': 'text/plain' }, body: '{"argv":["problem","rm","P01"]}' })).status, 415);
    // 画面からの書き換えは、CLI と同じ引数の並びで届き、同じ命令の表で流れる。読む命令は流さない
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
    // サーバーが子を持っても残らないよう、プロセスのグループごと止める。Windows ではグループを指せないので本体だけ止める
    try { process.kill(-proc.pid!, 'SIGTERM'); } catch { proc.kill(); }
  }
});
