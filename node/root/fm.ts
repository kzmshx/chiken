// frontmatter を、コメントと書き方（1 行の並び・順）を残したまま直す。本文はそのまま残す。
// 移し替え（migrate.ts）と、手で書いた設定やまとめに触る書き換え（ops.ts の areas.md・まとまりのまとめ）が使う

import YAML from 'yaml';
import type { Tx } from './tx';

export const keyOf = (p: YAML.Pair) => (YAML.isScalar(p.key) ? p.key.value : p.key);

// frontmatter だけを直し、本文はそのまま残す
export function editFm(tx: Tx, file: string, fn: (fm: Record<string, unknown>) => boolean) {
  const text = tx.read(file);
  const m = /^---\n([\s\S]*?)\n---\n?/.exec(text.replace(/\r\n/g, '\n'));
  if (!m) return false;
  const doc = YAML.parseDocument(m[1]);
  const fm = (doc.toJS() ?? {}) as Record<string, unknown>;
  if (!fn(fm)) return false;
  const orig = (doc.toJS() ?? {}) as Record<string, unknown>;
  // 新しい項目は、消した項目のうち最も前にあったものの位置に置く（date・day・time → at、session → found）
  const items = (doc.contents as YAML.YAMLMap).items;
  const gone = Object.keys(orig).filter((k) => !(k in fm));
  let slot = gone.length ? Math.min(...gone.map((k) => items.findIndex((p) => keyOf(p) === k))) : -1;
  for (const k of gone) doc.delete(k);
  for (const [k, v] of Object.entries(fm)) {
    if (JSON.stringify(orig[k]) === JSON.stringify(v)) continue;
    const node = doc.createNode(v);
    // 短い文字列の並びは 1 行に書く（CLI の書き方とそろえる）
    YAML.visit(node, { Seq(_, n) { if (n.items.every((x) => YAML.isScalar(x) && String(x.value).length <= 32)) n.flow = true; } });
    if (!(k in orig) && slot >= 0) items.splice(slot++, 0, doc.createPair(k, node));
    else doc.set(k, node);
  }
  tx.writeRaw(file, `---\n${doc.toString({ lineWidth: 0, flowCollectionPadding: false })}---\n${text.replace(/\r\n/g, '\n').slice(m[0].length)}`);
  return true;
}

