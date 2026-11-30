// データフォルダの形式の版と、版の移し替え（chiken migrate）。ADR-0019
// chiken.yaml の format が、このデータフォルダの形式の版。書いていなければ 0（版を持つ前の形）とみなす。
// 移し替えは 1 版ずつの手順を順に流す。書き換えはトランザクション（tx.ts）の中で行い、dry-run なら書かずに見せる

import fs from 'node:fs';
import path from 'node:path';
import YAML from 'yaml';
import { CURRENT_FORMAT, formatOf } from './format';
import { LAYOUT, mdFiles } from './read';
import type { Tx } from './tx';


export interface MigrateOptions { offset?: string } // 時刻に付ける時差（+09:00）。省くと手元の時計の時差
interface Step { from: number; to: number; title: string; run: (tx: Tx, root: string, o: MigrateOptions) => string[] }
const keyOf = (p: YAML.Pair) => (YAML.isScalar(p.key) ? p.key.value : p.key);

// frontmatter だけを直し、本文はそのまま残す
function editFm(tx: Tx, file: string, fn: (fm: Record<string, unknown>) => boolean) {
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
      const doc = YAML.parseDocument(tx.read(cfgFile));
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
      const fi = items.findIndex((p) => keyOf(p) === 'format');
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
  {
    from: 1,
    to: 2,
    title: '日時を at にまとめ（インプットの day・time・date と、まとまりの days）、課題の session を found にする（ADR-0016）',
    run(tx, root, o) {
      const done: string[] = [];
      const rel = (f: string) => path.relative(root, f);
      const pad = (n: number) => String(n).padStart(2, '0');
      if (o.offset && !/^([+-]\d{2}:\d{2}|Z)$/.test(o.offset)) throw new Error(`--offset は +09:00 の形: ${o.offset}`);
      const offsets = new Set<string>();
      // 時差: --offset か、手元の時計のその日時の時差（夏時間でも合うように、日時ごとに求める）
      const offsetAt = (date: string, time: string) => {
        if (o.offset) return o.offset;
        const m = -new Date(`${date}T${time}:00`).getTimezoneOffset();
        return `${m >= 0 ? '+' : '-'}${pad(Math.floor(Math.abs(m) / 60))}:${pad(Math.abs(m) % 60)}`;
      };
      const cfgFile = path.join(root, LAYOUT.config);
      const doc = YAML.parseDocument(tx.read(cfgFile));
      doc.set('format', 2);
      tx.writeRaw(cfgFile, doc.toString({ lineWidth: 0, flowCollectionPadding: false }));
      done.push(`${LAYOUT.config}: format: 2 を書いた`);
      // まとまり: days（何日目 → 日付）は dates にまとめる。インプットの移し替えに使うので、先に読んでおく
      const days = new Map<string, Record<string, string>>();
      const index = mdFiles(path.join(root, LAYOUT.sources)).filter((f) => path.basename(f) === '_index.md');
      for (const f of index) {
        editFm(tx, f, (fm) => {
          const d = fm.days as Record<string, unknown> | undefined;
          const ds = (fm.dates as unknown[] | undefined)?.map(String);
          if (d) days.set(path.dirname(f), Object.fromEntries(Object.entries(d).map(([k, v]) => [k, String(v)])));
          else if (ds) days.set(path.dirname(f), Object.fromEntries(ds.map((x, i) => [String(i + 1), x])));
          if (!d) return false;
          fm.dates = [...new Set([...(ds ?? []), ...Object.values(d).map(String)])].sort();
          delete fm.days;
          done.push(`${rel(f)}: days を dates にまとめた`);
          return true;
        });
      }
      // インプット: day・time・date → at
      for (const f of mdFiles(path.join(root, LAYOUT.sources)).filter((x) => path.basename(x) !== '_index.md')) {
        editFm(tx, f, (fm) => {
          if (!fm.id || (fm.day === undefined && fm.time === undefined && fm.date === undefined)) return false;
          if (fm.at !== undefined) return false;
          const dir = [...days.keys()].find((d) => f.startsWith(d + path.sep));
          const date = fm.day !== undefined && dir ? days.get(dir)![String(fm.day)] : fm.date !== undefined ? String(fm.date) : undefined;
          const tm = fm.time !== undefined ? /^(\d{1,2}):(\d{2})$/.exec(String(fm.time)) : null;
          if (!date || (fm.time !== undefined && !tm)) {
            done.push(`${rel(f)}: 日時を移せなかった（day: ${fm.day ?? 'なし'}、time: ${fm.time ?? 'なし'}、date: ${fm.date ?? 'なし'}）。at を手で書く`);
            return false;
          }
          const hhmm = tm ? `${pad(Number(tm[1]))}:${tm[2]}` : undefined;
          const off = hhmm ? offsetAt(date, hhmm) : undefined;
          if (off) offsets.add(off);
          fm.at = hhmm ? `${date}T${hhmm}${off}` : date;
          delete fm.day;
          delete fm.time;
          delete fm.date;
          done.push(`${rel(f)}: at: ${fm.at}`);
          return true;
        });
      }
      // 課題: session（気づいたセッション）→ found（気づいたインプット）。セッションの ID はインプットの ID と同じ
      for (const f of mdFiles(path.join(root, LAYOUT.problems))) {
        editFm(tx, f, (fm) => {
          if (fm.session === undefined) return false;
          fm.found = fm.session;
          delete fm.session;
          done.push(`${rel(f)}: session を found にした`);
          return true;
        });
      }
      if (offsets.size) done.splice(1, 0, `時刻に付けた時差: ${[...offsets].join(', ')}（${o.offset ? '--offset' : '手元の時計。違うなら --offset +09:00 のように渡す'}）`);
      return done;
    },
  },
];

export function migrate(tx: Tx, root: string, o: MigrateOptions = {}): { from: number; to: number; changes: string[] } {
  const from = formatOf(YAML.parse(fs.readFileSync(path.join(root, LAYOUT.config), 'utf8')));
  if (from > CURRENT_FORMAT) throw new Error(`このデータフォルダの形式（${from}）は、この chiken（形式 ${CURRENT_FORMAT}）より新しい。chiken を上げる`);
  const changes: string[] = [];
  let v = from;
  for (const s of STEPS) if (s.from === v) { changes.push(`# ${s.from} → ${s.to}: ${s.title}`, ...s.run(tx, root, o)); v = s.to; }
  return { from, to: v, changes };
}
