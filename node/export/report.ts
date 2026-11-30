// 地図の中身を、AI にも人にも読める Markdown のファイル群に書き出す。
//
//   report.md          1 本にまとめたレポート（まとめ・セッションと知見・課題・アクション）
//   sessions/<id>.md   セッションごと（知見と、それぞれが手がかりになる課題）
//   problems/<id>.md   課題ごと（今の状態・つながり・アクション・手がかりになる知見）
//   actions/<id>.md    アクションごと（確かめること・終わりの条件・根拠の知見）
//   data/map.json      同じ中身の構造化データ。形は data/schema.json（JSON Schema）
//
// 範囲と規則を当てた中身（scope.ts の redact を通したもの）を渡す。

import fs from 'node:fs';
import { z } from 'zod';
import { MapData as MapSchema } from '../../schema/model';
import path from 'node:path';
import type { Action, Insight, MapData, Summary } from '../../src/types';

const KIND = { study: '調べる', try: '試す', change: '変える' } as const;
const LINK = { pre: '前提になる', ease: '進めると楽になる', same: '似た構造' } as const;
const ALINK = { pre: '前に要る', alt: 'どちらか' } as const;
const ORIGIN = { self: '自分が感じている', ai: 'AI の提案' } as const;
const AUTHOR = { self: '参加者', external: '登壇・資料・記事', ai: 'AI の提案' } as const;

