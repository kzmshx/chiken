// 画面（src/）を 1 枚の HTML にビルドする。書き出しはデータを埋め込み、編集モードはデータを持たずにサーバーから読む。

import fs from 'node:fs';
import path from 'node:path';
import tailwind from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { build, type Plugin } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';
import type { Payload } from '../../src/types';

import { CACHE, REPO as ROOT } from '../lib/paths';

// 画面の import 'virtual:chiken-data' に、データ（編集モードでは null）を渡す
function dataPlugin(payload: Payload | null): Plugin {
  const id = 'virtual:chiken-data';
  return {
    name: 'chiken-data',
    resolveId: (s) => (s === id ? `\0${id}` : null),
    // データに </script> が入っても 1 枚の HTML の script が途中で切れないよう、< をエスケープする
    load: (s) => (s === `\0${id}` ? `export default ${JSON.stringify(payload).replace(/</g, '\\u003c')};` : null),
  };
}

// アイコン（src/favicon.svg）を data URI にして head に入れる。1 枚の HTML で配るので、別のファイルにしない
function faviconPlugin(): Plugin {
  return {
    name: 'chiken-favicon',
    transformIndexHtml: () => [{ tag: 'link', attrs: { rel: 'icon', type: 'image/svg+xml', href: `data:image/svg+xml;base64,${fs.readFileSync(path.join(ROOT, 'src', 'favicon.svg')).toString('base64')}` }, injectTo: 'head' }],
  };
}

export async function buildApp(opts: { payload: Payload | null; edit?: boolean; title: string; key: string }): Promise<string> {
  const { payload, edit = false } = opts;
  const distDir = path.join(CACHE, `dist-${opts.key}`);
  await build({
    root: ROOT,
    logLevel: 'warn',
    plugins: [react(), tailwind(), viteSingleFile(), dataPlugin(payload), faviconPlugin()],
    define: {
      __ORG__: JSON.stringify(payload?.audience === 'org'),
      __MERMAID__: JSON.stringify(edit || !!payload?.map.actions.some((a) => a.doc?.includes('```mermaid'))),
      __EDIT__: JSON.stringify(edit),
    },
    build: { outDir: distDir, emptyOutDir: true, assetsInlineLimit: 100_000_000, chunkSizeWarningLimit: 100_000 },
  });
  const html = fs.readFileSync(path.join(distDir, 'index.html'), 'utf8');
  const esc = (t: string) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  return html.replace('<title>chiken</title>', `<title>${esc(opts.title)}</title>`);
}
