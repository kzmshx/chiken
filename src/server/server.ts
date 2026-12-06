// Edit mode (the default; --view opens the screen for viewing only). Serves the screen from a local server, lets links and kinds be changed on the screen, and writes them back to the frontmatter of the data folder's files.
//
//   pnpm chiken serve [--view] [--port 5178] [--export <export name>] [--watch]
//
// --watch is for development in a source clone. When src/screen/, src/domain/ or src/i18n/ changes, it rebuilds the screen and makes open pages reload
//
// Edits run through the same transaction as the CLI (src/store/markdown-folder/transaction.ts) and are rolled back if the check stops them. The screen reloads the data after each edit.
// The server also watches the data folder and bumps the version of the data when a note or chiken.yaml changes (a CLI or an editor wrote it), and the screen,
// which polls /api/version, reads the data again, so a screen left open does not show what was there before
// Local use only. Listens on 127.0.0.1 so it cannot be reached from outside.

import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { buildApp, forgetTemplates } from '../export/app';
import { FROM_SOURCE, REPO } from '../runtime/paths';
import { makePayload } from '../export/payload';
import { preparePhotos, type Photo } from '../export/photos';
import { readDataFolder, screenLangOf, type ExportConf } from '../store/markdown-folder/read';
import { catalogOf, langOf } from '../i18n';

// Runs edit commands sent from the screen (the same argument lists as the CLI). The CLI plans them with the command table and runs them in a transaction
export type RunWords = (words: string[]) => { results: unknown[]; rolledBack: boolean; introduced: { msg: string }[] };

