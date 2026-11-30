// 小さなデータフォルダ（test/fixtures/root）の写しで、CLI の書き換え・点検・戻し、エクスポート、グループと規則での除外を通して確かめる。
//
//   pnpm test
//
// CI でも流す。cue が要る（mise か PATH）。

import assert from 'node:assert/strict';
import { execFileSync, spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const root = fs.mkdtempSync(path.join(os.tmpdir(), 'chiken-smoke-'));
fs.cpSync(path.join(REPO, 'test', 'fixtures', 'root'), root, { recursive: true });

const cli = (...args: string[]) => {
  try {
    return { ok: true, out: execFileSync('npx', ['tsx', path.join(REPO, 'node', 'cli.ts'), '--root', root, ...args], { cwd: REPO, encoding: 'utf8', stdio: 'pipe' }) };
  } catch (e) {
    const er = e as { stdout?: string; stderr?: string };
    return { ok: false, out: `${er.stdout ?? ''}${er.stderr ?? ''}` };
  }
};
const json = (...args: string[]) => JSON.parse(cli('--json', ...args).out);
let n = 0;
const step = async (name: string, fn: () => void | Promise<void>) => { await fn(); n++; console.log(`ok ${n} ${name}`); };

await step('データフォルダが点検を通る', () => assert.ok(cli('check').ok, cli('check').out));

await step('一覧と中身が読める', () => {
  assert.equal(json('ls', 'problems').length, 3);
  assert.equal(json('ls', 'insights').length, 6);
  assert.deepEqual(json('show', 'P02').before.map((l: { up: string }) => l.up), ['P01']);
});

await step('課題を足し、知見を結び、名前を変え、消せる', () => {
  assert.ok(cli('new', 'problem', '--name', 'テスト用の課題', '--area', 'db', '--now', '状態').ok);
  assert.equal(json('ls', 'problems').length, 4);
  assert.ok(cli('tag', 'article1#1', 'P04').ok);
  assert.deepEqual(json('show', 'article1#1').problems, ['P02', 'P04']);
  assert.ok(cli('rename', 'P04', '名前を変えた課題').ok);
  assert.ok(fs.existsSync(path.join(root, 'problems', 'P04 名前を変えた課題.md')));
  assert.ok(cli('rm', 'P04').ok);
  assert.deepEqual(json('show', 'article1#1').problems, ['P02']);
});

await step('本人が付けた名前は --force なしでは変えない', () => {
  assert.equal(cli('rename', 'P01', '別の名前').ok, false);
});

await step('輪になるつながりは止めて戻す', () => {
  const file = path.join(root, 'problems', 'P01 画面と API が分かれていない.md');
  const before = fs.readFileSync(file, 'utf8');
  const r = cli('link', 'P01', 'P02', '--kind', 'pre', '--reason', '輪');
  assert.equal(r.ok, false);
  assert.match(r.out, /輪/);
  assert.equal(fs.readFileSync(file, 'utf8'), before);
});

await step('知見を足し、同じインプットの知見をまとめられる', () => {
  assert.equal(json('insight', 'add', 'conf/talk1', '--text', '足した知見', '--kind', 'fact', '--author', 'ai', '--problems', 'P01').id, 'conf/talk1#4');
  assert.ok(cli('merge', 'conf/talk1#1', 'conf/talk1#4').ok);
  assert.equal(json('ls', 'insights', '--source', 'conf/talk1').length, 3);
});

await step('まとまりのないインプットを足すと items/<年>/ に置く', () => {
  const r = json('source', 'add', 'video', '--id', 'video1', '--title', '動画の題', '--taken', 'watched', '--date', '2025-12-01', '--url', 'https://example.com/v');
  assert.equal(r.file, path.join('sources', 'items', '2025', '動画の題.md'));
});

await step('受け取り方のないインプットと、知らないオプションは止める。登壇は --day でセッションになる', () => {
  assert.equal(cli('source', 'add', 'article', '--id', 'a9', '--title', '題').ok, false);
  assert.equal(cli('source', 'add', 'article', '--id', 'a9', '--title', '題', '--taken', 'read', '--bogus', 'x').ok, false);
  const r = json('source', 'add', 'talk', '--id', 'talk3', '--title', '三本目', '--taken', 'live', '--collection', 'conf', '--day', '2', '--time', '13:00');
  assert.equal(r.id, 'conf/talk3');
  assert.match(fs.readFileSync(path.join(root, r.file), 'utf8'), /day: 2\ntime: "?13:00"?/);
});

await step('グループの名前の誤りと、今は使わない share を止める', () => {
  assert.equal(cli('set', 'P01', 'groups', 'Bad_Name').ok, false);
  assert.equal(cli('set', 'P01', 'share', 'self').ok, false);
  assert.ok(cli('set', 'P01', 'groups', 'draft').ok);
  assert.ok(cli('set', 'P01', 'groups', '').ok);
});

await step('エクスポートができ、規則とグループを当てたエクスポートは、資料だけのインプットの知見と private のものを外す', () => {
  assert.ok(cli('build').ok);
  const self = fs.readFileSync(path.join(root, 'exports', 'all-self.html'), 'utf8');
  const org = fs.readFileSync(path.join(root, 'exports', 'conf-team.html'), 'utf8');
  assert.match(self, /資料だけ読んだ知見/);
  assert.doesNotMatch(org, /資料だけ読んだ知見/);
  assert.match(org, /Example Conf/);
  assert.match(org, /rel="icon"/);
  for (const t of ['個人の課題', '個人の道具で試す話']) {
    assert.match(self, new RegExp(t));
    assert.doesNotMatch(org, new RegExp(t));
  }
});

await step('README の例（examples/acme）は点検を通る', () => {
  execFileSync('npx', ['tsx', path.join(REPO, 'node', 'cli.ts'), '--root', path.join(REPO, 'examples', 'acme'), 'check'], { cwd: REPO, stdio: 'pipe' });
});

await step('init で作った雛形は点検を通る', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'chiken-init-'));
  execFileSync('npx', ['tsx', path.join(REPO, 'node', 'cli.ts'), 'init', dir], { cwd: REPO, stdio: 'pipe' });
  execFileSync('npx', ['tsx', path.join(REPO, 'node', 'cli.ts'), '--root', dir, 'check'], { cwd: REPO, stdio: 'pipe' });
  assert.throws(() => execFileSync('npx', ['tsx', path.join(REPO, 'node', 'cli.ts'), 'init', dir], { cwd: REPO, stdio: 'pipe' }));
  fs.rmSync(dir, { recursive: true, force: true });
});

