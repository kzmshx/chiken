// 小さなデータフォルダ（test/fixtures/root）の写しで、CLI の書き換え・点検・戻し、エクスポート、グループと規則での除外を通して確かめる。
//
//   pnpm test
//
// CI でも、Linux・macOS・Windows で流す。

import assert from 'node:assert/strict';
import { execFileSync, spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { unzipSync } from 'fflate';

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
// CLI は node に tsx を読み込ませて動かす（npx は Windows でシェルを通さないと起動できないため）
const TSX = ['--import', 'tsx'];
const root = fs.mkdtempSync(path.join(os.tmpdir(), 'chiken-smoke-'));
// 例のデータフォルダを写す。Windows で git が改行を CRLF にして取り出しても、テストは LF の中身で確かめる（CRLF のままの扱いは別の手順で確かめる）
const copyFixture = (name: string, to: string) => {
  fs.cpSync(path.join(REPO, 'test', 'fixtures', name), to, { recursive: true });
  for (const f of fs.readdirSync(to, { recursive: true }).map(String)) {
    const abs = path.join(to, f);
    if (/\.(md|ya?ml|json)$/.test(f) && fs.statSync(abs).isFile()) fs.writeFileSync(abs, fs.readFileSync(abs, 'utf8').replace(/\r\n/g, '\n'));
  }
};
copyFixture('root', root);

const cli = (...args: string[]) => {
  try {
    return { ok: true, out: execFileSync(process.execPath, [...TSX, path.join(REPO, 'node', 'cli.ts'), '--root', root, ...args], { cwd: REPO, encoding: 'utf8', stdio: 'pipe' }) };
  } catch (e) {
    const er = e as { stdout?: string; stderr?: string };
    return { ok: false, out: `${er.stdout ?? ''}${er.stderr ?? ''}` };
  }
};
// --json の封筒の data を返す
const json = (...args: string[]) => JSON.parse(cli('--json', ...args).out).data;
// 終了コードと標準出力・標準エラーを返す
const exec = (...args: string[]) => {
  const r = spawnSync(process.execPath, [...TSX, path.join(REPO, 'node', 'cli.ts'), '--root', root, ...args], { cwd: REPO, encoding: 'utf8' });
  return { status: r.status, out: r.stdout, err: r.stderr };
};
let n = 0;
const step = async (name: string, fn: () => void | Promise<void>) => { await fn(); n++; console.log(`ok ${n} ${name}`); };

await step('データフォルダが点検を通る', () => assert.ok(cli('check').ok, cli('check').out));

await step('一覧と中身が読める', () => {
  assert.equal(json('problem', 'ls').length, 3);
  assert.equal(json('insight', 'ls').length, 6);
  assert.deepEqual(json('show', 'P02').before.map((l: { from: string }) => l.from), ['P01']);
});

await step('課題を足し、知見を結び、名前を変え、消せる', () => {
  assert.ok(cli('problem', 'add', '--name', 'テスト用の課題', '--area', 'db', '--now', '状態', '--origin', 'ai').ok);
  assert.equal(json('problem', 'ls').length, 4);
  assert.ok(cli('tag', 'article1#1', 'P04').ok);
  assert.deepEqual(json('show', 'article1#1').problems, ['P02', 'P04']);
  assert.ok(cli('problem', 'rename', 'P04', '名前を変えた課題').ok);
  assert.ok(fs.existsSync(path.join(root, 'problems', 'P04 名前を変えた課題.md')));
  assert.ok(cli('problem', 'rm', 'P04').ok);
  assert.deepEqual(json('show', 'article1#1').problems, ['P02']);
});

await step('CLI は名詞と動詞の形で、JSON の封筒と終了コードを約束どおりに返す（0.1 の書き方は受け付けない）', () => {
  const env = JSON.parse(exec('--json', 'problem', 'ls').out);
  assert.equal(env.version, 1);
  assert.equal(env.ok, true);
  assert.ok(Array.isArray(env.data));
  const nf = exec('--json', 'show', 'P99');
  assert.equal(nf.status, 2);
  assert.equal(JSON.parse(nf.out).error.code, 'not_found');
  const bad = exec('--json', 'problem', 'add', '--name', 'x', '--area', 'db', '--now', 'y');
  assert.equal(bad.status, 1);
  assert.equal(JSON.parse(bad.out).error.code, 'usage'); // --origin を省けない
  const old = exec('link', 'P02', 'P01', '--kind', 'pre', '--reason', 'x');
  assert.equal(old.status, 1);
  assert.match(old.err, /--from/);
  const cyc = exec('--json', 'link', '--from', 'P02', '--to', 'P01', '--kind', 'pre', '--reason', '輪');
  assert.equal(cyc.status, 3);
  const ce = JSON.parse(cyc.out);
  assert.equal(ce.error.code, 'rolled_back');
  assert.ok(ce.check.findings.some((f: { code: string }) => f.code === 'cycle'));
  for (const old of [['ls', 'problems'], ['new', 'problem'], ['set', 'P01', 'status', 'parked'], ['merge', 'conf/talk1#1', 'conf/talk1#2']]) assert.equal(exec(...old).status, 1, old.join(' '));
  assert.match(exec('problem', 'add', '--help').out, /Examples:/);
  assert.equal(JSON.parse(exec('--json', 'problem', 'set', 'P02', 'groups', 'draft').out).data.changed, true);
  assert.equal(JSON.parse(exec('--json', 'problem', 'set', 'P02', 'groups', 'draft').out).data.changed, false);
  assert.ok(cli('problem', 'set', 'P02', 'groups', '').ok);
  assert.equal(exec('action', 'set', 'P02', 'kind', 'try').status, 1); // 種類の違う ID
  // 値はファイルの定義（schema/files.ts）で確かめ、書く前に止める
  const bo = exec('problem', 'set', 'P02', 'origin', 'someone');
  assert.equal(bo.status, 1);
  assert.match(bo.err, /origin must be one of: self, ai/);
  assert.match(exec('source', 'set', 'article1', 'at', '2026/01/01').err, /at has a wrong value: 2026\/01\/01 \(YYYY-MM-DD/);
  assert.match(exec('insight', 'set', 'article1#1', 'kind', 'rumor').err, /kind must be one of: fact, impression/);
});

await step('apply は複数の書き換えを 1 回で流し、途中で失敗したらすべて戻す。dry-run は書かない', () => {
  const plan = path.join(os.tmpdir(), `chiken-plan-${process.pid}.ndjson`);
  fs.writeFileSync(plan, [
    '["problem", "add", "--name", "まとめて足す", "--area", "db", "--now", "x", "--origin", "ai"]',
    '{"cmd": "link", "flags": {"from": "P02", "to": "P04", "kind": "ease", "reason": "まとめて"}}',
  ].join('\n'));
  const before = fs.readdirSync(path.join(root, 'problems')).length;
  assert.equal(exec('apply', plan, '--dry-run').status, 0);
  assert.equal(fs.readdirSync(path.join(root, 'problems')).length, before);
  fs.writeFileSync(plan, `${fs.readFileSync(plan, 'utf8')}\n["problem", "set", "P99", "status", "done"]\n`);
  const bad = exec('--json', 'apply', plan);
  assert.equal(bad.status, 2);
  assert.match(JSON.parse(bad.out).error.message, /^entry 3/);
  assert.equal(fs.readdirSync(path.join(root, 'problems')).length, before);
  fs.writeFileSync(plan, fs.readFileSync(plan, 'utf8').replace(/\n\["problem", "set".*\n$/, '\n'));
  const ok = JSON.parse(exec('--json', 'apply', plan).out);
  assert.equal(ok.data.results[0].result.id, 'P04');
  assert.deepEqual(json('show', 'P04').before.map((l: { from: string }) => l.from), ['P02']);
  assert.ok(cli('problem', 'rm', 'P04').ok);
  fs.rmSync(plan);
});

await step('まとまりと領域を足し、インプットを移し・消すと、知見を指しているところも付け替わる', () => {
  assert.ok(cli('collection', 'add', '--id', 'meet', '--name', '勉強会', '--kind', 'event', '--type', 'study', '--dates', '2026-02-01').ok);
  assert.ok(fs.existsSync(path.join(root, 'sources', 'events', '2026-02 勉強会', '_index.md')));
  assert.equal(cli('collection', 'add', '--id', 'meet', '--name', '重なる', '--kind', 'event').ok, false);
  const areas = fs.readFileSync(path.join(root, 'areas.md'), 'utf8');
  assert.ok(cli('area', 'add', '--id', 'ops', '--name', '運用', '--sum', '動かし方', '--context', 'acme').ok);
  assert.ok(fs.readFileSync(path.join(root, 'areas.md'), 'utf8').startsWith(areas.slice(0, areas.indexOf('areas:')))); // 前の部分は書き方ごと残す
  assert.ok(json('area', 'ls').areas.some((a: { id: string }) => a.id === 'ops'));
  assert.ok(cli('action', 'set', 'A002', 'basis', 'article1#1').ok);
  const mv = json('source', 'mv', 'article1', 'meet/article1');
  assert.match(mv.file, /2026-02 勉強会/);
  assert.deepEqual(json('show', 'A002').basis, ['meet/article1#1']);
  assert.ok(cli('source', 'mv', 'meet/article1', 'article1').ok);
  assert.match(cli('check').out, /^0 errors/m);
});

await step('インプットどうしをつなぎ、外し、移すと付け替わる', () => {
  assert.ok(cli('link', '--from', 'conf/talk1', '--to', 'article1', '--kind', 'refer').ok);
  assert.ok(cli('link', '--from', 'conf/talk2', '--to', 'conf/talk1', '--kind', 'same', '--reason', '同じ話').ok);
  assert.equal(cli('link', '--from', 'conf/talk1', '--to', 'conf/talk1', '--kind', 'refer').ok, false);
  assert.equal(cli('link', '--from', 'conf/talk1', '--to', 'article1', '--kind', 'pre').ok, false);
  assert.ok(cli('source', 'mv', 'article1', 'article2').ok);
  assert.match(fs.readFileSync(path.join(root, 'sources', 'events', '2026-01 Example Conf', 'D1-1000 Talk One.md'), 'utf8'), /id: article2/);
  assert.ok(cli('source', 'mv', 'article2', 'article1').ok);
  assert.ok(cli('unlink', '--from', 'conf/talk1', '--to', 'conf/talk2').ok); // same はどちらの側に書いてあっても外す
  assert.ok(cli('unlink', '--from', 'conf/talk1', '--to', 'article1').ok);
  assert.doesNotMatch(fs.readFileSync(path.join(root, 'sources', 'events', '2026-01 Example Conf', 'D1-1000 Talk One.md'), 'utf8'), /refs:/);
  assert.match(cli('check').out, /^0 errors/m);
});

await step('本人が付けた名前は --force なしでは変えない', () => {
  assert.equal(cli('rename', 'P01', '別の名前').ok, false);
});

await step('輪になるつながりは止めて戻す', () => {
  const file = path.join(root, 'problems', 'P01 画面と API が分かれていない.md');
  const before = fs.readFileSync(file, 'utf8');
  const r = cli('link', '--from', 'P02', '--to', 'P01', '--kind', 'pre', '--reason', '輪');
  assert.equal(r.ok, false);
  assert.match(r.out, /cycle in/);
  assert.equal(fs.readFileSync(file, 'utf8'), before);
});

await step('知見を足し、同じインプットの知見をまとめられる', () => {
  assert.equal(json('insight', 'add', 'conf/talk1', '--text', '足した知見', '--kind', 'fact', '--author', 'ai', '--problems', 'P01').id, 'conf/talk1#4');
  assert.ok(cli('insight', 'merge', 'conf/talk1#1', 'conf/talk1#4').ok);
  assert.equal(json('insight', 'ls', '--source', 'conf/talk1').length, 3);
});

await step('dry-run の差分は、同じファイルを何度書き換える命令でも、実際に書く中身と同じ', () => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'chiken-dry-'));
  copyFixture('root', d);
  const run = (...a: string[]) => execFileSync(process.execPath, [...TSX, path.join(REPO, 'node', 'cli.ts'), '--root', d, '--json', ...a], { cwd: REPO, encoding: 'utf8', stdio: 'pipe' });
  // merge は、同じインプットのノートに、知見を結び直す書き換え（#2 だけが結んでいる P02 を #1 にも）と、まとめた知見を消す書き換えを続けて当てる
  run('tag', 'conf/talk1#2', 'P02');
  const plan = JSON.parse(run('--dry-run', 'insight', 'merge', 'conf/talk1#1', 'conf/talk1#2')).data.planned as { file: string; after: string | null }[];
  run('insight', 'merge', 'conf/talk1#1', 'conf/talk1#2');
  assert.ok(plan.length > 0);
  for (const p of plan) assert.equal(fs.readFileSync(path.join(d, p.file), 'utf8'), p.after, p.file);
  fs.rmSync(d, { recursive: true, force: true });
});