export async function serve(root: string, opts: { port: number; edit: boolean; exportName?: string; watch?: boolean }, run: RunWords) {
  console.log('building the screen…');
  // A token per launch. It is embedded in the screen's HTML and sent in a header on API calls. Pages of other sites cannot read it,
  // so API calls from them fail (protection against CSRF and DNS rebinding)
  const token = randomBytes(24).toString('hex');
  // The screen language at launch (ADR-0056, with the export given with --export). Once the data is loaded, it renders in the language of the Payload
  // It starts even if the data folder cannot be read, and shows the data errors on the screen
  const lang = (() => {
    try {
      const conf = readDataFolder(root).config;
      return screenLangOf(conf, conf.exports.find((x) => x.name === opts.exportName));
    } catch { return langOf(undefined); }
  })();
  const watch = !!opts.watch && FROM_SOURCE;
  if (opts.watch && !FROM_SOURCE) console.log('--watch works only from a clone of the source; ignored');
  const page = async () => {
    const built = await buildApp({ payload: null, edit: true, title: opts.edit ? catalogOf(lang).edit.title : 'chiken', lang });
    return built.replace('<head>', `<head><meta name="chiken-token" content="${token}">${watch ? '<meta name="chiken-watch" content="1">' : ''}`);
  };
  let html = await page();
  // Screen version. Bumped on each --watch rebuild; pages poll /api/version and reload when it changes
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
    for (const dir of ['src/screen', 'src/domain', 'src/i18n']) {
      fs.watch(path.join(REPO, dir), { recursive: true }, (_e, f) => {
        if (f && /\.(json)$/.test(String(f))) return;
        clearTimeout(timer);
        timer = setTimeout(rebuild, 200);
      });
    }
    console.log('watching src/screen/, src/domain/ and src/i18n/');
  }
  // Data version. Bumped when the data folder changes from outside, and after each edit from the screen. /api/payload sends the version it was read at (x-chiken-data)
  let data = 1;
  // An edit from the screen bumps the version itself; the watch events of its own writes come after, so they are let pass for a moment
  let quietUntil = 0;
  {
    let timer: NodeJS.Timeout | undefined;
    const DATA_FILE = /\.(md|ya?ml)$/;
    try {
      fs.watch(root, { recursive: true }, (_e, f) => {
        const rel = f ? String(f) : '';
        if (!DATA_FILE.test(rel) || rel.split(/[\\/]/).includes('.chiken')) return;
        clearTimeout(timer);
        timer = setTimeout(() => { if (Date.now() >= quietUntil) data++; }, 200);
      });
    } catch (e) { console.error(`cannot watch the data folder; reload the page to see changes made outside the screen (${(e as Error).message})`); }
  }
  const hosts = new Set([`127.0.0.1:${opts.port}`, `localhost:${opts.port}`]);
  let photoOf: Map<string, Photo[]> | null = null;
  let photoFiles = new Set<string>(); // Files /file/ may return (venue photos and the thumbnails of covers)

  const payload = async () => {
    const v = readDataFolder(root);
    photoOf ??= await preparePhotos(v);
    // Shows everything by default. --export narrows it to the scope of one export in chiken.yaml.
    // It is a screen for fixing things, so groups, checks and taken do not filter anything out
    const found = v.config.exports.find((x) => x.name === opts.exportName);
    const e: ExportConf = found ? { ...found, include: undefined, exclude: undefined, checks: undefined, lead: undefined, firsthand: false } : { name: 'edit', title: v.config.title, subtitle: v.config.lead, problems: 'all', out: '' };
    const { payload: p, used } = await makePayload(v, e, photoOf, (abs) => `/file/${encodeURIComponent(path.relative(root, abs))}`);
    photoFiles = used;
    if (opts.edit) p.edit = { files: Object.fromEntries([...v.files].map(([id, f]) => [id, path.relative(root, f)])) };
    return p;
  };

  // The page holds the token of the API, so no other page may frame it (a click on a hidden frame would edit), and types are not guessed
  const FRAME_GUARD = { 'x-frame-options': 'DENY', 'content-security-policy': "frame-ancestors 'none'", 'x-content-type-options': 'nosniff' };
  const send = (res: http.ServerResponse, code: number, body: unknown, type = 'application/json', extra: Record<string, string> = {}) => {
    res.writeHead(code, { 'content-type': `${type}; charset=utf-8`, 'cache-control': 'no-store', ...FRAME_GUARD, ...extra });
    res.end(typeof body === 'string' || Buffer.isBuffer(body) ? body : JSON.stringify(body));
  };
  const readBody = (req: http.IncomingMessage) => new Promise<string>((ok) => { let b = ''; req.on('data', (c) => { b += c; }); req.on('end', () => ok(b)); });

  const server = http.createServer(async (req, res) => {
    const url = new URL(req.url ?? '/', 'http://localhost');
    try {
      // Answer only when opened by a local host name (127.0.0.1, localhost)
      if (!hosts.has(req.headers.host ?? '')) return send(res, 403, 'forbidden', 'text/plain');
      // The API needs the token. Edits accept JSON only
      if (url.pathname.startsWith('/api/')) {
        if (req.headers['x-chiken-token'] !== token) return send(res, 403, { error: 'wrong token (reload the page)' });
        if (req.method === 'POST' && !(req.headers['content-type'] ?? '').startsWith('application/json')) return send(res, 415, { error: 'send JSON' });
      }
      if (req.method === 'GET' && url.pathname === '/') return send(res, 200, html, 'text/html');
      if (req.method === 'GET' && url.pathname === '/api/payload') { const at = data; return send(res, 200, await payload(), 'application/json', { 'x-chiken-data': String(at) }); }
      if (req.method === 'GET' && url.pathname === '/api/version') return send(res, 200, { version, data });
      if (req.method === 'POST' && url.pathname === '/api/op') {
        if (!opts.edit) return send(res, 403, { error: 'opened for viewing only (start chiken serve without --view)' });
        const { argv } = JSON.parse(await readBody(req)) as { argv: unknown };
        if (!Array.isArray(argv) || !argv.every((x) => typeof x === 'string')) return send(res, 400, { error: 'send argv as an array of strings (the same words as the CLI)' });
        const r = run(argv);
        if (!r.rolledBack) { data++; quietUntil = Date.now() + 1000; }
        const errors = r.introduced.map((x) => x.msg);
        console.log(`chiken ${argv.join(' ')} → ${r.rolledBack ? 'undone' : 'written'}`);
        return send(res, r.rolledBack ? 409 : 200, { ok: !r.rolledBack, result: r.results[0], errors });
      }
      // Opens a data folder file in the app the OS associates with .md (an editor). Does not depend on a specific editor
      if (req.method === 'POST' && url.pathname === '/api/open') {
        if (!opts.edit) return send(res, 403, { error: 'opened for viewing only' });
        const { id } = JSON.parse(await readBody(req)) as { id: string };
        const f = readDataFolder(root).files.get(id);
        if (!f) return send(res, 404, { error: `not found: ${id}` });
        const [cmd, ...pre] = process.platform === 'darwin' ? ['open'] : process.platform === 'win32' ? ['cmd', '/c', 'start', ''] : ['xdg-open'];
        execFile(cmd, [...pre, f]);
        return send(res, 200, { ok: true });
      }
      if (req.method === 'GET' && url.pathname.startsWith('/file/')) {
        // Returns photo thumbnails only, never notes or settings of the data folder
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
