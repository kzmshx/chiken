// Builds the single HTML file of the screen (src/). The screen is prebuilt as a template; building an export only fills in the data and title (ADR-0012).
// Three templates: view (normal), view-mermaid (when action details contain Mermaid diagrams), edit (edit mode; data is loaded from the server).
// The npm package uses the prebuilt ones in templates/; a source clone builds them on the spot with Vite (node/export/template-build.ts).

import fs from 'node:fs';
import path from 'node:path';
import type { Payload } from '../../schema/types';
import { langOf, type Lang } from '../../schema/i18n';
import { CACHE, FROM_SOURCE, REPO } from '../lib/paths';

export type Variant = 'view' | 'view-mermaid' | 'edit';

const MARK = '<!--chiken-data-->';
const built = new Map<Variant, Promise<string>>();

// In a source clone, rebuild when the screen source changes (serve --watch)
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

// lang is the html lang attribute. Edit mode loads data later, so the language before loading (the loading text) is decided here too
export async function buildApp(opts: { payload: Payload | null; edit?: boolean; title: string; lang?: Lang }): Promise<string> {
  const { payload, edit = false } = opts;
  const v: Variant = edit ? 'edit' : payload?.map.actions.some((a) => a.doc?.includes('```mermaid')) ? 'view-mermaid' : 'view';
  const html = await template(v);
  if (!html.includes(MARK)) throw new Error(`the screen template has no slot for the data (${v})`);
  const esc = (t: string) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  // Escape < so a </script> in the data cannot cut the script short (the same value as JSON)
  const data = payload ? `<script id="chiken-data" type="application/json">${JSON.stringify(payload).replace(/</g, '\\u003c')}</script>` : '';
  const lang = langOf(opts.lang ?? payload?.lang);
  return html.replace(MARK, () => data).replace('<title>chiken</title>', () => `<title>${esc(opts.title)}</title>`).replace(/<html lang="[a-z]+">/, `<html lang="${lang}">`);
}
