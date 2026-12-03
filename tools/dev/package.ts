// The build before publishing to npm (runs in prepack of pnpm pack and npm publish).
// 1. Builds the 3 screen templates into templates/ (so Vite does not run on the user's machine)
// 2. Bundles the CLI into one file, dist/cli.mjs (dependencies stay external and are installed from dependencies)
// 3. Writes the JSON Schema of the data folder files into dist/json-schema/ (tools/generate/json-schema.ts)

import fs from 'node:fs';
import path from 'node:path';
import { build } from 'esbuild';
import { buildTemplate } from '../../src/export/template-build';
import { writeJsonSchema } from '../generate/json-schema';
import { REPO } from '../../src/runtime/paths';

const templates = path.join(REPO, 'templates');
fs.rmSync(templates, { recursive: true, force: true });
fs.mkdirSync(templates, { recursive: true });
for (const v of ['view', 'view-mermaid', 'edit'] as const) {
  await buildTemplate(v, templates);
  fs.rmSync(path.join(templates, `dist-${v}`), { recursive: true, force: true });
  console.log(`templates/${v}.html  ${(fs.statSync(path.join(templates, `${v}.html`)).size / 1024 / 1024).toFixed(1)} MB`);
}

await build({
  entryPoints: [path.join(REPO, 'src', 'cli', 'bin.ts')],
  outfile: path.join(REPO, 'dist', 'cli.mjs'),
  bundle: true,
  platform: 'node',
  format: 'esm',
  target: 'node22',
  packages: 'external',
  // The part that builds the templates (it loads Vite) is not used in the package, so leave it out
  external: ['./template-build'],
  banner: { js: '#!/usr/bin/env node' },
  define: { 'process.env.CHIKEN_BUNDLED': '"1"' },
  logLevel: 'warning',
});
fs.chmodSync(path.join(REPO, 'dist', 'cli.mjs'), 0o755);
console.log('dist/cli.mjs');

const schemas = writeJsonSchema(path.join(REPO, 'dist', 'json-schema'));
console.log(`dist/json-schema/ (${schemas.length} files)`);
