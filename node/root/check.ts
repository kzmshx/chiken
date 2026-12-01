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
  const dup = (xs: string[], what: string) => { const seen = new Set<string>(); for (const x of xs) { if (seen.has(x)) err('duplicate_id', `duplicate ${what}: ${x}`, x); seen.add(x); } };
  // 形式の版
  const fmt = formatOf(v.config);
  // 古い形式のまま読むと、日時やセッションを読み違える。移すまでは書き出さない
  if (fmt < CURRENT_FORMAT) err('format_outdated', `the data folder format is outdated (${fmt}, current is ${CURRENT_FORMAT}); see what changes with chiken migrate --dry-run, then run chiken migrate`);
  // AI の道具が手順（chiken agents）へ辿れるか。0.3.0 より前に作ったデータフォルダにはない
  if (!hasAgentsLead(v.root)) warn('no_agents_md', 'AGENTS.md does not point to chiken, so AI tools cannot find the guides (chiken init creates the file, or appends the line to an existing one)');
  // 読むときに見つけた誤り（知らない項目名、id のないノート、n のない知見など）
  for (const i of v.issues) (i.level === 'error' ? err : warn)(i.code, i.msg);
  // 値と形は、データの定義（schema/model.ts）で確かめる
  for (const msg of schemaFindings(m)) err('invalid_value', msg);
  dup(m.problems.map((p) => p.id), 'problem ID');
  dup(m.actions.map((a) => a.id), 'action ID');
  dup(m.insights.map((i) => i.id), 'insight number');
  dup([...v.sourceOf.keys()], 'source ID');
  const P = new Set(m.problems.map((p) => p.id));
  const A = new Set(m.actions.map((a) => a.id));
  const I = new Set(m.insights.map((i) => i.id));
  const areas = new Set(m.problemAreas.map((a) => a.id));
  const ctx = new Set(m.contexts.map((c) => c.id));
  for (const a of m.problemAreas) if (a.context && !ctx.has(a.context)) err('missing_ref', `area ${a.id}: no such context: ${a.context} (contexts in areas.md)`, a.id);
  for (const p of m.problems) {
    if (!areas.has(p.area)) err('missing_ref', `${p.id}: no such area: ${p.area}`, p.id);
  }
  for (const p of m.problems) if (p.found && !v.sourceOf.has(p.found)) err('missing_ref', `${p.id}: found points to a missing source: ${p.found}`, p.id);
  for (const id of [...(m.priorityNote?.up ?? []), ...(m.priorityNote?.down ?? [])]) if (!P.has(id)) err('missing_ref', `priority.md lists a missing problem: ${id}`);
  for (const l of m.problemLinks) { if (!P.has(l.up)) err('missing_ref', `${l.down}: before lists a missing problem: ${l.up}`, l.down); }
  for (const a of m.actions) {
    if (!P.has(a.problem)) err('missing_ref', `${a.id}: problem points to a missing problem: ${a.problem}`, a.id);
    for (const x of a.also ?? []) if (!P.has(x)) err('missing_ref', `${a.id}: also lists a missing problem: ${x}`, a.id);
    for (const b of a.basis ?? []) if (!I.has(b)) err('missing_ref', `${a.id}: basis lists a missing insight: ${b}`, a.id);
    if (!a.basis?.length) warn('no_basis', `${a.id} has no basis insights (chiken action set ${a.id} basis <insight>,…)`, a.id);
    if (!a.why) warn('no_reason', `${a.id} has no "${H.reason}" section (write it under ## ${H.reason} in the body)`, a.id);
  }
  for (const l of m.actionLinks) { if (!A.has(l.from)) err('missing_ref', `${l.to}: needs lists a missing action: ${l.from}`, l.to); }
  // 結果の記録（ADR-0015）。アクションを指すのはメモ（記録）だけ
  for (const s of m.insightSources) {
    if (!s.action) continue;
    if (!A.has(s.action)) err('missing_ref', `${s.id}: action points to a missing action: ${s.action}`, s.id);
    if (m.vocab.medium.find((e) => e.id === (s.medium ?? 'article'))?.base !== 'note' || s.noteType !== 'record') warn('record_not_note', `${s.id} has action but is not a record note (medium: note, type: record)`, s.id);
  }
  // インプットどうしのつながり（ADR-0018）。参照の切れ、自分へのつながり、同じつながりの重なりを止める
  const seenLink = new Set<string>();
  for (const l of m.sourceLinks) {
    if (!v.sourceOf.has(l.to)) err('missing_ref', `${l.from}: refs lists a missing source: ${l.to}`, l.from);
    if (l.from === l.to) err('self_link', `${l.from}: refs points to itself`, l.from);
    const k = l.kind === 'same' ? [l.from, l.to].sort().join('|') : `${l.from}>${l.to}`;
    if (seenLink.has(`${l.kind}:${k}`)) err('duplicate_link', `duplicate source link: ${l.from} → ${l.to} (${l.kind})`, l.from);
    seenLink.add(`${l.kind}:${k}`);
  }
  // 所感（notes）は、所感の知見（kind: impression、author: self）にまとめる（ADR-0020）。読みはするが、移すよう知らせる
  for (const x of m.sessions) if (x.notes?.length) warn('legacy_notes', `${x.id} has notes; move them to impression insights (chiken insight add ${x.id} --kind impression --author self …, ADR-0020)`, x.id);
  for (const i of m.insights) {
    for (const p of i.problems) if (!P.has(p)) err('missing_ref', `${i.id}: problems lists a missing problem: ${p}`, i.id);
  }
  // グループ（ADR-0011）。名前は英小文字・数字・ハイフン
  const groupsOf: [string, string[] | undefined][] = [...m.problems.map((p) => [p.id, p.groups] as [string, string[] | undefined]), ...m.actions.map((a) => [a.id, a.groups] as [string, string[] | undefined]), ...m.insightSources.map((x) => [x.id, x.groups] as [string, string[] | undefined]), ...m.insights.map((i) => [i.id, i.groups] as [string, string[] | undefined])];
  // エクスポートの設定。規則の名前とグループの綴りを確かめる（綴りを誤ると、外すつもりのものが出てしまう）
  const used = new Set(groupsOf.flatMap(([, gs]) => gs ?? []));
  for (const e of v.config.exports ?? []) {
    // グループで外す書き出しでは、本文に外した知見の中身が残りうる。出すかどうかを書いてもらう
    if ((e.include?.length || e.exclude?.length) && e.body === undefined) warn('export_body', `export ${e.name} filters by group but does not say whether to include the body (the body can still contain excluded insights; body: false leaves it out, body: true keeps it)`);
    if (e.rules && !v.config.rules?.[e.rules]) err('missing_rules', `export ${e.name}: no such rules: ${e.rules} (rules in chiken.yaml)`);
    for (const g of [...(e.include ?? []), ...(e.exclude ?? [])]) if (!used.has(g)) warn('unused_group', `export ${e.name}: nothing has the group ${g} (check the spelling)`);
  }
  // 前後の輪
  const cyc = (edges: [string, string][], what: string) => {
    const g = new Map<string, string[]>();
    for (const [a, b] of edges) g.set(a, [...(g.get(a) ?? []), b]);
    const state = new Map<string, 1 | 2>();
    const dfs = (n: string, trail: string[]): void => {
      state.set(n, 1);
      for (const x of g.get(n) ?? []) {
        if (state.get(x) === 1) err('cycle', `cycle in ${what}: ${[...trail, n, x].join(' → ')}`);
        else if (!state.has(x)) dfs(x, [...trail, n]);
      }
      state.set(n, 2);
    };
    for (const n of g.keys()) if (!state.has(n)) dfs(n, []);
  };
  cyc(m.problemLinks.filter((l) => l.kind !== 'same').map((l) => [l.up, l.down]), 'problem order');
  cyc(m.actionLinks.filter((l) => l.kind === 'pre').map((l) => [l.from, l.to]), 'action order');
  // 知らせ
  for (const p of m.problems) {
    const acts = m.actions.some((a) => a.problem === p.id || a.also?.includes(p.id));
    const links = m.problemLinks.some((l) => l.up === p.id || l.down === p.id);
    const ins = m.insights.some((i) => i.problems.includes(p.id));
    if (!acts && !links && !ins) warn('isolated_problem', `${p.id} has no links, insights or actions`, p.id);
    else if (!acts) warn('no_action', `${p.id} has no actions`, p.id);
  }
  const loose = m.insights.filter((i) => !i.problems.length).length;
  if (loose) warn('loose_insights', `insights not linked to any problem: ${loose}`);
  return f;
}

export function runCheck(root: string): CheckResult {
  const v = readRoot(root);
  const findings = check(v);
  return { ok: !findings.some((x) => x.level === 'error'), findings };
}


