// データフォルダの点検（chiken check）。参照の切れ・値の誤り・前後の輪を止め、つながりのない課題などを知らせる。schema の検査（cue）も流す

import { vetMap } from '../lib/cue';
import { readRoot, type Root } from './read';

export interface Finding { level: 'error' | 'warn'; msg: string }
export interface CheckResult { ok: boolean; schema: string | null; findings: Finding[] }

export function check(v: Root): Finding[] {
  const f: Finding[] = [];
  const err = (msg: string) => f.push({ level: 'error', msg });
  const warn = (msg: string) => f.push({ level: 'warn', msg });
  const m = v.map;
  const dup = (xs: string[], what: string) => { const seen = new Set<string>(); for (const x of xs) { if (seen.has(x)) err(`${what} の重なり: ${x}`); seen.add(x); } };
  dup(m.problems.map((p) => p.id), '課題の ID');
  dup(m.actions.map((a) => a.id), 'アクションの ID');
  dup(m.insights.map((i) => i.id), '知見の番号');
  dup([...v.sourceOf.keys()], 'インプットの ID');
  for (const p of m.problems) if (!/^P\d{2,}$/.test(p.id)) err(`課題の ID の形: ${p.id}`);
  for (const a of m.actions) if (!/^A\d{3,}$/.test(a.id)) err(`アクションの ID の形: ${a.id}`);
  const P = new Set(m.problems.map((p) => p.id));
  const A = new Set(m.actions.map((a) => a.id));
  const I = new Set(m.insights.map((i) => i.id));
  const areas = new Set(m.problemAreas.map((a) => a.id));
  const ctx = new Set(m.contexts.map((c) => c.id));
  for (const a of m.problemAreas) if (a.context && !ctx.has(a.context)) err(`領域 ${a.id} のコンテキストがない: ${a.context}（areas.md の contexts）`);
  for (const p of m.problems) {
    if (!areas.has(p.area)) err(`${p.id} の領域がない: ${p.area}`);
    if (!['self', 'ai'].includes(p.origin)) err(`${p.id} の出どころ（origin）の値: ${p.origin}（self / ai）`);
  }
  for (const l of m.problemLinks) { if (!P.has(l.up)) err(`${l.down} の before（前にある課題）に、ない課題: ${l.up}`); if (!['pre', 'ease', 'same'].includes(l.kind)) err(`${l.down} の before の種類の値: ${l.kind}（pre / ease / same）`); }
  for (const a of m.actions) {
    if (!P.has(a.problem)) err(`${a.id} の主な課題がない: ${a.problem}`);
    for (const x of a.also ?? []) if (!P.has(x)) err(`${a.id} のあわせて進む課題がない: ${x}`);
    for (const b of a.basis ?? []) if (!I.has(b)) err(`${a.id} の根拠の知見がない: ${b}`);
    if (!['study', 'try', 'change'].includes(a.kind)) err(`${a.id} の種類（kind）の値: ${a.kind}（study / try / change）`);
    if (!a.basis?.length) warn(`${a.id} に根拠の知見がない（chiken set ${a.id} basis <知見>,…）`);
    if (!a.why) warn(`${a.id} に「効きそうな理由」がない（本文の ## 効きそうな理由 に書く）`);
  }
  for (const l of m.actionLinks) { if (!A.has(l.from)) err(`${l.to} の needs（前に要るアクション）に、ないアクション: ${l.from}`); if (!['pre', 'alt'].includes(l.kind)) err(`${l.to} の needs の種類の値: ${l.kind}（pre / alt）`); }
  for (const i of m.insights) {
    for (const p of i.problems) if (!P.has(p)) err(`${i.id} の手がかりになる課題がない: ${p}`);
    if (!['fact', 'impression'].includes(i.kind)) err(`${i.id} の種類（kind）の値: ${i.kind}（fact / impression）`);
    if (!['self', 'external', 'ai'].includes(i.author)) err(`${i.id} の書き手（author）の値: ${i.author}（self / external / ai）`);
  }
  // グループ（ADR-0011）。名前は英小文字・数字・ハイフン。今は使わない share は groups へ移す
  const G = /^[a-z0-9][a-z0-9-]*$/;
  const groupsOf: [string, string[] | undefined][] = [...m.problems.map((p) => [p.id, p.groups] as [string, string[] | undefined]), ...m.actions.map((a) => [a.id, a.groups] as [string, string[] | undefined]), ...m.insightSources.map((x) => [x.id, x.groups] as [string, string[] | undefined]), ...m.insights.map((i) => [i.id, i.groups] as [string, string[] | undefined])];
  for (const [id, gs] of groupsOf) for (const g of gs ?? []) if (!G.test(g)) err(`${id} のグループの名前: ${g}（英小文字・数字・ハイフン）`);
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
  let schema: string | null = null;
  try { vetMap(v.map); } catch (e) { schema = (e as Error).message; }
  return { ok: !schema && !findings.some((x) => x.level === 'error'), schema, findings };
}


