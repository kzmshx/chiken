// データフォルダ（docs/data-layout.md）を読み、chiken.yaml の exports の HTML を書き出す。
//
//   pnpm chiken --root <データフォルダ> build [<エクスポートの名前>]
//
// データフォルダは Markdown だけで、地図（MapData）はここで組み立てる（node/root/read.ts）。書き出す前に点検（node/root/check.ts）を通す。
// 会場の写真はまとまりごとに撮影時刻でセッションに割り当て、縮小画像と大きい画像を写真のフォルダの thumbs/ に書いて、HTML からの相対パスで読む。
// release を持つエクスポートは、zip の中身（レポート・index.html・写真）を .cache/report-<名前>/ に書く（ADR-0010）。

import fs from 'node:fs';
import path from 'node:path';
import { writeReport } from './report';
import type { Payload } from '../../schema/types';
import { readRoot } from '../root/read';
import { check } from '../root/check';
import { ChikenError } from '../root/errors';
import { releaseDir } from './release';
import { leaked } from './scope';
import { makePayload } from './payload';
import { preparePhotos } from './photos';
import { buildApp } from './app';


// ---- ビルド ----

async function buildOne(payload: Payload, name: string, outFile: string, forbid: string[], log: (s: string) => void): Promise<string> {
  const html = await buildApp({ payload, title: payload.title });
  if (forbid.length) {
    const text = html.replace(/data:[a-z/+.-]+;base64,[A-Za-z0-9+/=]+/g, '');
    const leak = leaked(forbid, text);
    if (leak.length) {
      const where = leak.map((w) => { const i = text.toLowerCase().indexOf(w.toLowerCase()); return `${w}: …${text.slice(Math.max(0, i - 80), i + 40)}…`; });
      throw new Error(`forbidden words remain in the HTML (${name}):\n${where.join('\n')}`);
    }
  }
  fs.writeFileSync(outFile, html);
  log(`${path.basename(outFile)}  ${(html.length / 1024 / 1024).toFixed(1)} MB`);
  return html;
}

export interface Built { name: string; out: string; bytes: number; report?: string }

// chiken.yaml の exports を書き出す。only を渡したら、その名前のエクスポートだけ。log は進みを書く先（--json のときは標準エラー）
export async function buildExports(root: string, only?: string, log: (s: string) => void = console.log): Promise<Built[]> {
  if (!fs.existsSync(path.join(root, 'chiken.yaml'))) throw new Error(`no chiken.yaml; pass a chiken data folder: ${root}`);
  const v = readRoot(root);
  // 点検でエラーのあるデータフォルダは書き出さない（隠すつもりのものが出たり、壊れた地図になったりする）
  const errors = check(v).filter((f) => f.level === 'error');
  if (errors.length) throw new ChikenError('check_failed', `not building because the check found errors (see chiken check):\n${errors.slice(0, 10).map((f) => `  ${f.msg}`).join('\n')}${errors.length > 10 ? `\n  and ${errors.length - 10} more` : ''}`);
  const photoOf = await preparePhotos(v);

  const targets = v.config.exports.filter((x) => !only || x.name === only);
  if (only && !targets.length) throw new ChikenError('not_found', `no such export: ${only} (exports in chiken.yaml: ${v.config.exports.map((x) => x.name).join(', ')})`, only);
  const built: Built[] = [];
  for (const e of targets) {
    const forbid = (e.rules && v.config.rules?.[e.rules]?.forbid) || [];
    const out = path.resolve(root, e.out);
    const outDir = path.dirname(out);
    fs.mkdirSync(outDir, { recursive: true });
    // 写真は HTML からの相対パスで読む
    const { payload, map: m, used } = await makePayload(v, e, photoOf, (abs) => path.relative(outDir, abs), log);
    if (forbid.length) {
      const probe = JSON.stringify({ ...payload, map: { ...m, sessions: m.sessions.map((s) => ({ ...s, photos: [] })) } });
      const leak = leaked(forbid, probe);
      if (leak.length) {
        const where = leak.map((w) => { const i = w.startsWith('(?i)') ? probe.search(new RegExp(w.slice(4), 'i')) : probe.toLowerCase().indexOf(w.toLowerCase()); return `${w}: …${probe.slice(Math.max(0, i - 60), i + 40)}…`; });
        throw new Error(`forbidden words remain in the data (${e.name}):\n${where.join('\n')}`);
      }
    }
    const html = await buildOne(payload, e.name, out, forbid, log);
    const b: Built = { name: e.name, out: path.relative(root, out), bytes: html.length };
    built.push(b);
    if (e.release) {
      // zip の中身: レポートと index.html と写真。写真は assets/ の下に写し、HTML の中のパスをそこへ向ける
      const dir = releaseDir(root, e.name);
      fs.rmSync(dir, { recursive: true, force: true }); // 前の書き出しの写真やレポートを zip に残さない
      writeReport(dir, { ...m, flow: undefined, sessions: m.sessions.map(({ photos: _p, ...s }) => s) }, payload.collections.flatMap((b) => (b.summary ? [b.summary] : [])));
      // data/schema.json は chiken のデータの定義（どのデータフォルダでも同じ文）なので、止める語を探さない
      const text = fs.readdirSync(dir, { recursive: true }).filter((f) => (String(f).endsWith('.md') || String(f).endsWith('.json')) && String(f) !== path.join('data', 'schema.json')).map((f) => fs.readFileSync(path.join(dir, String(f)), 'utf8')).join('\n');
      const leak = leaked(forbid, text);
      if (leak.length) throw new Error(`forbidden words remain in the report (${e.name}): ${leak.join(', ')}`);
      let site = html;
      fs.mkdirSync(path.join(dir, 'assets'), { recursive: true });
      for (const f of used) {
        fs.copyFileSync(f, path.join(dir, 'assets', path.basename(f)));
        site = site.split(JSON.stringify(path.relative(outDir, f)).slice(1, -1)).join(`assets/${path.basename(f)}`);
      }
      fs.writeFileSync(path.join(dir, 'index.html'), site);
      if (e.release) fs.writeFileSync(path.join(dir, 'release.json'), JSON.stringify(e.release, null, 2));
      log(`zip contents: ${dir} (${used.size / 2} photos)`);
      b.report = dir;
    }
  }
  return built;
}
