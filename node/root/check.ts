// データフォルダの点検（chiken check）。参照の切れ・値の誤り・前後の輪を止め、つながりのない課題などを知らせる。値と形はデータの定義（schema/model.ts）で確かめる

import { headingsOf, readRoot, type Root } from './read';
import { schemaFindings } from './validate';
import { CURRENT_FORMAT, formatOf } from './format';
import { hasAgentsLead } from './init';

// code は英語の安定した名前（JSON の約束。ADR-0017）。msg は人が読む文で、変わりうる
export interface Finding { level: 'error' | 'warn'; code: string; msg: string; id?: string }
export interface CheckResult { ok: boolean; findings: Finding[] }

export function check(v: Root): Finding[] {
  const f: Finding[] = [];
  const err = (code: string, msg: string, id?: string) => f.push({ level: 'error', code, msg, ...(id ? { id } : {}) });
  const warn = (code: string, msg: string, id?: string) => f.push({ level: 'warn', code, msg, ...(id ? { id } : {}) });
  const m = v.map;
  const H = headingsOf(v.config);
  const dup = (xs: string[], what: string) => { const seen = new Set<string>(); for (const x of xs) { if (seen.has(x)) err('duplicate_id', `${what} の重なり: ${x}`, x); seen.add(x); } };
  // 形式の版
  const fmt = formatOf(v.config);
  // 古い形式のまま読むと、日時やセッションを読み違える。移すまでは書き出さない
  if (fmt < CURRENT_FORMAT) err('format_outdated', `データフォルダの形式の版が古い（${fmt}、今は ${CURRENT_FORMAT}）。chiken migrate --dry-run で変わるものを見て、chiken migrate で移す`);
  // AI の道具が手順（chiken agents）へ辿れるか。0.3.0 より前に作ったデータフォルダにはない
  if (!hasAgentsLead(v.root)) warn('no_agents_md', 'AGENTS.md に chiken への導線がない（AI の道具が手順へ辿れない）。chiken init を流すと、ないものを置き、あるものには末尾に足す');
  // 読むときに見つけた誤り（知らない項目名、id のないノート、n のない知見など）
  for (const i of v.issues) (i.level === 'error' ? err : warn)(i.code, i.msg);
  // 値と形は、データの定義（schema/model.ts）で確かめる
  for (const msg of schemaFindings(m)) err('invalid_value', msg);
  dup(m.problems.map((p) => p.id), '課題の ID');
  dup(m.actions.map((a) => a.id), 'アクションの ID');
  dup(m.insights.map((i) => i.id), '知見の番号');
  dup([...v.sourceOf.keys()], 'インプットの ID');
  const P = new Set(m.problems.map((p) => p.id));
  const A = new Set(m.actions.map((a) => a.id));
  const I = new Set(m.insights.map((i) => i.id));
  const areas = new Set(m.problemAreas.map((a) => a.id));
  const ctx = new Set(m.contexts.map((c) => c.id));
  for (const a of m.problemAreas) if (a.context && !ctx.has(a.context)) err('missing_ref', `領域 ${a.id} のコンテキストがない: ${a.context}（areas.md の contexts）`, a.id);
  for (const p of m.problems) {
    if (!areas.has(p.area)) err('missing_ref', `${p.id} の領域がない: ${p.area}`, p.id);
  }
  for (const p of m.problems) if (p.found && !v.sourceOf.has(p.found)) err('missing_ref', `${p.id} の気づいたインプット（found）がない: ${p.found}`, p.id);
  for (const id of [...(m.priorityNote?.up ?? []), ...(m.priorityNote?.down ?? [])]) if (!P.has(id)) err('missing_ref', `priority.md に、ない課題: ${id}`);
  for (const l of m.problemLinks) { if (!P.has(l.up)) err('missing_ref', `${l.down} の before（前にある課題）に、ない課題: ${l.up}`, l.down); }
  for (const a of m.actions) {
    if (!P.has(a.problem)) err('missing_ref', `${a.id} の主な課題がない: ${a.problem}`, a.id);
    for (const x of a.also ?? []) if (!P.has(x)) err('missing_ref', `${a.id} のあわせて進む課題がない: ${x}`, a.id);
    for (const b of a.basis ?? []) if (!I.has(b)) err('missing_ref', `${a.id} の根拠の知見がない: ${b}`, a.id);
    if (!a.basis?.length) warn('no_basis', `${a.id} に根拠の知見がない（chiken action set ${a.id} basis <知見>,…）`, a.id);
    if (!a.why) warn('no_reason', `${a.id} に「${H.reason}」がない（本文の ## ${H.reason} に書く）`, a.id);
  }
  for (const l of m.actionLinks) { if (!A.has(l.from)) err('missing_ref', `${l.to} の needs（前に要るアクション）に、ないアクション: ${l.from}`, l.to); }
  // 結果の記録（ADR-0015）。アクションを指すのはメモ（記録）だけ
  for (const s of m.insightSources) {
    if (!s.action) continue;
    if (!A.has(s.action)) err('missing_ref', `${s.id} の結果を記録したアクション（action）がない: ${s.action}`, s.id);
    if (m.vocab.medium.find((e) => e.id === (s.medium ?? 'article'))?.base !== 'note' || s.noteType !== 'record') warn('record_not_note', `${s.id} は action を持つが、メモの記録（medium: note、type: record）ではない`, s.id);
  }
  // インプットどうしのつながり（ADR-0018）。参照の切れ、自分へのつながり、同じつながりの重なりを止める
  const seenLink = new Set<string>();
  for (const l of m.sourceLinks) {
    if (!v.sourceOf.has(l.to)) err('missing_ref', `${l.from} の refs に、ないインプット: ${l.to}`, l.from);
    if (l.from === l.to) err('self_link', `${l.from} の refs が自分を指している`, l.from);
    const k = l.kind === 'same' ? [l.from, l.to].sort().join('|') : `${l.from}>${l.to}`;
    if (seenLink.has(`${l.kind}:${k}`)) err('duplicate_link', `インプットのつながりの重なり: ${l.from} → ${l.to}（${l.kind}）`, l.from);
    seenLink.add(`${l.kind}:${k}`);
  }
  // 所感（notes）は、所感の知見（kind: impression、author: self）にまとめる（ADR-0020）。読みはするが、移すよう知らせる
  for (const x of m.sessions) if (x.notes?.length) warn('legacy_notes', `${x.id} に所感（notes）がある。所感の知見（chiken insight add ${x.id} --kind impression --author self …）に移す（ADR-0020）`, x.id);
  for (const i of m.insights) {
    for (const p of i.problems) if (!P.has(p)) err('missing_ref', `${i.id} の手がかりになる課題がない: ${p}`, i.id);
  }
  // グループ（ADR-0011）。名前は英小文字・数字・ハイフン。今は使わない share は groups へ移す
  const groupsOf: [string, string[] | undefined][] = [...m.problems.map((p) => [p.id, p.groups] as [string, string[] | undefined]), ...m.actions.map((a) => [a.id, a.groups] as [string, string[] | undefined]), ...m.insightSources.map((x) => [x.id, x.groups] as [string, string[] | undefined]), ...m.insights.map((i) => [i.id, i.groups] as [string, string[] | undefined])];
  for (const id of v.legacyShare) err('legacy_share', `${id} に share がある。今は groups で書く（share: self は groups: [private] にし、エクスポートで exclude: [private]）`, id);
  // エクスポートの設定。規則の名前とグループの綴りを確かめる（綴りを誤ると、外すつもりのものが出てしまう）
  const used = new Set(groupsOf.flatMap(([, gs]) => gs ?? []));
  for (const e of v.config.exports ?? []) {
    // グループで外す書き出しでは、本文に外した知見の中身が残りうる。出すかどうかを書いてもらう
    if ((e.include?.length || e.exclude?.length) && e.body === undefined) warn('export_body', `エクスポート ${e.name} はグループで絞っているが、本文を出すかを書いていない（本文には外した知見の中身が残りうる。出さないなら body: false、出すなら body: true）`);
    if (e.rules && !v.config.rules?.[e.rules]) err('missing_rules', `エクスポート ${e.name} の rules がない: ${e.rules}（chiken.yaml の rules）`);
    for (const g of [...(e.include ?? []), ...(e.exclude ?? [])]) if (!used.has(g)) warn('unused_group', `エクスポート ${e.name} のグループ ${g} を持つものがない（綴りを確かめる）`);
    if ((e as { audience?: unknown }).audience !== undefined) err('legacy_audience', `エクスポート ${e.name} に audience がある。今は exclude と rules で書く（ADR-0011）`);
  }
  if ((v.config as { org?: unknown }).org !== undefined) err('legacy_org', 'chiken.yaml に org がある。今は rules に名前を付けて書き、エクスポートの rules で指す（ADR-0011）');
  // 前後の輪
  const cyc = (edges: [string, string][], what: string) => {
    const g = new Map<string, string[]>();
    for (const [a, b] of edges) g.set(a, [...(g.get(a) ?? []), b]);
    const state = new Map<string, 1 | 2>();
    const dfs = (n: string, trail: string[]): void => {
      state.set(n, 1);
      for (const x of g.get(n) ?? []) {
        if (state.get(x) === 1) err('cycle', `${what}の輪: ${[...trail, n, x].join(' → ')}`);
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
    if (!acts && !links && !ins) warn('isolated_problem', `${p.id} はつながりも知見もアクションもない`, p.id);
    else if (!acts) warn('no_action', `${p.id} にアクションがない`, p.id);
  }
  const loose = m.insights.filter((i) => !i.problems.length).length;
  if (loose) warn('loose_insights', `どの課題にも結ばれていない知見: ${loose} 件`);
  return f;
}

export function runCheck(root: string): CheckResult {
  const v = readRoot(root);
  const findings = check(v);
  return { ok: !findings.some((x) => x.level === 'error'), findings };
}