export function writeReport(out: string, d: MapData, summaries: Summary[]) {
  fs.rmSync(out, { recursive: true, force: true });
  for (const sub of ['sessions', 'problems', 'actions', 'data']) fs.mkdirSync(path.join(out, sub), { recursive: true });
  const P = new Map(d.problems.map((p) => [p.id, p]));
  const A = new Map(d.actions.map((a) => [a.id, a]));
  const S = new Map(d.sessions.map((s) => [s.id, s]));
  const src = new Map(d.insightSources.map((s) => [s.id, s]));
  const I = new Map(d.insights.map((i) => [i.id, i]));
  const area = new Map(d.problemAreas.map((a) => [a.id, a]));
  const pref = (id: string) => `${id} ${P.get(id)?.name ?? ''}`;
  const srcName = (i: Insight) => { const s = src.get(i.source); return s ? (s.session ? S.get(s.session)?.name ?? s.label : s.label) : ''; };
  const insightLine = (i: Insight, withProblems: boolean) => {
    const meta = [srcName(i), i.who && i.who !== srcName(i) ? i.who : null, i.kind === 'impression' ? '所感' : null, AUTHOR[i.author]].filter(Boolean).join('・');
    const probs = withProblems && i.problems.length ? `（手がかりになる課題: ${i.problems.join('、')}）` : '';
    return `- ${i.text}　[${meta}]${probs}`;
  };

  const sessionMd = (sid: string, h = '#') => {
    const s = S.get(sid)!;
    const ins = d.insights.filter((i) => src.get(i.source)?.session === sid);
    return [
      `${h} ${s.title ?? s.name}`, '',
      `- 会社・登壇者: ${[s.name, s.who].filter(Boolean).join('　')}`,
      `- ${s.day} 日目 ${s.time}（${s.attended ? '聴いた' : '資料だけ読んだ'}）`, '',
      ...(s.sum ? [s.sum, ''] : []),
      ...(s.slides?.length ? [`${h}# 資料`, '', ...s.slides.map((x) => `- [${x.label}](${x.url})（${x.host}）`), ''] : []),
      ...(s.points?.length ? [`${h}# 資料の要点`, '', ...s.points.map((t) => `- ${t}`), ''] : []),
      ...(s.take ? [`${h}# 持ち帰ったこと`, '', s.take, ''] : []),
      ...(s.notes?.length ? [`${h}# 所感`, '', ...s.notes.map((t) => `- ${t}`), ''] : []),
      ...(ins.length ? [`${h}# 知見`, '', ...ins.map((i) => insightLine(i, true)), ''] : []),
    ].join('\n');
  };

  const problemMd = (pid: string, h = '#') => {
    const p = P.get(pid)!;
    const ups = d.problemLinks.filter((e) => e.down === pid);
    const downs = d.problemLinks.filter((e) => e.up === pid);
    const acts = d.actions.filter((a) => a.problem === pid || a.also?.includes(pid));
    const ins = d.insights.filter((i) => i.problems.includes(pid));
    return [
      `${h} ${p.id} ${p.name}`, '',
      `- 領域: ${area.get(p.area)?.name ?? p.area}`,
      `- 出どころ: ${ORIGIN[p.origin]}`, '',
      ...(p.why ? [p.why, ''] : []),
      `${h}# 今の状態`, '', ...p.now.map((t) => `- ${t}`), '',
      ...(p.concern?.length ? [`${h}# 気にしていること`, '', ...p.concern.map((t) => `- ${t}`), ''] : []),
      ...(p.own?.length ? [`${h}# 見立て`, '', ...p.own.map((t) => `- ${t}`), ''] : []),
      ...(ups.length ? [`${h}# 前にある課題`, '', ...ups.map((e) => `- ${pref(e.up)}（${LINK[e.kind]}）: ${e.reason}`), ''] : []),
      ...(downs.length ? [`${h}# 後にある課題`, '', ...downs.map((e) => `- ${pref(e.down)}（${LINK[e.kind]}）: ${e.reason}`), ''] : []),
      ...(acts.length ? [`${h}# アクション`, '', ...acts.map((a) => `- ${a.id} ${a.name}（${KIND[a.kind]}${a.problem !== pid ? '、主な課題は ' + a.problem : ''}）`), ''] : []),
      ...(ins.length ? [`${h}# 手がかりになる知見`, '', ...ins.map((i) => insightLine(i, false)), ''] : []),
    ].join('\n');
  };

  const actionMd = (a: Action, h = '#') => {
    const links = d.actionLinks.filter((l) => l.from === a.id || l.to === a.id);
    const basis = (a.basis ?? []).map((id) => I.get(id)).filter((x): x is Insight => !!x);
    const body = a.doc ?? [
      a.check && `${h}# 確かめること\n\n${a.check}\n`,
      a.done && `${h}# 終わりの条件\n\n${a.done}\n`,
      a.why && `${h}# 効きそうな理由\n\n${a.why}\n`,
    ].filter(Boolean).join('\n');
    return [
      `${h} ${a.id} ${a.name}`, '',
      `- 種類: ${KIND[a.kind]}`,
      `- 出どころ: ${ORIGIN[a.origin]}`,
      `- 主な課題: ${pref(a.problem)}`,
      ...(a.also?.length ? [`- あわせて進む課題: ${a.also.map(pref).join('、')}`] : []), '',
      a.doc ? body.replace(/^## /gm, `${h}# `) : body, '',
      ...(links.length ? [`${h}# ほかのアクションとのつながり`, '', ...links.map((l) => `- ${ALINK[l.kind]}: ${l.from === a.id ? l.to : l.from} ${A.get(l.from === a.id ? l.to : l.from)?.name ?? ''} — ${l.reason}`), ''] : []),
      ...(basis.length ? [`${h}# 根拠の知見`, '', ...basis.map((i) => insightLine(i, false)), ''] : []),
    ].join('\n');
  };

  for (const s of d.sessions) fs.writeFileSync(path.join(out, 'sessions', `${s.id.replace(/\//g, '-')}.md`), sessionMd(s.id));
  for (const p of d.problems) fs.writeFileSync(path.join(out, 'problems', `${p.id}.md`), problemMd(p.id));
  for (const a of d.actions) fs.writeFileSync(path.join(out, 'actions', `${a.id}.md`), actionMd(a));
  fs.writeFileSync(path.join(out, 'data', 'map.json'), JSON.stringify(d, null, 1));
  fs.writeFileSync(path.join(out, 'data', 'schema.json'), JSON.stringify(z.toJSONSchema(MapSchema, { unrepresentable: 'any' }), null, 1));

  const summaryMd = summaries.flatMap((summary) => [`## ${summary.title}`, '', summary.lead, '', ...summary.themes.flatMap((t) => [`### ${t.name}`, '', t.sum, '', ...t.items.map((c) => `- **${c.name}** : ${c.sum}`), ''])]);
  const report = [
    `# ${d.title}`, '',
    d.lead, '',
    '## このレポートの読み方', '',
    '- 受け取ったインプット（イベントの登壇、記事など）の知見を、課題に結び付けたもの',
    '- 「AI の提案」と書いた課題・アクション・つながりは、記録を突き合わせて AI が挙げたもので、まだ検討していない',
    '- 同じ中身を、セッション・課題・アクションごとのファイル（sessions/・problems/・actions/）と、構造化データ（data/map.json、形は data/schema.json）でも置いている', '',
    ...summaryMd,
    '## 課題', '',
    ...d.problemAreas.flatMap((ar) => [`### ${ar.name}`, '', ar.sum, '', ...d.problems.filter((p) => p.area === ar.id).map((p) => problemMd(p.id, '####')), '']),
    ...(d.priorityNote ? ['## どこから手を付けるか（AI の提案）', '', ...d.priorityNote.text.map((t) => `- ${t}`), ''] : []),
    '## アクション', '',
    ...d.actions.map((a) => actionMd(a, '###')),
    '## セッションと知見', '',
    ...d.sessions.filter((s) => s.attended).map((s) => sessionMd(s.id, '###')),
    ...d.sessions.filter((s) => !s.attended).map((s) => sessionMd(s.id, '###')),
  ].join('\n');
  fs.writeFileSync(path.join(out, 'report.md'), report);
  fs.writeFileSync(path.join(out, 'README.md'), [
    `# ${d.title}`, '',
    '- `index.html` : 人が読むための地図（ブラウザで開く）',
    '- `report.md` : 全部を 1 本にまとめたレポート。AI に読ませるならまずこれ',
    '- `sessions/` `problems/` `actions/` : セッション・課題・アクションごとの Markdown',
    '- `data/map.json` : 同じ中身の構造化データ（形は `data/schema.json` の JSON Schema）', '',
    'AI に渡すときの例: 「report.md を読んで、P03 に関係する知見と、試せるアクションを説明して」', '',
  ].join('\n'));
}