await step('書き換えは、frontmatter のコメントと書き方を残し、変えた項目だけを書き直す', () => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'chiken-keep-'));
  copyFixture('root', d);
  const run = (...a: string[]) => execFileSync(process.execPath, [...TSX, path.join(REPO, 'node', 'cli.ts'), '--root', d, ...a], { cwd: REPO, encoding: 'utf8', stdio: 'pipe' });
  const pf = path.join(d, 'problems', fs.readdirSync(path.join(d, 'problems')).find((f) => f.startsWith('P01'))!);
  fs.writeFileSync(pf, fs.readFileSync(pf, 'utf8').replace(/^id: P01$/m, 'id: P01 # 最初の課題'));
  run('problem', 'set', 'P01', 'status', 'parked');
  const after = fs.readFileSync(pf, 'utf8');
  assert.match(after, /^id: P01 # 最初の課題$/m);
  assert.match(after, /^status: parked$/m);
  // 知見を足しても、ほかの知見の 1 行の書き方は変えない
  const tf = path.join(d, 'sources', 'events', '2026-01 Example Conf', 'D1-1000 Talk One.md');
  run('insight', 'add', 'conf/talk1', '--text', '足した知見', '--kind', 'fact', '--author', 'ai');
  assert.match(fs.readFileSync(tf, 'utf8'), /^title: 画面を 1 つずつ移す$/m);
  assert.match(fs.readFileSync(tf, 'utf8'), /^points: \[画面ごとに移す, 切り替えはルーティング 1 行\]$/m);
  fs.rmSync(d, { recursive: true, force: true });
});