await step('編集モードのサーバーは、トークンのない API と写真でないファイルを断る', async () => {
  const port = 5290 + Math.floor(Math.random() * 100);
  const proc = spawn('npx', ['tsx', path.join(REPO, 'node', 'cli.ts'), '--root', root, 'serve', '--edit', '--port', String(port)], { cwd: REPO, stdio: 'ignore', detached: true });
  const base = `http://127.0.0.1:${port}`;
  try {
    let html = '';
    for (let i = 0; i < 120 && !html; i++) {
      await new Promise((ok) => setTimeout(ok, 500));
      html = await fetch(`${base}/`).then((r) => (r.ok ? r.text() : ''), () => '');
    }
    assert.ok(html, 'サーバーが立ち上がらない');
    const token = /name="chiken-token" content="([0-9a-f]+)"/.exec(html)?.[1];
    assert.ok(token);
    assert.equal((await fetch(`${base}/api/payload`)).status, 403);
    assert.equal((await fetch(`${base}/api/payload`, { headers: { 'x-chiken-token': token } })).status, 200);
    assert.equal((await fetch(`${base}/api/op`, { method: 'POST', headers: { 'x-chiken-token': token, 'content-type': 'text/plain' }, body: '{"op":"rm","args":["P01"]}' })).status, 415);
    assert.equal((await fetch(`${base}/file/chiken.yaml`)).status, 404);
    assert.equal((await fetch(`${base}/file/..%2F..%2Fetc%2Fpasswd`)).status, 404);
  } finally {
    // npx の子の node まで止めるため、プロセスのグループごと止める（CI で子が残ると終わらない）
    try { process.kill(-proc.pid!, 'SIGTERM'); } catch { proc.kill(); }
  }
});

fs.rmSync(root, { recursive: true, force: true });
console.log(`${n} 件すべて通った`);
process.exit(0);
