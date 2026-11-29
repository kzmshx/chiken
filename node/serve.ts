// 編集モード。画面を手元のサーバーで開き、つながりと種類を画面の上で付け外しして、データフォルダのファイルの frontmatter に書き戻す。
//
//   pnpm chiken serve [--edit] [--port 5178] [--export <書き出しの名前>]
//
// 書き換えは CLI と同じトランザクション（node/root/tx.ts）で流し、点検で止まったら戻す。画面は書き換えるたびにデータを読み直す。
// 手元だけで使う。外から届かないよう 127.0.0.1 で待ち受ける。

import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { buildApp } from './export/app';
import { makePayload } from './export/payload';
import { preparePhotos, type Photo } from './export/photos';
import { ops } from './root/ops';
import { readRoot, type ExportConf } from './root/read';
import { transact } from './root/tx';

// 画面から呼べる書き換え。名前は root/ops.ts の ops と同じ
const ALLOWED = ['link', 'tag', 'set', 'setInsight', 'rename', 'rm', 'merge'] as const;
type OpName = (typeof ALLOWED)[number];

export async function serve(root: string, opts: { port: number; edit: boolean; exportName?: string }) {
  console.log('画面をビルドしている…');
  // 起動ごとのトークン。画面の HTML に埋め、API を呼ぶときにヘッダーで送らせる。ほかのサイトのページからは読めないので、
  // そこから API を呼ばれても通らない（CSRF と DNS rebinding への備え）
  const token = randomBytes(24).toString('hex');
  const built = await buildApp({ payload: null, edit: true, title: opts.edit ? 'chiken（編集モード）' : 'chiken', key: 'edit' });
  const html = built.replace('<head>', `<head><meta name="chiken-token" content="${token}">`);
  const hosts = new Set([`127.0.0.1:${opts.port}`, `localhost:${opts.port}`]);
  let photoOf: Map<string, Photo[]> | null = null;
  let photoFiles = new Set<string>(); // /file/ で返してよいファイル（写真だけ）

  const payload = async () => {
    const v = readRoot(root);
    photoOf ??= await preparePhotos(v);
    // 既定はすべてを出す。--export で chiken.yaml の exports の 1 つの範囲に合わせられる。
    // 直すための画面なので、グループと規則と受け取り方では外さない
    const found = v.config.exports.find((x) => x.name === opts.exportName);
    const e: ExportConf = found ? { ...found, include: undefined, exclude: undefined, rules: undefined, firsthand: false } : { name: 'edit', title: v.config.title, subtitle: v.config.lead, problems: 'all', out: '' };
    photoFiles = new Set([...photoOf.values()].flat().flatMap((x) => [x.t, x.f]));
    const { payload: p } = await makePayload(v, e, photoOf, (abs) => `/file/${encodeURIComponent(path.relative(root, abs))}`);
    if (opts.edit) p.edit = { files: Object.fromEntries([...v.files].map(([id, f]) => [id, path.relative(root, f)])) };
    return p;
  };

  const send = (res: http.ServerResponse, code: number, body: unknown, type = 'application/json') => {
    res.writeHead(code, { 'content-type': `${type}; charset=utf-8`, 'cache-control': 'no-store' });
    res.end(typeof body === 'string' || Buffer.isBuffer(body) ? body : JSON.stringify(body));
  };
  const readBody = (req: http.IncomingMessage) => new Promise<string>((ok) => { let b = ''; req.on('data', (c) => { b += c; }); req.on('end', () => ok(b)); });

  const server = http.createServer(async (req, res) => {
    const url = new URL(req.url ?? '/', 'http://localhost');
    try {
      // 手元の名前（127.0.0.1・localhost）で開かれたときだけ答える
      if (!hosts.has(req.headers.host ?? '')) return send(res, 403, 'forbidden', 'text/plain');
      // API はトークンが要る。書き換えは JSON だけを受け付ける
      if (url.pathname.startsWith('/api/')) {
        if (req.headers['x-chiken-token'] !== token) return send(res, 403, { error: 'トークンが合わない（画面を開き直す）' });
        if (req.method === 'POST' && !(req.headers['content-type'] ?? '').startsWith('application/json')) return send(res, 415, { error: 'JSON で送る' });
      }
      if (req.method === 'GET' && url.pathname === '/') return send(res, 200, html, 'text/html');
      if (req.method === 'GET' && url.pathname === '/api/payload') return send(res, 200, await payload());
      if (req.method === 'POST' && url.pathname === '/api/op') {
        if (!opts.edit) return send(res, 403, { error: '編集モードではない（--edit を付けて開く）' });
        const { op, args } = JSON.parse(await readBody(req)) as { op: OpName; args: unknown[] };
        if (!ALLOWED.includes(op)) return send(res, 400, { error: `使えない命令: ${op}` });
        const fn = ops[op] as (...a: unknown[]) => unknown;
        const r = transact(root, (tx, v) => fn(tx, v, ...args));
        const errors = r.check ? [...(r.check.schema ? [r.check.schema] : []), ...r.check.findings.filter((x) => x.level === 'error').map((x) => x.msg)] : [];
        console.log(`${op} ${JSON.stringify(args)} → ${r.rolledBack ? '戻した' : '書いた'}`);
        return send(res, r.rolledBack ? 409 : 200, { ok: !r.rolledBack, result: r.result, errors });
      }
      // データフォルダのファイルを、OS で .md に結び付いたアプリ（エディタ）で開く。特定のエディタには頼らない
      if (req.method === 'POST' && url.pathname === '/api/open') {
        if (!opts.edit) return send(res, 403, { error: '編集モードではない' });
        const { id } = JSON.parse(await readBody(req)) as { id: string };
        const f = readRoot(root).files.get(id);
        if (!f) return send(res, 404, { error: `見つからない: ${id}` });
        const [cmd, ...pre] = process.platform === 'darwin' ? ['open'] : process.platform === 'win32' ? ['cmd', '/c', 'start', ''] : ['xdg-open'];
        execFile(cmd, [...pre, f]);
        return send(res, 200, { ok: true });
      }
      if (req.method === 'GET' && url.pathname.startsWith('/file/')) {
        // 写真の縮小画像だけを返す。データフォルダのノートや設定は返さない
        const f = path.resolve(root, decodeURIComponent(url.pathname.slice('/file/'.length)));
        if (!photoFiles.has(f) || !fs.existsSync(f)) return send(res, 404, 'not found', 'text/plain');
        return send(res, 200, fs.readFileSync(f), 'image/jpeg');
      }
      send(res, 404, 'not found', 'text/plain');
    } catch (e) {
      send(res, 400, { error: (e as Error).message });
    }
  });
  server.listen(opts.port, '127.0.0.1', () => console.log(`http://127.0.0.1:${opts.port}/ ${opts.edit ? '（編集モード）' : ''}`));
}