await step('まとまりのないインプットを足すと items/<年>/ に置く', () => {
  const r = json('source', 'add', 'video', '--id', 'video1', '--title', '動画の題', '--taken', 'watched', '--at', '2025-12-01', '--url', 'https://example.com/v');
  assert.equal(r.file, path.join('sources', 'items', '2025', '動画の題.md'));
});

await step('受け取り方のないインプットと、知らないオプションは止める。イベントの中で時刻のある --at を付けるとセッションになる', () => {
  assert.equal(cli('source', 'add', 'article', '--id', 'a9', '--title', '題').ok, false);
  assert.equal(cli('source', 'add', 'article', '--id', 'a9', '--title', '題', '--taken', 'read', '--bogus', 'x').ok, false);
  assert.match(cli('source', 'add', 'talk', '--id', 'talk3', '--title', '三本目', '--taken', 'live', '--collection', 'conf', '--day', '2').out, /unknown option: --day/);
  assert.equal(cli('source', 'add', 'talk', '--id', 'talk3', '--title', '三本目', '--taken', 'live', '--collection', 'conf', '--at', '2026-01-09T13:00').ok, false);
  const r = json('source', 'add', 'talk', '--id', 'talk3', '--title', '三本目', '--taken', 'live', '--collection', 'conf', '--at', '2026-01-09T13:00+09:00');
  assert.equal(r.id, 'conf/talk3');
  assert.match(fs.readFileSync(path.join(root, r.file), 'utf8'), /at: 2026-01-09T13:00\+09:00/);
});

