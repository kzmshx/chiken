// 編集モード。画面を手元のサーバーで開き、つながりと種類を画面の上で付け外しして、データフォルダのファイルの frontmatter に書き戻す。
//
//   pnpm chiken serve [--edit] [--port 5178] [--export <エクスポートの名前>] [--watch]
//
// --watch はソースの clone での開発用。src/ と schema/ が変わったら画面を組み立て直し、開いているページを読み直させる
//
// 書き換えは CLI と同じトランザクション（node/root/tx.ts）で流し、点検で止まったら戻す。画面は書き換えるたびにデータを読み直す。
// 手元だけで使う。外から届かないよう 127.0.0.1 で待ち受ける。

import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { buildApp, forgetTemplates } from './export/app';
import { FROM_SOURCE, REPO } from './lib/paths';
import { makePayload } from './export/payload';
import { preparePhotos, type Photo } from './export/photos';
import { readRoot, type ExportConf } from './root/read';
import { catalogOf, langOf } from '../schema/i18n';

// 画面から届いた書き換えの命令（CLI と同じ引数の並び）を流す。CLI が命令の表で計画し、トランザクションに流す
export type RunWords = (words: string[]) => { results: unknown[]; rolledBack: boolean; introduced: { msg: string }[] };

export async function serve(root: string, opts: { port: number; edit: boolean; exportName?: string; watch?: boolean }, run: RunWords) {
  console.log('building the screen…');
  // 起動ごとのトークン。画面の HTML に埋め、API を呼ぶときにヘッダーで送らせる。ほかのサイトのページからは読めないので、
  // そこから API を呼ばれても通らない（CSRF と DNS rebinding への備え）
  const token = randomBytes(24).toString('hex');
  // 画面の言葉は起動したときのデータフォルダ（--export を渡したらそのエクスポート）の lang。データを読んだあとは、データの lang で描く
  // 読めないデータフォルダでも起動はし、画面でデータの誤りを見せる
  const lang = (() => {
    try {
      const conf = readRoot(root).config;
      return langOf(conf.exports.find((x) => x.name === opts.exportName)?.lang ?? conf.lang);
    } catch { return langOf(undefined); }
  })();
  const watch = !!opts.watch && FROM_SOURCE;
  if (opts.watch && !FROM_SOURCE) console.log('--watch works only from a clone of the source; ignored');
  const page = async () => {
    const built = await buildApp({ payload: null, edit: true, title: opts.edit ? catalogOf(lang).edit.title : 'chiken', lang });
    return built.replace('<head>', `<head><meta name="chiken-token" content="${token}">${watch ? '<meta name="chiken-watch" content="1">' : ''}`);
  };
  let html = await page();
  // 画面の版。--watch で組み立て直すたびに上げ、ページは /api/version を見て変わったら読み直す
  let version = 1;
  if (watch) {
    let timer: NodeJS.Timeout | undefined;
    let building = Promise.resolve();
    const rebuild = () => {
      building = building.then(async () => {
        const t0 = Date.now();
        forgetTemplates();
        try { html = await page(); version++; console.log(`rebuilt the screen (${Date.now() - t0} ms)`); } catch (e) { console.error(`could not rebuild the screen: ${(e as Error).message}`); }
      });
    };
    for (const dir of ['src', 'schema']) {
      fs.watch(path.join(REPO, dir), { recursive: true }, (_e, f) => {
        if (f && /\.(json)$/.test(String(f))) return;
        clearTimeout(timer);
        timer = setTimeout(rebuild, 200);
      });
    }
    console.log('watching src/ and schema/');
  }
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
        if (req.headers['x-chiken-token'] !== token) return send(res, 403, { error: 'wrong token (reload the page)' });
        if (req.method === 'POST' && !(req.headers['content-type'] ?? '').startsWith('application/json')) return send(res, 415, { error: 'send JSON' });
      }
      if (req.method === 'GET' && url.pathname === '/') return send(res, 200, html, 'text/html');
      if (req.method === 'GET' && url.pathname === '/api/payload') return send(res, 200, await payload());
      if (req.method === 'GET' && url.pathname === '/api/version') return send(res, 200, { version });
      if (req.method === 'POST' && url.pathname === '/api/op') {
        if (!opts.edit) return send(res, 403, { error: 'not in edit mode (start chiken serve with --edit)' });
        const { argv } = JSON.parse(await readBody(req)) as { argv: unknown };
        if (!Array.isArray(argv) || !argv.every((x) => typeof x === 'string')) return send(res, 400, { error: 'send argv as an array of strings (the same words as the CLI)' });
        const r = run(argv);
        const errors = r.introduced.map((x) => x.msg);
        console.log(`chiken ${argv.join(' ')} → ${r.rolledBack ? 'undone' : 'written'}`);
        return send(res, r.rolledBack ? 409 : 200, { ok: !r.rolledBack, result: r.results[0], errors });
      }
      // データフォルダのファイルを、OS で .md に結び付いたアプリ（エディタ）で開く。特定のエディタには頼らない
      if (req.method === 'POST' && url.pathname === '/api/open') {
        if (!opts.edit) return send(res, 403, { error: 'not in edit mode' });
        const { id } = JSON.parse(await readBody(req)) as { id: string };
        const f = readRoot(root).files.get(id);
        if (!f) return send(res, 404, { error: `not found: ${id}` });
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
  server.listen(opts.port, '127.0.0.1', () => console.log(`http://127.0.0.1:${opts.port}/ ${opts.edit ? '(edit mode)' : ''}`));
}
