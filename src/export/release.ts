// Packs an export with release into a zip to hand out (ADR-0010). Run chiken build first.
//
//   chiken --folder <data folder> release [<export name>]
//
// Zips the contents of <data folder>/.chiken/release/<name>/ (index.html, report, photos) into <release.name>-site.zip next to the built HTML.

import fs from 'node:fs';
import path from 'node:path';
import { zipSync } from 'fflate';
import { readDataFolder } from '../store/markdown-folder/read';
import { ChikenError } from '../runtime/errors';

// Where the zip contents are assembled. Separate per data folder (under .chiken/) so exports with the same name in other data folders do not mix
export const releaseDir = (root: string, name: string) => path.join(root, '.chiken', 'release', name);

export function releaseZip(root: string, only?: string, dir?: string, log: (s: string) => void = console.log): string {
  const v = readDataFolder(root);
  const e = v.config.exports.find((x) => (only ? x.name === only : !!x.release));
  if (!e?.release) throw new ChikenError('not_found', only ? `no such export, or it has no release: ${only} (exports in chiken.yaml)` : 'no export has a release (exports in chiken.yaml)', only);
  // The zip goes next to the built HTML
  const outDir = dir ?? path.dirname(path.resolve(root, e.out));
  const name = e.release.name;
  const report = releaseDir(root, e.name);
  if (!fs.existsSync(path.join(report, 'index.html'))) throw new ChikenError('not_found', `nothing has been built; run chiken build first: ${report}`);
  fs.mkdirSync(outDir, { recursive: true });
  const zip = path.join(outDir, `${name}-site.zip`);
  // Inside the zip everything is under <name>-site/ with / as separator on every OS. Built in Node so it works without a zip command (Windows)
  const entries: Record<string, Uint8Array> = {};
  for (const f of fs.readdirSync(report, { recursive: true }).map(String)) {
    const abs = path.join(report, f);
    if (f === 'release.json' || !fs.statSync(abs).isFile()) continue;
    entries[`${name}-site/${f.split(path.sep).join('/')}`] = fs.readFileSync(abs);
  }
  fs.writeFileSync(zip, zipSync(entries, { level: 6 }));
  log(`${path.relative(process.cwd(), zip)}  ${(fs.statSync(zip).size / 1024 / 1024).toFixed(1)} MB`);
  return zip;
}
