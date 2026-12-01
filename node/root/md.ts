// Markdown のノートの frontmatter と本文を読み書きする、ただ 1 つの場所。
// 読むのは read.ts（ディスク）と ops.ts（トランザクションの中）、書くのは ops.ts と migrate.ts。
// 前からあるノートは、frontmatter のコメントと書き方（並びの順、1 行の並び）を残したまま、変えた項目だけを書き直す。
// 新しいノートだけを、決まった書き方で一から書く。

import YAML from 'yaml';
import type { Tx } from './tx';

export type Fm = Record<string, unknown>;

// YAML を書くときの書き方。行を折り返さず、1 行の並びの括弧の内側に空白を入れない
const STYLE = { lineWidth: 0, flowCollectionPadding: false } as const;
export const yamlText = (doc: YAML.Document) => doc.toString(STYLE);

// 短い文字列や数だけの並びは 1 行に書く
const flowShort = (node: YAML.Node | YAML.Document) => YAML.visit(node, { Seq(_, n) { if (n.items.every((x) => YAML.isScalar(x) && String(x.value).length <= 32)) n.flow = true; } });

// frontmatter と本文に分ける。改行は LF にそろえる。frontmatter がなければ fm は null
export function splitMd(raw: string): { fm: string | null; body: string } {
  const text = raw.replace(/\r\n/g, '\n');
  const m = /^---\n([\s\S]*?)\n---\n?/.exec(text);
  return m ? { fm: m[1], body: text.slice(m[0].length) } : { fm: null, body: text };
}

export function parseMd(raw: string, file: string): { fm: Fm; body: string } {
  const { fm, body } = splitMd(raw);
  if (fm === null) return { fm: {}, body };
  try {
    return { fm: (YAML.parse(fm) ?? {}) as Fm, body };
  } catch (e) {
    throw new Error(`${file}: cannot read the frontmatter YAML (check for leftover git conflict markers)\n${(e as Error).message}`);
  }
}

// 空の値（undefined・null・空の並び）は書かない
const empty = (v: unknown) => v === undefined || v === null || (Array.isArray(v) && !v.length);

// 新しいノートの中身
export function newMd(fm: Fm, body: string): string {
  const doc = new YAML.Document(Object.fromEntries(Object.entries(fm).filter(([, v]) => !empty(v))));
  flowShort(doc);
  return `---\n${yamlText(doc)}---\n\n${body.replace(/^\n+/, '').replace(/\s*$/, '\n')}`;
}

export const keyOf = (p: YAML.Pair) => (YAML.isScalar(p.key) ? p.key.value : p.key);

// frontmatter を YAML の文書として直す（並びの途中に足すなど、値ではなく形に触るとき）。fn が false を返したら書かない
export function editFmDoc(tx: Tx, file: string, fn: (doc: YAML.Document) => boolean | void, opts: { body?: (b: string) => string; to?: string } = {}): boolean {
  const { fm, body } = splitMd(tx.read(file));
  if (fm === null) throw new Error(`${file} has no frontmatter`);
  const doc = YAML.parseDocument(fm);
  if (fn(doc) === false && !opts.body && !opts.to) return false;
  const text = `---\n${yamlText(doc)}---\n${opts.body ? opts.body(body) : body}`;
  const to = opts.to ?? file;
  if (to !== file) tx.remove(file);
  tx.writeRaw(to, text);
  return true;
}

// frontmatter の値を直す。fn は値を書き換え、変えなかったら false を返してよい。
// 変えた項目だけを書き直し、消した項目と空にした項目は外す。新しい項目は、消した項目のうち最も前にあったものの位置か、最後に置く。
// body で本文も直し、to でファイルを移せる（名前を変えるとき、インプットの ID を変えるとき）
export function editFm(tx: Tx, file: string, fn: (fm: Fm) => boolean | void, opts: { body?: (b: string) => string; to?: string } = {}): boolean {
  let changed = false;
  const wrote = editFmDoc(tx, file, (doc) => {
    const fm = (doc.toJS() ?? {}) as Fm;
    if (fn(fm) === false) return false;
    const orig = (doc.toJS() ?? {}) as Fm;
    const items = (doc.contents as YAML.YAMLMap).items;
    const gone = Object.keys(orig).filter((k) => !(k in fm) || empty(fm[k]));
    let slot = gone.length ? Math.min(...gone.map((k) => items.findIndex((p) => keyOf(p) === k))) : -1;
    for (const k of gone) { doc.delete(k); changed = true; }
    for (const [k, v] of Object.entries(fm)) {
      if (empty(v) || JSON.stringify(orig[k]) === JSON.stringify(v)) continue;
      const node = doc.createNode(v) as YAML.Node;
      flowShort(node);
      if (!(k in orig) && slot >= 0) items.splice(slot++, 0, doc.createPair(k, node));
      else doc.set(k, node);
      changed = true;
    }
    return changed;
  }, opts);
  return wrote;
}
