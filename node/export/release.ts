// release を持つエクスポートを、配る zip にまとめる（ADR-0010）。先に chiken build を流しておく。
//
//   pnpm chiken --root <データフォルダ> release [<エクスポートの名前>]
//
// <作業場所>/report-<名前>/ の中身（index.html・レポート・写真）を、書き出した HTML と同じフォルダの <release.name>-site.zip にする。

import fs from 'node:fs';
import path from 'node:path';
import { zipSync } from 'fflate';
import { CACHE } from '../lib/paths';
import { readRoot } from '../root/read';

export function releaseZip(root: string, only?: string, dir?: string, log: (s: string) => void = console.log): string {
  const v = readRoot(root);
  const e = v.config.exports.find((x) => (only ? x.name === only : !!x.release));
  if (!e?.release) throw new Error('release を持つエクスポートがない（chiken.yaml の exports）');
  // zip は書き出した HTML と同じフォルダに置く
  const outDir = dir ?? path.dirname(path.resolve(root, e.out));
  const name = e.release.name;
  const report = path.join(CACHE, `report-${e.name}`);
  if (!fs.existsSync(path.join(report, 'index.html'))) throw new Error(`書き出したものがない。先に chiken build を流す: ${report}`);
  fs.mkdirSync(outDir, { recursive: true });
  const zip = path.join(outDir, `${name}-site.zip`);
  // zip の中は <名前>-site/ の下に置き、区切りは OS によらず / にする。zip のコマンドがない環境（Windows）でも作れるよう、Node の中で作る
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