await step('グループの名前の誤りと、今は使わない share を止める', () => {
  assert.equal(cli('problem', 'set', 'P01', 'groups', 'Bad_Name').ok, false);
  assert.equal(cli('problem', 'set', 'P01', 'share', 'self').ok, false);
  assert.ok(cli('problem', 'set', 'P01', 'groups', 'draft').ok);
  assert.ok(cli('problem', 'set', 'P01', 'groups', '').ok);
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

await step('インプットの本文を地図に入れ、ほかのインプットへのリンクを ID に解く。URL だけの本文は入れない。書き出しの body と規則で本文を絞る', () => {
  const self = fs.readFileSync(path.join(root, 'exports', 'all-self.html'), 'utf8');
  const team = fs.readFileSync(path.join(root, 'exports', 'conf-team.html'), 'utf8');
  const nobody = fs.readFileSync(path.join(root, 'exports', 'conf-nobody.html'), 'utf8');
  // vault の中から書いたパスも、データフォルダからの相対パスも解く。名前のないリンクには、リンク先の題を添える
  assert.match(self, /\[\[src:conf\/talk1\|Talk One の講演\]\]/);
  assert.match(self, /\[\[src:conf\/talk2\|[^\]]+\]\]/);
  assert.match(self, /\[\[daily\/2026-01-10\]\]/);
  assert.doesNotMatch(self, /https:\/\/example\.com\/schema-change/);
  // 規則を当てた書き出しは、言い換え、外す語の行を外し、ほかの wiki リンクを名前だけにする。インプットへのリンクは残す
  assert.match(team, /参加者が気になった切り出しの事例/);
  assert.doesNotMatch(team, /自分の会社に近い事例/);
  assert.doesNotMatch(team, /daily\/2026-01-10/);
  assert.doesNotMatch(team, /file:\/\/\/tmp/);
  assert.match(team, /A 社/);
  assert.match(team, /\[\[src:conf\/talk1\|Talk One の講演\]\]/);
  assert.match(nobody, /切り出しの他社事例/);
  assert.doesNotMatch(nobody, /A 社/);
  // グループで絞るのに body を書いていない書き出しは知らせる
  const yml = path.join(root, 'chiken.yaml');
  const before = fs.readFileSync(yml, 'utf8');
  assert.doesNotMatch(cli('--json', 'check').out, /export_body/);
  fs.writeFileSync(yml, before.replace('    body: false\n', ''));
  assert.match(cli('--json', 'check').out, /export_body/);
  fs.writeFileSync(yml, before);
});

await step('apply は作った ID を並べ、書き換えで増えた警告を添える。set の --add・--remove は今の値に足し・外す。show --insights は知見を並べる。--version は clone のコミットを出す', () => {
  const f = path.join(root, 'ops-made.jsonl');
  fs.writeFileSync(f, '["insight","add","conf/r1","--text","どこにも結ばない知見","--kind","fact","--author","ai"]\n');
  const r = cli('apply', f);
  assert.match(r.out, /insight add → conf\/r1#\d+/);
  assert.match(r.out, /insights not linked to any problem.*added by this change/);
  const env = JSON.parse(cli('--json', 'insight', 'add', 'conf/r1', '--text', 'もう 1 つ結ばない知見', '--kind', 'fact', '--author', 'ai').out);
  assert.ok(env.ok);
  assert.ok(env.check.findings.some((x: { code: string }) => x.code === 'loose_insights'));
  const basis = () => json('show', 'A001').basis ?? [];
  const before = basis();
  cli('action', 'set', 'A001', 'basis', 'conf/r1#1', '--add');
  assert.deepEqual(basis(), [...before.filter((x: string) => x !== 'conf/r1#1'), 'conf/r1#1']);
  cli('action', 'set', 'A001', 'basis', 'conf/r1#1', '--remove');
  assert.deepEqual(basis(), before.filter((x: string) => x !== 'conf/r1#1'));
  assert.equal(exec('action', 'set', 'A001', 'status', 'doing', '--add').status, 1);
  const shown = cli('show', 'P01', '--insights').out;
  assert.match(shown, /conf\/r1#1 {2}fact\/ai/);
  assert.ok(json('show', 'P01', '--insights').insightList.length > 0);
  assert.match(json('--version').commit ?? '', /^[0-9a-f]{7,}$/);
});

await step('同じノートに同時に知見を足しても、どれも消えない', async () => {
  const run = (t: string) => new Promise<void>((ok, ng) => {
    const p = spawn(process.execPath, [...TSX, path.join(REPO, 'node', 'cli.ts'), '--root', root, 'insight', 'add', 'conf/talk2', '--text', t, '--kind', 'fact', '--author', 'external'], { cwd: REPO, stdio: 'ignore' });
    p.on('exit', (c) => (c === 0 ? ok() : ng(new Error(`exit ${c}`))));
  });
  await Promise.all(['並行1', '並行2', '並行3'].map(run));
  const ins = json('insight', 'ls', '--source', 'conf/talk2') as { text: string }[];
  for (const t of ['並行1', '並行2', '並行3']) assert.ok(ins.some((i) => i.text === t), t);
});

await step('アクションと課題の状態を変え、試した結果をメモの記録に残せる', () => {
  assert.ok(cli('action', 'set', 'A001', 'status', 'done').ok);
  assert.ok(cli('problem', 'set', 'P01', 'status', 'parked').ok);
  assert.equal(cli('action', 'set', 'A001', 'status', 'resolved').ok, false);
  assert.equal(cli('source', 'add', 'article', '--id', 'r0', '--title', '結果', '--taken', 'read', '--action', 'A001').ok, false);
  assert.equal(cli('source', 'add', 'note', '--id', 'r0', '--title', '結果', '--type', 'record', '--action', 'A999').ok, false);
  const r = json('source', 'add', 'note', '--id', 'result1', '--title', '試した結果', '--type', 'record', '--action', 'A001', '--at', '2026-01-20');
  assert.ok(json('insight', 'add', r.id, '--text', '試すと速くなった。', '--kind', 'fact', '--author', 'self', '--problems', 'P01').id);
  const a = json('show', 'A001');
  assert.equal((a.item ?? a).status, 'done');
  assert.match(cli('check').out, /^0 errors/m);
});

await step('誤りを黙って受け流さない', () => {
  assert.equal(cli('insight', 'merge', 'conf/talk1#1', 'conf/talk1#1').ok, false);
  assert.equal(cli('problem', 'set', 'P01', 'kind', 'try').ok, false);
  assert.equal(cli('problem', 'rm', 'P01', 'P02').ok, false);
  assert.equal(cli('nosuchcommand').ok, false);
  assert.equal(cli('source', 'add', 'article', '--id', 'Bad Id', '--title', 't', '--taken', 'read').ok, false);
  assert.equal(cli('source', 'add', 'article', '--id', 'ok', '--title', 't', '--taken', 'read', '--at', '2026-13-45').ok, false);
  assert.match(cli('--version').out, /^\d+\.\d+\.\d+/);
});

await step('見せる範囲の綴りの誤りは、点検で止め、書き出さない', () => {
  const y = path.join(root, 'chiken.yaml');
  const orig = fs.readFileSync(y, 'utf8');
  fs.writeFileSync(y, orig.replace('exclude: [private]', 'exlude: [private]'));
  assert.equal(cli('check').ok, false);
  assert.equal(cli('build').ok, false);
  fs.writeFileSync(y, orig);
  const p = path.join(root, 'problems', fs.readdirSync(path.join(root, 'problems')).find((f) => f.startsWith('P03'))!);
  const po = fs.readFileSync(p, 'utf8');
  fs.writeFileSync(p, po.replace('groups: [private]', 'group: [private]'));
  assert.equal(cli('check').ok, false);
  // もとからあるエラーでは、関係のない書き換えを止めない
  assert.ok(cli('tag', 'conf/talk1#1', 'P02').ok);
  fs.writeFileSync(p, po);
});

await step('古い形式（版なし、share、org、audience、day・time・date、session）を migrate で移せ、dry-run は書かない', () => {
  const old = fs.mkdtempSync(path.join(os.tmpdir(), 'chiken-old-'));
  copyFixture('legacy', old);
  const y = path.join(old, 'chiken.yaml');
  fs.writeFileSync(y, [
    'name: chiken', 'title: 古い形式', 'lead: 古い形式の設定。',
    'org:', '  title: 古い', '  replace:', '    - [(?i)(?<!日)本人, 参加者]', '  forbid: [private/]',
    'exports:',
    '  - {name: all-self, audience: self, title: chiken, problems: all, out: exports/all-self.html}',
    '  - {name: conf-team, audience: org, title: 組織向け, sources: [conf], problems: all, firsthand: true, out: exports/conf-team.html}', '',
  ].join('\n'));
  const p = path.join(old, 'problems', fs.readdirSync(path.join(old, 'problems')).find((f) => f.startsWith('P03'))!);
  fs.writeFileSync(p, fs.readFileSync(p, 'utf8').replace('groups: [private]', 'share: self'));
  const run = (...a: string[]) => execFileSync(process.execPath, [...TSX, path.join(REPO, 'node', 'cli.ts'), '--root', old, ...a], { cwd: REPO, encoding: 'utf8', stdio: 'pipe' });
  const before = fs.readFileSync(y, 'utf8');
  run('migrate', '--dry-run');
  assert.equal(fs.readFileSync(y, 'utf8'), before);
  assert.equal(cli('--root', old, 'build').ok, false); // 古い形式のままでは書き出さない
  run('migrate', '--offset', '+09:00');
  const after = fs.readFileSync(y, 'utf8');
  assert.match(after, /^format: 2/);
  assert.match(after, /rules:\n  team:/);
  assert.match(after, /exclude:/);
  assert.doesNotMatch(after, /audience|^org:/m);
  assert.match(fs.readFileSync(p, 'utf8'), /groups: \[private\]/);
  const conf = path.join(old, 'sources', 'events', '2026-01 Example Conf');
  assert.match(fs.readFileSync(path.join(conf, 'D2-1100 Talk Two.md'), 'utf8'), /\nat: 2026-01-09T11:00\+09:00\n/);
  assert.doesNotMatch(fs.readFileSync(path.join(conf, 'D2-1100 Talk Two.md'), 'utf8'), /^(day|time|date):/m);
  assert.doesNotMatch(fs.readFileSync(path.join(conf, '_index.md'), 'utf8'), /^days:/m);
  const p1 = path.join(old, 'problems', fs.readdirSync(path.join(old, 'problems')).find((f) => f.startsWith('P01'))!);
  assert.match(fs.readFileSync(p1, 'utf8'), /\nfound: conf\/talk1\n/);
  run('check');
  assert.match(run('migrate'), /format is current/);
  // 値の一覧（vocab）: 足した媒体は核の値の振る舞いを継ぎ、値の一覧にない媒体は警告にとどめる
  fs.appendFileSync(y, 'vocab:\n  medium:\n    - {id: workshop, label: ワークショップ, icon: wrench, base: talk}\n');
  assert.equal(cli('--root', old, 'source', 'add', 'workshop', '--id', 'ws', '--title', '手を動かす', '--taken', 'live', '--collection', 'conf', '--at', '2026-01-08T15:00+09:00').ok, true);
  assert.equal(cli('--root', old, 'source', 'add', 'zine', '--id', 'z', '--title', 'x', '--taken', 'read').ok, false);
  const ws = JSON.parse(run('--json', 'show', 'conf/ws'));
  assert.ok(ws, 'show conf/ws');
  const n = path.join(conf, 'notes', '調べたこと.md');
  fs.writeFileSync(n, fs.readFileSync(n, 'utf8').replace('medium: note', 'medium: zine'));
  assert.match(run('check'), /medium zine is not in the list of values/);
  run('build');
  const html = fs.readFileSync(path.join(old, 'exports', 'all-self.html'), 'utf8');
  assert.match(html, /ワークショップ/);
  assert.match(html, /"at":"2026-01-08T15:00\+09:00"/);
  fs.rmSync(old, { recursive: true, force: true });
});

await step('本文の見出しの言葉を chiken.yaml の sections で変えられ、読まない見出しは知らせる', () => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'chiken-sections-'));
  copyFixture('root', d);
  fs.appendFileSync(path.join(d, 'chiken.yaml'), 'sections:\n  now: Now\n  why: Why\n');
  for (const f of fs.readdirSync(path.join(d, 'problems'))) {
    const p = path.join(d, 'problems', f);
    fs.writeFileSync(p, fs.readFileSync(p, 'utf8').replace('## 今の状態', '## Now') + (f.startsWith('P01') ? '\n## Notes\n\n- 読まれない\n' : ''));
  }
  const run = (...a: string[]) => execFileSync(process.execPath, [...TSX, path.join(REPO, 'node', 'cli.ts'), '--root', d, ...a], { cwd: REPO, encoding: 'utf8', stdio: 'pipe' });
  const out = run('check');
  assert.match(out, /chiken does not read the heading "Notes"/);
  assert.match(out, /^0 errors/m);
  const made = JSON.parse(run('--json', 'problem', 'add', '--name', '英語の課題', '--area', 'arch', '--now', 'a', '--why', 'b', '--origin', 'self')).data;
  assert.match(fs.readFileSync(path.join(d, made.file), 'utf8'), /## Now\n\n- a\n\n## Why\n\nb/);
  fs.rmSync(d, { recursive: true, force: true });
});

// 手順と入口のスキルに書いた `chiken …` の命令とオプションが、CLI のヘルプにあるか
const global = new Set(['--json', '--root', '--help', '--version', '--dry-run', '--force']); // chiken help の先頭の行にある、どの命令にも使えるもの
const checkCommands = (name: string, md: string) => {
  for (const [, span] of md.matchAll(/`chiken ([^`]+)`/g)) {
    const tokens = span.replace(/^--root \S+ /, '').split(/\s+/);
    const words: string[] = [];
    for (const t of tokens) { if (!/^[a-z]+$/.test(t) || words.length === 2) break; words.push(t); }
    if (!words.length) continue;
    let help = cli(...words, '--help');
    if (!help.ok && words.length === 2) help = cli(words[0], '--help');
    assert.ok(help.ok, `${name}: \`chiken ${span}\` の命令が CLI にない`);
    for (const f of tokens.map((t) => t.replace(/^\[+|\]+$/g, '')).filter((t) => /^--[a-z-]+$/.test(t) && !global.has(t))) {
      assert.ok(help.out.includes(f), `${name}: \`chiken ${span}\` の ${f} が ${words.join(' ')} のヘルプにない`);
    }
  }
};

