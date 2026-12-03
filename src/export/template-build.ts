// Builds the screen templates with Vite. Used only in a source clone and before publishing to npm (tools/dev/package.ts).
// Not loaded when running from the npm package (Vite is in devDependencies)

import fs from 'node:fs';
import path from 'node:path';
import tailwind from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { build, type Plugin } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';
import { REPO } from '../runtime/paths';
import type { Variant } from './app';

// Puts the icon (src/screen/favicon.svg) into head as a data URI. The HTML ships as one file, so it is not a separate file
function faviconPlugin(): Plugin {
  return {
    name: 'chiken-favicon',
    transformIndexHtml: () => [{ tag: 'link', attrs: { rel: 'icon', type: 'image/svg+xml', href: `data:image/svg+xml;base64,${fs.readFileSync(path.join(REPO, 'src', 'screen', 'favicon.svg')).toString('base64')}` }, injectTo: 'head' }],
  };
}

// Each process builds into its own folder and puts the result in place with a rename, so that builds running at the same time
// (test files run in parallel) never empty or half-write a folder another one is reading
export async function buildTemplate(v: Variant, outDir: string): Promise<string> {
  const dist = path.join(outDir, `dist-${v}-${process.pid}-${Date.now()}`);
  let html: string;
  try {
    await build({
      root: path.join(REPO, 'src', 'screen'),
      logLevel: 'warn',
      plugins: [react(), tailwind(), viteSingleFile(), faviconPlugin()],
      define: { __MERMAID__: JSON.stringify(v !== 'view'), __EDIT__: JSON.stringify(v === 'edit') },
      build: { outDir: dist, emptyOutDir: true, assetsInlineLimit: 100_000_000, chunkSizeWarningLimit: 100_000 },
    });
    html = fs.readFileSync(path.join(dist, 'index.html'), 'utf8');
  } finally {
    fs.rmSync(dist, { recursive: true, force: true });
  }
  const out = path.join(outDir, `${v}.html`);
  fs.writeFileSync(`${out}.${process.pid}`, html);
  fs.renameSync(`${out}.${process.pid}`, out);
  return html;
}
