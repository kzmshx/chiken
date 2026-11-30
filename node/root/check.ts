// データフォルダの点検（chiken check）。参照の切れ・値の誤り・前後の輪を止め、つながりのない課題などを知らせる。値と形はデータの定義（schema/model.ts）で確かめる

import { headingsOf, readRoot, type Root } from './read';
import { schemaFindings } from './validate';
import { CURRENT_FORMAT, formatOf } from './format';

export interface Finding { level: 'error' | 'warn'; msg: string }
export interface CheckResult { ok: boolean; findings: Finding[] }

export function check(v: Root): Finding[] {
  const f: Finding[] = [];
  const err = (msg: string) => f.push({ level: 'error', msg });
  const warn = (msg: string) => f.push({ level: 'warn', msg });
  const m = v.map;
  const H = headingsOf(v.config);
  const dup = (xs: string[], what: string) => { const seen = new Set<string>(); for (const x of xs) { if (seen.has(x)) err(`${what} の重なり: ${x}`); seen.add(x); } };
  // 形式の版
  const fmt = formatOf(v.config);
  // 古い形式のまま読むと、日時やセッションを読み違える。移すまでは書き出さない
  if (fmt < CURRENT_FORMAT) err(`データフォルダの形式の版が古い（${fmt}、今は ${CURRENT_FORMAT}）。chiken migrate --dry-run で変わるものを見て、chiken migrate で移す`);
  // 読むときに見つけた誤り（知らない項目名、id のないノート、n のない知見など）
  for (const i of v.issues) (i.level === 'error' ? err : warn)(i.msg);
  // 値と形は、データの定義（schema/model.ts）で確かめる
  for (const msg of schemaFindings(m)) err(msg);
  dup(m.problems.map((p) => p.id), '課題の ID');
  dup(m.actions.map((a) => a.id), 'アクションの ID');
  dup(m.insights.map((i) => i.id), '知見の番号');
  dup([...v.sourceOf.keys()], 'インプットの ID');
  const P = new Set(m.problems.map((p) => p.id));
  const A = new Set(m.actions.map((a) => a.id));
  const I = new Set(m.insights.map((i) => i.id));
  const areas = new Set(m.problemAreas.map((a) => a.id));
  const ctx = new Set(m.contexts.map((c) => c.id));
  for (const a of m.problemAreas) if (a.context && !ctx.has(a.context)) err(`領域 ${a.id} のコンテキストがない: ${a.context}（areas.md の contexts）`);
  for (const p of m.problems) {
    if (!areas.has(p.area)) err(`${p.id} の領域がない: ${p.area}`);
  }
  for (const p of m.problems) if (p.found && !v.sourceOf.has(p.found)) err(`${p.id} の気づいたインプット（found）がない: ${p.found}`);
  for (const id of [...(m.priorityNote?.up ?? []), ...(m.priorityNote?.down ?? [])]) if (!P.has(id)) err(`priority.md に、ない課題: ${id}`);
  for (const l of m.problemLinks) { if (!P.has(l.up)) err(`${l.down} の before（前にある課題）に、ない課題: ${l.up}`); }
  for (const a of m.actions) {
    if (!P.has(a.problem)) err(`${a.id} の主な課題がない: ${a.problem}`);
    for (const x of a.also ?? []) if (!P.has(x)) err(`${a.id} のあわせて進む課題がない: ${x}`);
    for (const b of a.basis ?? []) if (!I.has(b)) err(`${a.id} の根拠の知見がない: ${b}`);
    if (!a.basis?.length) warn(`${a.id} に根拠の知見がない（chiken set ${a.id} basis <知見>,…）`);
    if (!a.why) warn(`${a.id} に「${H.reason}」がない（本文の ## ${H.reason} に書く）`);
  }
  for (const l of m.actionLinks) { if (!A.has(l.from)) err(`${l.to} の needs（前に要るアクション）に、ないアクション: ${l.from}`); }
  // 結果の記録（ADR-0015）。アクションを指すのはメモ（記録）だけ
  for (const s of m.insightSources) {
    if (!s.action) continue;
    if (!A.has(s.action)) err(`${s.id} の結果を記録したアクション（action）がない: ${s.action}`);
    if (m.vocab.medium.find((e) => e.id === (s.medium ?? 'article'))?.base !== 'note' || s.noteType !== 'record') warn(`${s.id} は action を持つが、メモの記録（medium: note、type: record）ではない`);
  }
  for (const i of m.insights) {
    for (const p of i.problems) if (!P.has(p)) err(`${i.id} の手がかりになる課題がない: ${p}`);
  }
  // グループ（ADR-0011）。名前は英小文字・数字・ハイフン。今は使わない share は groups へ移す
  const groupsOf: [string, string[] | undefined][] = [...m.problems.map((p) => [p.id, p.groups] as [string, string[] | undefined]), ...m.actions.map((a) => [a.id, a.groups] as [string, string[] | undefined]), ...m.insightSources.map((x) => [x.id, x.groups] as [string, string[] | undefined]), ...m.insights.map((i) => [i.id, i.groups] as [string, string[] | undefined])];
  for (const id of v.legacyShare) err(`${id} に share がある。今は groups で書く（share: self は groups: [private] にし、エクスポートで exclude: [private]）`);
  // エクスポートの設定。規則の名前とグループの綴りを確かめる（綴りを誤ると、外すつもりのものが出てしまう）
  const used = new Set(groupsOf.flatMap(([, gs]) => gs ?? []));
  for (const e of v.config.exports ?? []) {
    if (e.rules && !v.config.rules?.[e.rules]) err(`エクスポート ${e.name} の rules がない: ${e.rules}（chiken.yaml の rules）`);
    for (const g of [...(e.include ?? []), ...(e.exclude ?? [])]) if (!used.has(g)) warn(`エクスポート ${e.name} のグループ ${g} を持つものがない（綴りを確かめる）`);
    if ((e as { audience?: unknown }).audience !== undefined) err(`エクスポート ${e.name} に audience がある。今は exclude と rules で書く（ADR-0011）`);
  }
  if ((v.config as { org?: unknown }).org !== undefined) err('chiken.yaml に org がある。今は rules に名前を付けて書き、エクスポートの rules で指す（ADR-0011）');
  // 前後の輪
  const cyc = (edges: [string, string][], what: string) => {
    const g = new Map<string, string[]>();
    for (const [a, b] of edges) g.set(a, [...(g.get(a) ?? []), b]);
    const state = new Map<string, 1 | 2>();
    const dfs = (n: string, trail: string[]): void => {
      state.set(n, 1);
      for (const x of g.get(n) ?? []) {
        if (state.get(x) === 1) err(`${what}の輪: ${[...trail, n, x].join(' → ')}`);
        else if (!state.has(x)) dfs(x, [...trail, n]);
      }
      state.set(n, 2);
    };
    for (const n of g.keys()) if (!state.has(n)) dfs(n, []);
  };
  cyc(m.problemLinks.filter((l) => l.kind !== 'same').map((l) => [l.up, l.down]), '課題の前後');
  cyc(m.actionLinks.filter((l) => l.kind === 'pre').map((l) => [l.from, l.to]), 'アクションの前後');
  // 知らせ
  for (const p of m.problems) {
    const acts = m.actions.some((a) => a.problem === p.id || a.also?.includes(p.id));
    const links = m.problemLinks.some((l) => l.up === p.id || l.down === p.id);
    const ins = m.insights.some((i) => i.problems.includes(p.id));
    if (!acts && !links && !ins) warn(`${p.id} はつながりも知見もアクションもない`);
    else if (!acts) warn(`${p.id} にアクションがない`);
  }
  const loose = m.insights.filter((i) => !i.problems.length).length;
  if (loose) warn(`どの課題にも結ばれていない知見: ${loose} 件`);
  return f;
}

export function runCheck(root: string): CheckResult {
  const v = readRoot(root);
  const findings = check(v);
  return { ok: !findings.some((x) => x.level === 'error'), findings };
}


