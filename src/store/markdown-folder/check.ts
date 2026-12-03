// Check of the data folder (chiken check). Stops broken references, wrong values and cycles, and reports problems without links and the like. Values and shapes are checked against the data definition (src/domain/model.ts)

import { headingsOf, readDataFolder, type DataFolder } from './read';
import { schemaFindings } from '../../domain/rules';
import { CURRENT_FORMAT, formatOf } from './format';
import { hasAgentsLead } from './scaffold';
import { buildTree, ledgerOf } from '../../domain/levels';
import { indexInsightLinks } from '../../domain/insight-links';

// code is a stable English name (a JSON contract. ADR-0017). msg is for people and may change
export interface Finding { level: 'error' | 'warn'; code: string; msg: string; id?: string }
export interface CheckResult { ok: boolean; findings: Finding[] }

export function check(v: DataFolder): Finding[] {
  const f: Finding[] = [];
  const err = (code: string, msg: string, id?: string) => f.push({ level: 'error', code, msg, ...(id ? { id } : {}) });
  const warn = (code: string, msg: string, id?: string) => f.push({ level: 'warn', code, msg, ...(id ? { id } : {}) });
  const m = v.map;
  const H = headingsOf(v.config);
  const dup = (xs: string[], what: string) => { const seen = new Set<string>(); for (const x of xs) { if (seen.has(x)) err('duplicate_id', `duplicate ${what}: ${x}`, x); seen.add(x); } };
  // Format version
  const fmt = formatOf(v.config);
  // Reading an old format as is misreads dates and sessions. Nothing is built until it is migrated
  if (fmt < CURRENT_FORMAT) err('format_outdated', `the data folder format is outdated (${fmt}, current is ${CURRENT_FORMAT}); see what changes with chiken migrate --dry-run, then run chiken migrate`);
  // Whether AI tools can find the instructions (chiken agents). Missing in data folders created before 0.3.0
  if (!hasAgentsLead(v.root)) warn('no_agents_md', 'AGENTS.md does not point to chiken, so AI tools cannot find the guides (chiken init creates the file, or appends the line to an existing one)');
  // Errors found while reading (unknown field names, notes without id, insights without n, and so on)
  for (const i of v.issues) (i.level === 'error' ? err : warn)(i.code, i.msg);
  // Values and shapes are checked against the data definition (src/domain/model.ts)
  for (const msg of schemaFindings(m)) err('invalid_value', msg);
  dup(m.goals.map((g) => g.id), 'goal ID');
  dup(m.problems.map((p) => p.id), 'problem ID');
  dup(m.approaches.map((x) => x.id), 'approach ID');
  dup(m.milestones.map((x) => x.id), 'milestone ID');
  dup(m.actions.map((a) => a.id), 'action ID');
  dup(m.insights.map((i) => i.id), 'insight number');
  dup([...v.sourceOf.keys()], 'source ID');
  const P = new Set(m.problems.map((p) => p.id));
  const A = new Set(m.actions.map((a) => a.id));
  const G = new Map(m.goals.map((g) => [g.id, g]));
  const AP = new Set(m.approaches.map((x) => x.id));
  const MS = new Set(m.milestones.map((x) => x.id));
  const tree = buildTree(m);
  const links = indexInsightLinks(m.insightLinks);
  const areas = new Set(m.areas.map((a) => a.id));
  const ctx = new Set(m.contexts.map((c) => c.id));
  for (const a of m.areas) if (a.context && !ctx.has(a.context)) err('missing_ref', `area ${a.id}: no such context: ${a.context} (contexts in areas.md)`, a.id);
  for (const p of m.problems) {
    if (!areas.has(p.area)) err('missing_ref', `${p.id}: no such area: ${p.area}`, p.id);
  }
  for (const p of m.problems) if (p.found && !v.sourceOf.has(p.found)) err('missing_ref', `${p.id}: found points to a missing source: ${p.found}`, p.id);
  for (const l of m.problemLinks) { if (!P.has(l.up)) err('missing_ref', `${l.down}: before lists a missing problem: ${l.up}`, l.down); }
  // Levels (ADR-0029). Milestones, goals, links from problems to goals, approaches
  for (const x of m.milestones) if (x.start > x.end) err('invalid_value', `milestone ${x.id}: start ${x.start} is after end ${x.end}`);
  for (const g of m.goals) for (const k of Object.keys(g.budget ?? {})) if (!MS.has(k)) err('missing_ref', `${g.id}: budget has a missing milestone: ${k} (milestones in chiken.yaml)`, g.id);
  const seenGoal = new Set<string>();
  for (const l of m.goalLinks) {
    if (!G.has(l.goal)) err('missing_ref', `${l.problem}: goals lists a missing goal: ${l.goal}`, l.problem);
    if (seenGoal.has(`${l.problem}>${l.goal}`)) err('duplicate_link', `${l.problem}: goals lists ${l.goal} twice`, l.problem);
    seenGoal.add(`${l.problem}>${l.goal}`);
  }
  for (const x of m.approaches) {
    if (!P.has(x.problem)) err('missing_ref', `${x.id}: problem points to a missing problem: ${x.problem}`, x.id);
    for (const y of x.also ?? []) if (!P.has(y)) err('missing_ref', `${x.id}: also lists a missing problem: ${y}`, x.id);
    if (!links.to(x.id).length) warn('no_basis', `${x.id} has no insights behind it (chiken tag <insight> ${x.id} --reason …)`, x.id);
    if (!x.why) warn('no_why', `${x.id} has no "${H.approach.why}" section (write it under ## ${H.approach.why} in the body)`, x.id);
    // An approach has 0 actions under it (proposed as an option, not split yet) or 2 or more. With 1, an action is enough
    if (tree.childrenOf(x.id).length === 1) warn('approach_one_action', `${x.id} has only one action (an approach groups 2 or more actions; with one, put the action under the problem)`, x.id);
  }
  for (const l of m.approachLinks) { if (!AP.has(l.from)) err('missing_ref', `${l.to}: needs lists a missing approach: ${l.from}`, l.to); }
  for (const a of m.actions) {
    // The main parent is exactly one of problem, approach or goal
    const parents = [a.problem, a.approach, a.goal].filter((x) => x !== undefined);
    if (parents.length !== 1) err('parent_count', `${a.id} must have exactly one of problem, approach and goal (has ${parents.length ? parents.join(', ') : 'none'})`, a.id);
    if (a.problem !== undefined && !P.has(a.problem)) err('missing_ref', `${a.id}: problem points to a missing problem: ${a.problem}`, a.id);
    if (a.approach !== undefined && !AP.has(a.approach)) err('missing_ref', `${a.id}: approach points to a missing approach: ${a.approach}`, a.id);
    if (a.goal !== undefined) {
      const g = G.get(a.goal);
      if (!g) err('missing_ref', `${a.id}: goal points to a missing goal: ${a.goal}`, a.id);
      // An action without a problem in between can sit only directly under a keep goal
      else if (g.kind !== 'keep') err('keep_only', `${a.id} is directly under ${g.id}, which is not a keep goal (only a keep goal can hold actions without a problem; put it under a problem)`, a.id);
    }
    if (a.milestone !== undefined && !MS.has(a.milestone)) err('missing_ref', `${a.id}: milestone points to a missing milestone: ${a.milestone} (milestones in chiken.yaml)`, a.id);
    for (const x of a.also ?? []) if (!P.has(x)) err('missing_ref', `${a.id}: also lists a missing problem: ${x}`, a.id);
    // Reasons and grounds are required of actions directly under a problem. Under an approach the approach holds them, and directly under a keep goal no reason is needed
    if (a.problem !== undefined) {
      if (!links.to(a.id).length) warn('no_basis', `${a.id} has no insights behind it (chiken tag <insight> ${a.id} --reason …)`, a.id);
      if (!a.why) warn('no_why', `${a.id} has no "${H.action.why}" section (write it under ## ${H.action.why} in the body)`, a.id);
    }
    // A size is required only of actions in a milestone (the backlog may have none)
    if (a.milestone !== undefined && a.sp === undefined) warn('no_sp', `${a.id} is in milestone ${a.milestone} but has no sp (chiken action set ${a.id} sp 1|2|3)`, a.id);
    // In progress, but the problem above is resolved, or the goal above is achieved or dropped
    if (a.status === 'doing') {
      const pid = tree.problemOf(a);
      const p = pid ? m.problems.find((x) => x.id === pid) : undefined;
      if (p?.status === 'resolved' || p?.status === 'archived') warn('active_under_closed', `${a.id} is in progress under ${p.id}, which is ${p.status}`, a.id);
      const g = G.get(tree.goalOf(a.id) ?? '');
      if (g && (g.status === 'done' || g.status === 'dropped')) warn('active_under_closed', `${a.id} is in progress under ${g.id}, which is ${g.status}`, a.id);
    }
  }
  for (const l of m.actionLinks) { if (!A.has(l.from)) err('missing_ref', `${l.to}: needs lists a missing action: ${l.from}`, l.to); }
  // Report when the milestone capacity minus the goals' allocations goes negative. SP of a goal exceeding its allocation is only listed as a gap from the plan
  for (const x of m.milestones) {
    const l = ledgerOf(m, x.id, tree);
    if (l.remaining !== undefined && l.remaining < 0) warn('over_capacity', `milestone ${x.id}: goals are allocated ${l.allocated} SP, over its capacity of ${l.capacity} (${l.goals.filter((g) => g.budget).map((g) => `${g.id} ${g.budget}`).join(', ')})`);
  }
  // Result records (ADR-0015). Only notes (records) point to actions
  for (const s of m.sources) {
    if (!s.action) continue;
    if (!A.has(s.action)) err('missing_ref', `${s.id}: action points to a missing action: ${s.action}`, s.id);
    if (m.vocab.medium.find((e) => e.id === (s.medium ?? 'article'))?.base !== 'note' || s.noteType !== 'record') warn('record_not_note', `${s.id} has action but is not a record note (medium: note, type: record)`, s.id);
  }
  // Links between sources (ADR-0018). Stops broken references, links to itself and duplicate links
  const seenLink = new Set<string>();
  for (const l of m.sourceLinks) {
    if (!v.sourceOf.has(l.to)) err('missing_ref', `${l.from}: refs lists a missing source: ${l.to}`, l.from);
    if (l.from === l.to) err('self_link', `${l.from}: refs points to itself`, l.from);
    const k = l.kind === 'same' ? [l.from, l.to].sort().join('|') : `${l.from}>${l.to}`;
    if (seenLink.has(`${l.kind}:${k}`)) err('duplicate_link', `duplicate source link: ${l.from} → ${l.to} (${l.kind})`, l.from);
    seenLink.add(`${l.kind}:${k}`);
  }
  // Insight links (ADR-0034). Broken targets are reported while reading. The same target may not be written twice
  const seenIns = new Set<string>();
  for (const l of m.insightLinks) {
    if (seenIns.has(`${l.insight}>${l.to}`)) err('duplicate_link', `${l.insight}: to lists ${l.to} twice`, l.insight);
    seenIns.add(`${l.insight}>${l.to}`);
  }
  // Groups (ADR-0011). Names use lowercase letters, digits and hyphens
  const groupsOf: [string, string[] | undefined][] = [...m.goals.map((g) => [g.id, g.groups] as [string, string[] | undefined]), ...m.approaches.map((x) => [x.id, x.groups] as [string, string[] | undefined]), ...m.problems.map((p) => [p.id, p.groups] as [string, string[] | undefined]), ...m.actions.map((a) => [a.id, a.groups] as [string, string[] | undefined]), ...m.sources.map((x) => [x.id, x.groups] as [string, string[] | undefined]), ...m.insights.map((i) => [i.id, i.groups] as [string, string[] | undefined])];
  // Export settings. Checks rule names and group spelling (a misspelling would let out what was meant to be excluded)
  const used = new Set(groupsOf.flatMap(([, gs]) => gs ?? []));
  for (const e of v.config.exports ?? []) {
    // An export that excludes by group may keep the content of excluded insights in body text. Ask for an explicit choice
    if ((e.include?.length || e.exclude?.length) && e.body === undefined) warn('export_body', `export ${e.name} filters by group but does not say whether to include the body (the body can still contain excluded insights; body: false leaves it out, body: true keeps it)`);
    if (e.rules && !v.config.rules?.[e.rules]) err('missing_rules', `export ${e.name}: no such rules: ${e.rules} (rules in chiken.yaml)`);
    for (const g of [...(e.include ?? []), ...(e.exclude ?? [])]) if (!used.has(g)) warn('unused_group', `export ${e.name}: nothing has the group ${g} (check the spelling)`);
  }
  // Cycles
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
  cyc(m.approachLinks.filter((l) => l.kind === 'pre').map((l) => [l.from, l.to]), 'approach order');
  // Notices
  for (const p of m.problems) {
    // Also count actions under approaches, and approaches not split yet
    const acts = m.actions.some((a) => tree.problemOf(a) === p.id || a.also?.includes(p.id)) || m.approaches.some((x) => x.problem === p.id || x.also?.includes(p.id));
    const linked = m.problemLinks.some((l) => l.up === p.id || l.down === p.id) || m.goalLinks.some((l) => l.problem === p.id);
    const ins = links.to(p.id).length > 0;
    if (!acts && !linked && !ins) warn('isolated_problem', `${p.id} has no links, insights or actions`, p.id);
    else if (!acts) warn('no_action', `${p.id} has no actions`, p.id);
  }
  const loose = m.insights.filter((i) => !links.from(i.id).length).length;
  if (loose) warn('loose_insights', `insights not linked to anything: ${loose}`);
  // Links without a reason are reported only as a count (reasons are optional. ADR-0034)
  const bare = m.insightLinks.filter((l) => !l.reason).length;
  if (bare) warn('link_without_reason', `insight links without a reason: ${bare} of ${m.insightLinks.length} (chiken tag <insight> <target> --reason …)`);
  return f;
}

export function runCheck(root: string): CheckResult {
  const v = readDataFolder(root);
  const findings = check(v);
  return { ok: !findings.some((x) => x.level === 'error'), findings };
}