await step('AI 向けの手順は版を埋めて出し、手順と入口のスキルに書いた命令とオプションは CLI にある', () => {
  const version = JSON.parse(fs.readFileSync(path.join(REPO, 'package.json'), 'utf8')).version as string;
  const env = JSON.parse(cli('--json', 'agents').out).data;
  const topics = env.topics.map((t: { name: string }) => t.name) as string[];
  assert.deepEqual(topics.slice(0, 5), ['overview', 'init', 'ingest', 'record', 'share']);
  for (const t of topics) {
    const text = JSON.parse(cli('--json', 'agents', t).out).data.text as string;
    assert.ok(text.includes(`chiken ${version}`) && !text.includes('{{'), t);
    checkCommands(`agents/${t}.md`, text);
  }
  assert.equal(exec('agents', 'nosuch').status, 1);
  const skills = fs.readdirSync(path.join(REPO, 'agents', 'skills'));
  assert.deepEqual(skills.sort(), ['cli', 'ingest', 'init']);
  for (const d of skills) {
    const md = fs.readFileSync(path.join(REPO, 'agents', 'skills', d, 'SKILL.md'), 'utf8');
    // 入口は版を持たない（手順は動いている CLI が出す）。npx でも動かさない
    assert.doesNotMatch(md, /@kzmshx\/chiken@\d|`npx /, d);
    for (const [, t] of md.matchAll(/`chiken agents ([a-z]+)`/g)) assert.ok(topics.includes(t), `${d}: 主題 ${t} がない`);
    checkCommands(`agents/skills/${d}`, md);
  }
});

await step('skill install は入口を --to の書く先に書き、自分で書いていない同じ名前のスキルは上書きしない。uninstall は自分で書いたものだけ消す', () => {
  // ホームを一時フォルダにして流す（Windows では USERPROFILE がホーム）
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'chiken-home-'));
  const run = (...a: string[]) => {
    const r = spawnSync(process.execPath, [...TSX, path.join(REPO, 'node', 'cli.ts'), '--root', root, '--json', ...a], { cwd: REPO, encoding: 'utf8', env: { ...process.env, HOME: home, USERPROFILE: home } });
    return { status: r.status, env: JSON.parse(r.stdout || '{}') };
  };
  const claude = path.join(home, '.claude', 'skills');
  const agentsDir = path.join(home, '.agents', 'skills');
  assert.equal(run('skill', 'install').status, 1);
  assert.equal(run('skill', 'install', '--to', 'codex').status, 1);
  const r = run('skill', 'install', '--to', 'claude').env.data[0];
  assert.deepEqual(r.written, ['chiken-cli', 'chiken-ingest', 'chiken-init']);
  assert.deepEqual(r.alsoIn, []);
  assert.match(fs.readFileSync(path.join(claude, 'chiken-ingest', 'SKILL.md'), 'utf8'), /^name: chiken-ingest$/m);
  assert.ok(!fs.existsSync(agentsDir));
  assert.equal(run('skill', 'install', '--to', 'claude').env.data[0].unchanged.length, 3);
  // ほかの書く先にも入れると知らせる
  assert.deepEqual(run('skill', 'install', '--to', 'agents').env.data[0].alsoIn, ['claude']);
  // 古い入口は、手順を出すときと skill ls で知らせる
  const f = path.join(claude, 'chiken-cli', 'SKILL.md');
  fs.writeFileSync(f, fs.readFileSync(f, 'utf8').replace('# chiken', '# 古い chiken'));
  assert.deepEqual(run('agents').env.data.stale, [{ to: 'claude', names: ['chiken-cli'] }]);
  assert.deepEqual(run('skill', 'ls').env.data.find((t: { to: string }) => t.to === 'claude').stale, ['chiken-cli']);
  // 古い入口は、install で書き直す
  assert.deepEqual(run('skill', 'install', '--to', 'claude').env.data[0].written, ['chiken-cli']);
  // 印のない同じ名前のスキルがあれば、何も書かずに止める
  assert.deepEqual(run('skill', 'uninstall', '--to', 'agents').env.data[0].removed, ['chiken-cli', 'chiken-ingest', 'chiken-init']);
  fs.mkdirSync(path.join(agentsDir, 'chiken-ingest'), { recursive: true });
  fs.writeFileSync(path.join(agentsDir, 'chiken-ingest', 'SKILL.md'), '---\nname: chiken-ingest\n---\n自分で書いたもの\n');
  const x = run('skill', 'install', '--to', 'agents');
  assert.equal(x.status, 1);
  assert.equal(x.env.error.code, 'exists');
  assert.ok(!fs.existsSync(path.join(agentsDir, 'chiken-cli')));
  assert.deepEqual(run('skill', 'uninstall', '--to', 'agents').env.data[0].removed, []);
  assert.ok(fs.existsSync(path.join(agentsDir, 'chiken-ingest', 'SKILL.md')));
  assert.deepEqual(run('skill', 'uninstall', '--to', 'claude').env.data[0].removed, ['chiken-cli', 'chiken-ingest', 'chiken-init']);
  fs.rmSync(home, { recursive: true, force: true });
});

await step('改行が CRLF のファイルは、書き換えても CRLF のまま残す', () => {
  const f = path.join(root, 'areas.md');
  const lf = fs.readFileSync(f, 'utf8').replace(/\r\n/g, '\n');
  fs.writeFileSync(f, lf.replace(/\n/g, '\r\n'));
  assert.ok(cli('area', 'add', '--id', 'crlf', '--name', '改行', '--sum', 'CRLF のまま', '--context', 'acme').ok);
  const after = fs.readFileSync(f, 'utf8');
  assert.ok(after.includes('crlf') && !/[^\r]\n/.test(after));
  assert.ok(cli('check').ok);
  fs.writeFileSync(f, lf);
});

await step('release は配る zip を作り、中身を <名前>-site/ の下に置く。build --json の標準出力は JSON だけ', () => {
  // 書き出す前の release は、終了コード not_found で止まる
  fs.rmSync(path.join(root, '.chiken', 'release'), { recursive: true, force: true });
  assert.equal(exec('release').status, 2);
  const b = exec('--json', 'build');
  assert.equal(b.status, 0, b.err);
  assert.ok(JSON.parse(b.out).data.exports.length > 0);
  // zip の中身はデータフォルダの .chiken/ の下で組み立てる
  assert.ok(fs.existsSync(path.join(root, '.chiken', 'release', 'conf-team', 'index.html')));
  const r = cli('release');
  assert.ok(r.ok, r.out);
  const zip = path.join(root, 'exports', 'example-conf-site.zip');
  const names = Object.keys(unzipSync(fs.readFileSync(zip)));
  assert.ok(names.includes('example-conf-site/index.html'), names.join(', '));
  assert.ok(names.every((f) => f.startsWith('example-conf-site/') && !f.includes('\\') && !f.endsWith('release.json')));
});

await step('README の例（examples/acme）は点検を通る', () => {
  execFileSync(process.execPath, [...TSX, path.join(REPO, 'node', 'cli.ts'), '--root', path.join(REPO, 'examples', 'acme'), 'check'], { cwd: REPO, stdio: 'pipe' });
});

await step('init で作った雛形は点検を通り、AI が手順へ辿れる AGENTS.md と CLAUDE.md を置く。前からあるデータフォルダには、ないものだけを置く', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'chiken-init-'));
  execFileSync(process.execPath, [...TSX, path.join(REPO, 'node', 'cli.ts'), 'init', dir], { cwd: REPO, stdio: 'pipe' });
  assert.match(fs.readFileSync(path.join(dir, 'AGENTS.md'), 'utf8'), /`chiken agents`/);
  assert.equal(fs.readFileSync(path.join(dir, 'CLAUDE.md'), 'utf8').trim(), '@AGENTS.md');
  execFileSync(process.execPath, [...TSX, path.join(REPO, 'node', 'cli.ts'), '--root', dir, 'check'], { cwd: REPO, stdio: 'pipe' });
  // 前からあるデータフォルダでは、ないものだけを置き、あるものは書き換えない。AGENTS.md に導線がなければ末尾に足す
  const initJson = () => JSON.parse(execFileSync(process.execPath, [...TSX, path.join(REPO, 'node', 'cli.ts'), '--json', 'init', dir], { cwd: REPO, encoding: 'utf8', stdio: 'pipe' })).data;
  const y = fs.readFileSync(path.join(dir, 'chiken.yaml'), 'utf8');
  fs.rmSync(path.join(dir, 'CLAUDE.md'));
  fs.writeFileSync(path.join(dir, 'AGENTS.md'), '# 自分の決まり\n\n- 引用は原文のまま\n');
  const checkOut = () => execFileSync(process.execPath, [...TSX, path.join(REPO, 'node', 'cli.ts'), '--root', dir, 'check'], { cwd: REPO, encoding: 'utf8', stdio: 'pipe' });
  assert.match(checkOut(), /AGENTS\.md does not point to chiken/);
  const r = initJson();
  assert.equal(r.created, false);
  assert.deepEqual(r.files, ['CLAUDE.md']);
  assert.deepEqual(r.appended, ['AGENTS.md']);
  assert.equal(fs.readFileSync(path.join(dir, 'chiken.yaml'), 'utf8'), y);
  assert.match(fs.readFileSync(path.join(dir, 'AGENTS.md'), 'utf8'), /^# 自分の決まり\n\n- 引用は原文のまま\n\n.*`chiken agents`/);
  assert.doesNotMatch(checkOut(), /AGENTS\.md/);
  // もう一度流しても何も変えない
  assert.deepEqual([initJson().files, initJson().appended], [[], []]);
  fs.rmSync(dir, { recursive: true, force: true });
});

await step('編集モードのサーバーは、トークンのない API と写真でないファイルを断る', async () => {
  const port = 5290 + Math.floor(Math.random() * 100);
  const proc = spawn(process.execPath, [...TSX, path.join(REPO, 'node', 'cli.ts'), '--root', root, 'serve', '--edit', '--port', String(port)], { cwd: REPO, stdio: 'ignore', detached: true });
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
    assert.equal((await fetch(`${base}/api/op`, { method: 'POST', headers: { 'x-chiken-token': token, 'content-type': 'text/plain' }, body: '{"argv":["problem","rm","P01"]}' })).status, 415);
    // 画面からの書き換えは、CLI と同じ引数の並びで届き、同じ命令の表で流れる。読む命令は流さない
    const op = (argv: unknown) => fetch(`${base}/api/op`, { method: 'POST', headers: { 'x-chiken-token': token, 'content-type': 'application/json' }, body: JSON.stringify({ argv }) });
    const ok = await op(['problem', 'set', 'P02', 'groups', 'draft']);
    assert.equal(ok.status, 200, await ok.clone().text());
    assert.equal(((await ok.json()) as { ok: boolean }).ok, true);
    assert.deepEqual(json('show', 'P02').groups, ['draft']);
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

fs.rmSync(root, { recursive: true, force: true });
console.log(`${n} 件すべて通った`);
process.exit(0);
