// データフォルダの形式の版と、版の移し替え（chiken migrate）。ADR-0019
// chiken.yaml の format が、このデータフォルダの形式の版。書いていなければ 0（版を持つ前の形）とみなす。
// 移し替えは 1 版ずつの手順を順に流す。書き換えはトランザクション（tx.ts）の中で行い、dry-run なら書かずに見せる

import fs from 'node:fs';
import path from 'node:path';
import YAML from 'yaml';
import { CURRENT_FORMAT, formatOf } from './format';
import { LAYOUT, mdFiles } from './read';
import type { Tx } from './tx';


interface Step { from: number; to: number; title: string; run: (tx: Tx, root: string) => string[] }

// frontmatter だけを直し、本文はそのまま残す
function editFm(tx: Tx, file: string, fn: (fm: Record<string, unknown>) => boolean) {
  const text = fs.readFileSync(file, 'utf8');
  const m = /^---\n([\s\S]*?)\n---\n?/.exec(text.replace(/\r\n/g, '\n'));
  if (!m) return false;
  const doc = YAML.parseDocument(m[1]);
  const fm = (doc.toJS() ?? {}) as Record<string, unknown>;
  if (!fn(fm)) return false;
  const orig = (doc.toJS() ?? {}) as Record<string, unknown>;
  for (const k of Object.keys(orig)) if (!(k in fm)) doc.delete(k);
  for (const [k, v] of Object.entries(fm)) {
    if (JSON.stringify(orig[k]) === JSON.stringify(v)) continue;
    const node = doc.createNode(v);
    // 短い文字列の並びは 1 行に書く（CLI の書き方とそろえる）
    YAML.visit(node, { Seq(_, n) { if (n.items.every((x) => YAML.isScalar(x) && String(x.value).length <= 32)) n.flow = true; } });
    doc.set(k, node);
  }
  tx.writeRaw(file, `---\n${doc.toString({ lineWidth: 0, flowCollectionPadding: false })}---\n${text.replace(/\r\n/g, '\n').slice(m[0].length)}`);
  return true;
}

const STEPS: Step[] = [
  {
    from: 0,
    to: 1,
    title: '版を書き、share: self を groups: [private] に、chiken.yaml の org と audience を rules と exclude に移す',
    run(tx, root) {
      const done: string[] = [];
      const rel = (f: string) => path.relative(root, f);
      // chiken.yaml（コメントを残すため、YAML の文書として直す）
      const cfgFile = path.join(root, LAYOUT.config);
      const doc = YAML.parseDocument(fs.readFileSync(cfgFile, 'utf8'));
      const org = doc.get('org') as YAML.YAMLMap | undefined;
      if (org) {
        const rules = org.toJSON() as Record<string, unknown>;
        delete rules.title;
        delete rules.subtitle;
        doc.setIn(['rules', 'team'], { ...rules, drop: ['自分', ...((rules.drop as string[]) ?? [])] });
        doc.delete('org');
        done.push(`${LAYOUT.config}: org を rules.team に移した（以前の組織向けと同じく「自分」を含む文を外す drop を足した）`);
      }
      const exps = doc.get('exports') as YAML.YAMLSeq | undefined;
      for (const e of exps?.items ?? []) {
        const em = e as YAML.YAMLMap;
        const aud = em.get('audience');
        if (aud === undefined) continue;
        em.delete('audience');
        if (aud === 'org') { em.set('exclude', ['private']); em.set('rules', 'team'); }
        done.push(`${LAYOUT.config}: エクスポート ${em.get('name')} の audience: ${aud} を外した${aud === 'org' ? '（exclude: [private] と rules: team にした）' : ''}`);
      }
      doc.set('format', 1);
      const items = (doc.contents as YAML.YAMLMap).items;
      const fi = items.findIndex((p) => (YAML.isScalar(p.key) ? p.key.value : p.key) === 'format');
      if (fi > 0) items.unshift(items.splice(fi, 1)[0]);
      tx.writeRaw(cfgFile, doc.toString({ lineWidth: 0, flowCollectionPadding: false }));
      done.push(`${LAYOUT.config}: format: 1 を書いた`);
      // share: self → groups: [private]
      const toGroups = (o: Record<string, unknown>) => {
        if (o.share === undefined) return false;
        if (o.share === 'self') o.groups = [...new Set([...((o.groups as string[]) ?? []), 'private'])];
        delete o.share;
        return true;
      };
      for (const f of [...mdFiles(path.join(root, LAYOUT.problems)), ...mdFiles(path.join(root, LAYOUT.actions)), ...mdFiles(path.join(root, LAYOUT.sources))]) {
        const changed = editFm(tx, f, (fm) => {
          let c = toGroups(fm);
          for (const i of (fm.insights as Record<string, unknown>[] | undefined) ?? []) c = toGroups(i) || c;
          return c;
        });
        if (changed) done.push(`${rel(f)}: share を groups に移した`);
      }
      return done;
    },
  },
];

export function migrate(tx: Tx, root: string): { from: number; to: number; changes: string[] } {
  const from = formatOf(YAML.parse(fs.readFileSync(path.join(root, LAYOUT.config), 'utf8')));
  if (from > CURRENT_FORMAT) throw new Error(`このデータフォルダの形式（${from}）は、この chiken（形式 ${CURRENT_FORMAT}）より新しい。chiken を上げる`);
  const changes: string[] = [];
  let v = from;
  for (const s of STEPS) if (s.from === v) { changes.push(`# ${s.from} → ${s.to}: ${s.title}`, ...s.run(tx, root)); v = s.to; }
  return { from, to: v, changes };
}
