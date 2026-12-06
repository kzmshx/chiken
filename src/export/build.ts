// Reads the data folder (docs/data-layout.md) and builds the HTML of the exports in chiken.yaml.
//
//   pnpm chiken --folder <data folder> build [<export name>]
//
// The data folder is Markdown only; the knowledge base (KnowledgeBase) is built here (src/store/markdown-folder/read.ts). The check (src/store/markdown-folder/file-check.ts) runs before building.
// Venue photos are assigned to sessions by capture time per collection; thumbnails and large images go to thumbs/ in the photo folder and are loaded by paths relative to the HTML.
// An export with release writes the zip contents (report, index.html, photos) to .cache/report-<name>/ (ADR-0010).

import fs from 'node:fs';
import path from 'node:path';
import { writeReport } from './report';
import type { Payload } from '../screen/payload';
import { readDataFolder } from '../store/markdown-folder/read';
import { check } from '../store/markdown-folder/file-check';
import { ChikenError } from '../runtime/errors';
import { releaseDir } from './release';
import { assertClean } from './scope';
import { makePayload } from './payload';
import { preparePhotos } from './photos';
import { buildApp } from './app';


// ---- Build ----

async function buildOne(payload: Payload, name: string, outFile: string, forbid: string[], log: (s: string) => void): Promise<string> {
  const html = await buildApp({ payload, title: payload.title });
  // Forbidden words are searched only in what came in as data, not in the screen code and style (the same in every export, and public) or embedded images (base64).
  // The screen code contains the catalogs ("My view" and so on), so searching it would stop exports on words not in the data
  const appCode = /<script(?![^>]*id="chiken-data")[^>]*>[\s\S]*?<\/script>|<style[^>]*>[\s\S]*?<\/style>/g;
  assertClean(forbid, html.replace(appCode, '').replace(/data:[a-z/+.-]+;base64,[A-Za-z0-9+/=]+/g, ''), `the HTML (${name})`);
  fs.writeFileSync(outFile, html);
  log(`${path.basename(outFile)}  ${(html.length / 1024 / 1024).toFixed(1)} MB`);
  return html;
}

export interface Built { name: string; out: string; bytes: number; report?: string }

// Builds the exports in chiken.yaml, or only the one named by only. log receives progress (stderr with --json)
export async function buildExports(root: string, only?: string, log: (s: string) => void = console.log): Promise<Built[]> {
  if (!fs.existsSync(path.join(root, 'chiken.yaml'))) throw new Error(`no chiken.yaml; pass a chiken data folder: ${root}`);
  const v = readDataFolder(root);
  // A data folder with check errors is not built (what should be hidden could show, or the export could be broken)
  const errors = check(v).filter((f) => f.level === 'error');
  if (errors.length) throw new ChikenError('check_failed', `not building because the check found errors (see chiken check):\n${errors.slice(0, 10).map((f) => `  ${f.msg}`).join('\n')}${errors.length > 10 ? `\n  and ${errors.length - 10} more` : ''}`);
  const photoOf = await preparePhotos(v, log);

  const targets = v.config.exports.filter((x) => !only || x.name === only);
  if (only && !targets.length) throw new ChikenError('not_found', `no such export: ${only} (exports in chiken.yaml: ${v.config.exports.map((x) => x.name).join(', ')})`, only);
  const built: Built[] = [];
  for (const e of targets) {
    const forbid = (e.checks && v.config.checks?.[e.checks]?.forbid) || [];
    const out = path.resolve(root, e.out);
    const outDir = path.dirname(out);
    fs.mkdirSync(outDir, { recursive: true });
    // Photos and covers are loaded by paths relative to the HTML, written with / on every OS (a URL, not a file path)
    const urlOf = (abs: string) => path.relative(outDir, abs).split(path.sep).join('/');
    const { payload, map: m, used } = await makePayload(v, e, photoOf, urlOf, log);
    // Search without the photo paths
    assertClean(forbid, JSON.stringify({ ...payload, map: { ...m, sessions: m.sessions.map((s) => ({ ...s, photos: [] })), sources: m.sources.map(({ cover: _c, pictures: _p, ...s }) => s) } }), `the data (${e.name})`);
    const html = await buildOne(payload, e.name, out, forbid, log);
    const b: Built = { name: e.name, out: path.relative(root, out), bytes: html.length };
    built.push(b);
    if (e.release) {
      // Zip contents: the report, index.html and photos. Photos are copied under assets/ and the paths in the HTML point there
      const dir = releaseDir(root, e.name);
      fs.rmSync(dir, { recursive: true, force: true }); // Keep photos and reports of an earlier build out of the zip
      const { flow: _flow, ...kb } = m;
      writeReport(dir, { ...kb, sessions: m.sessions.map(({ photos: _p, ...s }) => s), sources: m.sources.map(({ cover: _c, pictures: _p, ...s }) => s) }, payload.collections.flatMap((b) => (b.summary ? [b.summary] : [])), payload.lang);
      // data/schema.json is chiken's data definition (the same text for every data folder), so forbidden words are not searched in it
      const text = fs.readdirSync(dir, { recursive: true }).filter((f) => (String(f).endsWith('.md') || String(f).endsWith('.json')) && String(f) !== path.join('data', 'schema.json')).map((f) => fs.readFileSync(path.join(dir, String(f)), 'utf8')).join('\n');
      assertClean(forbid, text, `the report (${e.name})`);
      let site = html;
      fs.mkdirSync(path.join(dir, 'assets'), { recursive: true });
      for (const f of used) {
        fs.copyFileSync(f, path.join(dir, 'assets', path.basename(f)));
        site = site.split(JSON.stringify(urlOf(f)).slice(1, -1)).join(`assets/${path.basename(f)}`);
      }
      fs.writeFileSync(path.join(dir, 'index.html'), site);
      if (e.release) fs.writeFileSync(path.join(dir, 'release.json'), JSON.stringify(e.release, null, 2));
      log(`zip contents: ${dir} (${used.size} pictures)`);
      b.report = dir;
    }
  }
  return built;
}
