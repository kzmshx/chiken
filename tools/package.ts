// npm に出す前の組み立て（pnpm pack・npm publish の prepack で流れる）。
// 1. 画面の雛形 3 つを templates/ に組み立てる（使う人の手元では Vite を動かさない）
// 2. CLI を dist/cli.mjs に 1 ファイルにまとめる（依存のパッケージは外に置き、dependencies から入れる）

import fs from 'node:fs';
import path from 'node:path';
import { build } from 'esbuild';
import { buildTemplate } from '../node/export/template-build';
import { REPO } from '../node/lib/paths';

const templates = path.join(REPO, 'templates');
fs.rmSync(templates, { recursive: true, force: true });
fs.mkdirSync(templates, { recursive: true });
for (const v of ['view', 'view-mermaid', 'edit'] as const) {
  await buildTemplate(v, templates);
  fs.rmSync(path.join(templates, `dist-${v}`), { recursive: true, force: true });
  console.log(`templates/${v}.html  ${(fs.statSync(path.join(templates, `${v}.html`)).size / 1024 / 1024).toFixed(1)} MB`);
}

await build({
  entryPoints: [path.join(REPO, 'node', 'cli.ts')],
  outfile: path.join(REPO, 'dist', 'cli.mjs'),
  bundle: true,
  platform: 'node',
  format: 'esm',
  target: 'node22',
  packages: 'external',
  // 雛形を組み立てる部分（Vite を読む）は、パッケージでは使わないので外す
  external: ['./template-build'],
  banner: { js: '#!/usr/bin/env node' },
  define: { 'process.env.CHIKEN_BUNDLED': '"1"' },
  logLevel: 'warning',
});
fs.chmodSync(path.join(REPO, 'dist', 'cli.mjs'), 0o755);
console.log('dist/cli.mjs');
