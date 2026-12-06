// Writes the content of an export as a set of Markdown files readable by AI and people.
//
//   report.md          the whole report in one file (summary, goals, problems and approaches, actions, sessions and insights)
//   sessions/<id>.md   one per session (insights, and the problems each helps with)
//   problems/<id>.md   one per problem (now, links, actions, insights that help)
//   actions/<id>.md    one per action (what to verify, done when, basis insights)
//   data/map.json      the same content as structured data, shaped by data/schema.json (JSON Schema)
//
// It receives content with scope and rules applied (passed through redact in scope.ts). Fixed words come from the lang catalog (ADR-0028).

import fs from 'node:fs';
import { z } from 'zod';
import { KnowledgeBase as MapSchema } from '../domain/model';
import path from 'node:path';
import type { Action, Insight, KnowledgeBase, Summary } from '../domain/types';
import { contentKey } from '../domain/fixed-values';
import { catalogOf, type Lang } from '../i18n';
import { buildTree } from '../domain/levels';
import { indexInsightLinks, refOf } from '../domain/insight-links';
import { weighProblems } from '../domain/priority-inputs';
import { strategyAims } from '../domain/goal-inputs';


export function writeReport(out: string, d: KnowledgeBase, summaries: Summary[], lang?: Lang) {
  const c = catalogOf(lang);
  const R = c.report;
  fs.rmSync(out, { recursive: true, force: true });
  for (const sub of ['sessions', 'problems', 'actions', 'data']) fs.mkdirSync(path.join(out, sub), { recursive: true });
  const P = new Map(d.problems.map((p) => [p.id, p]));
  const A = new Map(d.actions.map((a) => [a.id, a]));
  const S = new Map(d.sessions.map((s) => [s.id, s]));
  const src = new Map(d.sources.map((s) => [s.id, s]));
  const I = new Map(d.insights.map((i) => [i.id, i]));
  const area = new Map(d.areas.map((a) => [a.id, a]));
  const G = new Map(d.goals.map((g) => [g.id, g]));
  const AP = new Map(d.approaches.map((x) => [x.id, x]));
  const Q = new Map(d.questions.map((q) => [q.id, q]));
  // The questions an action or an approach waits for (ADR-0081), as one line of its facts
  const waitsMd = (id: string) => {
    const waits = d.questionWaits.filter((l) => l.to === id);
    return waits.length ? [`- ${R.waitsForQuestion}: ${waits.map((l) => `${l.from} ${Q.get(l.from)?.name ?? ''} — ${l.reason}`).join(c.fmt.comma)}`] : [];
  };
  const tree = buildTree(d);
  const L = indexInsightLinks(d.insightLinks);
  const W = weighProblems(d, tree);
  const pref = (id: string) => `${id} ${P.get(id)?.name ?? G.get(id)?.name ?? AP.get(id)?.name ?? ''}`;
  const actionLine = (a: Action, pid?: string) => {
    const main = tree.problemOf(a);
    const note = `${c.actionKind[a.kind]}${c.fmt.sep}${c.actionStatus[a.status]}${a.sp ? `${c.fmt.sep}${R.spSum(a.sp)}` : ''}${a.milestone ? `${c.fmt.sep}${a.milestone}` : ''}${pid && main && main !== pid ? R.mainIs(main) : ''}${tree.optionState(a.id) === 'notChosen' ? `${c.fmt.sep}${R.notChosen}` : ''}`;
    return `- ${a.id} ${a.name}${c.fmt.paren(note)}`;
  };

  // The questions under a goal, problem or approach (ADR-0053): status, options and what was chosen, what it waits for, criteria and answer
  const flat = (t: string) => t.split('\n').map((x) => x.replace(/^- /, '').trim()).filter(Boolean).join(c.fmt.sep);
  const questionsMd = (parent: string, h: string): string[] => {
    const qs = tree.questionsOf(parent);
    if (!qs.length) return [];
    const opt = (id: string) => { const st = tree.optionState(id); return `${id} ${AP.get(id)?.name ?? A.get(id)?.name ?? ''}${st === 'chosen' ? c.fmt.paren(R.chosen) : st === 'notChosen' ? c.fmt.paren(R.notChosen) : ''}`; };
    return [`${h}# ${R.questions}`, '', ...qs.flatMap((q) => {
      const opts = tree.optionsOf(q.id);
      const needs = d.questionLinks.filter((l) => l.to === q.id);
      const waiting = d.questionWaits.filter((l) => l.from === q.id);
      return [
        `- ${q.id} ${q.name}${c.fmt.paren(c.questionStatus[q.status])}`,
        ...(opts.length ? [`  - ${R.options}: ${opts.map(opt).join(c.fmt.comma)}`] : []),
        ...(needs.length ? [`  - ${R.waitsFor}: ${needs.map((l) => `${l.from}: ${l.reason}`).join(c.fmt.comma)}`] : []),
        ...(waiting.length ? [`  - ${R.waitedBy}: ${waiting.map((l) => `${l.to}: ${l.reason}`).join(c.fmt.comma)}`] : []),
        ...(q.criteria ? [`  - ${c.sections.question.criteria}: ${flat(q.criteria)}`] : []),
        ...(q.answer ? [`  - ${c.sections.question.answer}: ${flat(q.answer)}`] : []),
      ];
    }), ''];
  };

  const goalMd = (gid: string, h = '#') => {
    const g = G.get(gid)!;
    const bound = d.goalLinks.filter((l) => l.goal === gid);
    const direct = d.actions.filter((a) => a.goal === gid);
    const budget = Object.entries(g.budget ?? {});
    return [
      `${h} ${g.id} ${g.name}`, '',
      `- ${R.goalKind}: ${c.goalKind[g.kind]}`,
      `- ${R.status}: ${c.goalStatus[g.status]}`,
      `- ${R.origin}: ${c.origin[g.origin]}`,
      ...(budget.length ? [`- ${R.budget}: ${budget.map(([ms, n]) => `${ms} ${R.spSum(n)}${c.fmt.paren(R.spSum(tree.spOf(gid, ms)))}`).join(c.fmt.comma)}`] : []), '',
      ...(g.state ? [`${h}# ${c.sections.goal.state}`, '', g.state, ''] : []),
      ...(bound.length ? [`${h}# ${R.boundProblems}`, '', ...bound.map((l) => `- ${pref(l.problem)}${l.main ? '' : c.fmt.paren(R.alsoGoals)}: ${l.reason}`), ''] : []),
      ...(direct.length ? [`${h}# ${R.actions}`, '', ...direct.map((a) => actionLine(a)), ''] : []),
      ...questionsMd(gid, h),
      ...behind(gid, 'Goal', h),
    ].join('\n');
  };
  const srcName = (i: Insight) => { const s = src.get(i.source); return s ? (s.session ? S.get(s.session)?.name ?? s.label : s.label) : ''; };
  // One line per insight. withTargets adds its targets; reason adds why it supports the target
  const insightLine = (i: Insight, withTargets: boolean, reason?: string) => {
    const meta = [srcName(i), i.who && i.who !== srcName(i) ? i.who : null, i.kind === 'impression' ? c.insightKind.impression : null, c.author[i.author], i.cite].filter(Boolean).join(c.fmt.sep);
    const ts = L.from(i.id).map(refOf);
    const targets = withTargets && ts.length ? R.supports(ts.join(c.fmt.comma)) : '';
    return `- ${i.text}${c.fmt.gap}[${meta}]${targets}${reason ? R.because(reason) : ''}${i.scope ? `\n  - ${R.scope}: ${i.scope}` : ''}`;
  };
  // Section of insights supporting a target (ADR-0034). The heading depends on the target's model
  function behind(target: string, to: keyof typeof c.insightTo, h: string): string[] {
    const ls = L.to(target).filter((l) => I.has(l.insight));
    return ls.length ? [`${h}# ${c.insightTo[to]}`, '', ...ls.map((l) => insightLine(I.get(l.insight)!, false, l.reason)), ''] : [];
  }

  const sessionMd = (sid: string, h = '#') => {
    const s = S.get(sid)!;
    const ins = d.insights.filter((i) => src.get(i.source)?.session === sid);
    return [
      `${h} ${s.title ?? s.name}`, '',
      `- ${R.who}: ${[s.name, s.who].filter(Boolean).join(c.fmt.gap)}`,
      `- ${c.fmt.dayTime(s.day, s.time)}${c.fmt.paren(s.firsthand ? R.firsthand : R.slidesOnly)}`, '',
      ...(s.sum ? [s.sum, ''] : []),
      ...(s.slides?.length ? [`${h}# ${R.slides}`, '', ...s.slides.map((x) => `- [${x.label}](${x.url})${c.fmt.paren(x.host)}`), ''] : []),
      ...(s.points?.length ? [`${h}# ${R.points}`, '', ...s.points.map((t) => `- ${t}`), ''] : []),
      ...(s.take ? [`${h}# ${R.take}`, '', s.take, ''] : []),
      ...(ins.length ? [`${h}# ${R.insights}`, '', ...ins.map((i) => insightLine(i, true)), ''] : []),
    ].join('\n');
  };

  // Material for setting priorities (ADR-0035). Counted from the knowledge base after scoping
  const weighMd = (pid: string, h: string) => {
    const w = W.get(pid)!;
    const ids = (xs: string[]) => (xs.length ? `${xs.length}${c.fmt.paren(xs.join(', '))}` : '0');
    return [`${h}# ${R.weigh}`, '',
      `- ${R.weighStrategy}: ${ids(w.strategy.map((l) => l.insight))}`,
      `- ${R.weighDown}: ${ids(w.downstream)}`,
      `- ${R.weighUp}: ${ids(w.upstream)}`,
      `- ${R.weighSp(w.sp, w.unsized)}`, ''];
  };
  const problemMd = (pid: string, h = '#') => {
    const p = P.get(pid)!;
    const ups = d.problemLinks.filter((e) => e.down === pid);
    const downs = d.problemLinks.filter((e) => e.up === pid);
    const acts = d.actions.filter((a) => a.problem === pid || a.also?.includes(pid));
    const goals = d.goalLinks.filter((l) => l.problem === pid);
    const aps = d.approaches.filter((x) => x.problem === pid || x.also?.includes(pid));
    return [
      `${h} ${p.id} ${p.name}`, '',
      `- ${R.area}: ${area.get(p.area)?.name ?? p.area}`,
      `- ${R.origin}: ${c.origin[p.origin]}`,
      ...goals.map((l) => `- ${l.main ? R.goal : R.alsoGoals}: ${pref(l.goal)}: ${l.reason}`), '',
      ...(p.why ? [p.why, ''] : []),
      `${h}# ${R.now}`, '', ...p.now.map((t) => `- ${t}`), '',
      ...(p.concern?.length ? [`${h}# ${R.concern}`, '', ...p.concern.map((t) => `- ${t}`), ''] : []),
      ...(p.own?.length ? [`${h}# ${R.own}`, '', ...p.own.map((t) => `- ${t}`), ''] : []),
      ...weighMd(pid, h),
      ...(ups.length ? [`${h}# ${R.ups}`, '', ...ups.map((e) => `- ${pref(e.up)}${c.fmt.paren(c.linkKind[e.kind])}: ${e.reason}`), ''] : []),
      ...(downs.length ? [`${h}# ${R.downs}`, '', ...downs.map((e) => `- ${pref(e.down)}${c.fmt.paren(c.linkKind[e.kind])}: ${e.reason}`), ''] : []),
      ...aps.flatMap((x) => [`${h}# ${R.approach}: ${x.id} ${x.name}${c.fmt.paren(`${c.actionStatus[tree.approachStatus(x.id)]}${x.problem !== pid ? R.mainIs(x.problem) : ''}`)}`, '', ...(x.why ? [x.why, ''] : []), ...(waitsMd(x.id).length ? [...waitsMd(x.id), ''] : []), ...d.actions.filter((a) => a.approach === x.id).map((a) => actionLine(a)), '', ...questionsMd(x.id, `${h}#`), ...behind(x.id, 'Approach', `${h}#`)]),
      ...(acts.length ? [`${h}# ${R.actions}`, '', ...acts.map((a) => actionLine(a, pid)), ''] : []),
      ...questionsMd(pid, h),
      ...behind(pid, 'Problem', h),
    ].join('\n');
  };

  const actionMd = (a: Action, h = '#') => {
    const links = d.actionLinks.filter((l) => l.from === a.id || l.to === a.id);
    const body = a.doc ?? [
      a.verify && `${h}# ${c.sections.action[contentKey(a.kind)]}\n\n${a.verify}\n`,
      a.until && `${h}# ${c.sections.action.until}\n\n${a.until}\n`,
      a.why && `${h}# ${c.sections.action.why}\n\n${a.why}\n`,
    ].filter(Boolean).join('\n');
    return [
      `${h} ${a.id} ${a.name}`, '',
      `- ${R.kind}: ${c.actionKind[a.kind]}`,
      `- ${R.origin}: ${c.origin[a.origin]}`,
      ...(a.problem ? [`- ${R.problem}: ${pref(a.problem)}`] : []),
      ...(a.approach ? [`- ${R.approach}: ${pref(a.approach)}`] : []),
      ...(a.goal ? [`- ${R.goal}: ${pref(a.goal)}`] : []),
      `- ${R.status}: ${c.actionStatus[a.status]}`,
      ...(a.sp ? [`- ${R.sp}: ${a.sp}`] : []),
      ...(a.milestone ? [`- ${R.milestone}: ${a.milestone}`] : []),
      ...(a.also?.length ? [`- ${R.also}: ${a.also.map(pref).join(c.fmt.comma)}`] : []),
      ...waitsMd(a.id), '',
      a.doc ? body.replace(/^## /gm, `${h}# `) : body, '',
      ...(links.length ? [`${h}# ${R.links}`, '', ...links.map((l) => `- ${c.actionLinkKind[l.kind]}: ${l.from === a.id ? l.to : l.from} ${A.get(l.from === a.id ? l.to : l.from)?.name ?? ''} — ${l.reason}`), ''] : []),
      ...behind(a.id, 'Action', h),
    ].join('\n');
  };

  for (const s of d.sessions) fs.writeFileSync(path.join(out, 'sessions', `${s.id.replace(/\//g, '-')}.md`), sessionMd(s.id));
  for (const p of d.problems) fs.writeFileSync(path.join(out, 'problems', `${p.id}.md`), problemMd(p.id));
  for (const a of d.actions) fs.writeFileSync(path.join(out, 'actions', `${a.id}.md`), actionMd(a));
  fs.writeFileSync(path.join(out, 'data', 'map.json'), JSON.stringify(d, null, 1));
  fs.writeFileSync(path.join(out, 'data', 'schema.json'), JSON.stringify(z.toJSONSchema(MapSchema, { unrepresentable: 'any' }), null, 1));

  // Strategy and goals (ADR-0036). Per strategy insight, the goals tagged with it as their reason, and problems not tied to any goal
  const aimsMd = () => {
    const aims = strategyAims(d);
    if (!aims.length) return [];
    return [`## ${R.aims}`, '', R.aimsLead, '', ...aims.flatMap((a) => [
      `- ${I.get(a.insight)?.text ?? a.insight}${c.fmt.paren(a.insight)}`,
      ...(a.goals.length ? a.goals.map((l) => `    - ${R.aimGoal}: ${pref(l.to)}${l.reason ? `: ${l.reason}` : ''}`) : [`    - ${R.aimNoGoal}`]),
      ...(a.unbound.length ? [`    - ${R.aimUnbound}: ${a.unbound.map(pref).join(', ')}`] : []),
    ]), ''];
  };
  const summaryMd = summaries.flatMap((summary) => [`## ${summary.title}`, '', summary.lead, '', ...summary.themes.flatMap((t) => [`### ${t.name}`, '', t.sum, '', ...t.items.map((c) => `- **${c.name}** : ${c.sum}`), ''])]);
  const report = [
    `# ${d.title}`, '',
    d.lead, '',
    `## ${R.howToRead}`, '',
    ...R.howToReadLines.map((t) => `- ${t}`), '',
    ...summaryMd,
    ...aimsMd(),
    ...(d.goals.length ? [`## ${R.goals}`, '', ...d.goals.map((g) => goalMd(g.id, '###')), ''] : []),
    `## ${R.problems}`, '',
    ...d.areas.flatMap((ar) => [`### ${ar.name}`, '', ar.sum, '', ...d.problems.filter((p) => p.area === ar.id).map((p) => problemMd(p.id, '####')), '']),
    `## ${R.actions}`, '',
    ...d.actions.map((a) => actionMd(a, '###')),
    `## ${R.sessions}`, '',
    ...d.sessions.filter((s) => s.firsthand).map((s) => sessionMd(s.id, '###')),
    ...d.sessions.filter((s) => !s.firsthand).map((s) => sessionMd(s.id, '###')),
  ].join('\n');
  fs.writeFileSync(path.join(out, 'report.md'), report);
  fs.writeFileSync(path.join(out, 'README.md'), [
    `# ${d.title}`, '',
    ...R.readme, '',
    R.readmeExample, '',
  ].join('\n'));
}
