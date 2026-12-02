// 画面（src/）の 1 枚の HTML を作る。画面は雛形として先に組み立てておき、書き出すときはデータと題を差し込むだけにする（ADR-0012）。
// 雛形は 3 つ: view（ふつう）、view-mermaid（アクションの詳細に Mermaid の図があるとき）、edit（編集モード。データはサーバーから読む）。
// npm のパッケージでは templates/ に組み立て済みのものを使い、ソースの clone ではその場で Vite で組み立てる（node/export/template-build.ts）。

import fs from 'node:fs';
import path from 'node:path';
import type { Payload } from '../../schema/types';
import { langOf, type Lang } from '../../schema/i18n';
import { CACHE, FROM_SOURCE, REPO } from '../lib/paths';

export type Variant = 'view' | 'view-mermaid' | 'edit';

const MARK = '<!--chiken-data-->';
const built = new Map<Variant, Promise<string>>();

// ソースの clone で、画面のソースが変わったときに組み立て直す（serve --watch）
export function forgetTemplates() { built.clear(); }

async function template(v: Variant): Promise<string> {
  const packaged = path.join(REPO, 'templates', `${v}.html`);
  if (!FROM_SOURCE && fs.existsSync(packaged)) return fs.readFileSync(packaged, 'utf8');
  if (!built.has(v)) {
    built.set(v, (async () => {
      const { buildTemplate } = await import('./template-build');
      return buildTemplate(v, path.join(CACHE, 'templates'));
    })());
  }
  return built.get(v)!;
}

// lang は html の lang 属性。編集モードはデータを後から読むので、読む前の言葉（読み込み中の文）もここで決める
export async function buildApp(opts: { payload: Payload | null; edit?: boolean; title: string; lang?: Lang }): Promise<string> {
  const { payload, edit = false } = opts;
  const v: Variant = edit ? 'edit' : payload?.map.actions.some((a) => a.doc?.includes('```mermaid')) ? 'view-mermaid' : 'view';
  const html = await template(v);
  if (!html.includes(MARK)) throw new Error(`the screen template has no slot for the data (${v})`);
  const esc = (t: string) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  // データに </script> が入っても script が途中で切れないよう、< をエスケープする（JSON としては同じ値）
  const data = payload ? `<script id="chiken-data" type="application/json">${JSON.stringify(payload).replace(/</g, '\\u003c')}</script>` : '';
  const lang = langOf(opts.lang ?? payload?.lang);
  return html.replace(MARK, () => data).replace('<title>chiken</title>', () => `<title>${esc(opts.title)}</title>`).replace(/<html lang="[a-z]+">/, `<html lang="${lang}">`);
}
