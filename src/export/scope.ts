// The one place that narrows the knowledge base for an export (ADR-0011, ADR-0060). Filters by scope (sources, contexts, problems: linked), groups and taken,
// shows the texts kept for whom it is for, applies the checks' replacements, and removes text with drop or forbidden words. Links and references are trimmed to point only at what remains.
// Forbidden words are checked again with assertClean for each output (data, HTML, report)

import type { KnowledgeBase, Summary } from '../domain/types';
import { firsthand } from '../domain/fixed-values';
import { problemOfAction } from '../domain/levels';
import { indexInsightLinks } from '../domain/insight-links';
import type { ExportConf, DataFolder, Checks } from '../store/markdown-folder/read';

// Whether a forbidden word appears. A word starting with (?i) is a regular expression
function hits(w: string, t: string): boolean {
  return w.startsWith('(?i)') ? new RegExp(w.slice(4), 'i').test(t) : t.toLowerCase().includes(w.toLowerCase());
}
export const leaked = (forbid: string[], t: string) => forbid.filter((w) => hits(w, t));
// If a forbidden word remains, stop and say where
export function assertClean(forbid: string[], text: string, what: string) {
  const leak = leaked(forbid, text);
  if (!leak.length) return;
  const where = leak.map((w) => {
    const i = w.startsWith('(?i)') ? text.search(new RegExp(w.slice(4), 'i')) : text.toLowerCase().indexOf(w.toLowerCase());
    return `${w}: …${text.slice(Math.max(0, i - 60), i + 40)}…`;
  });
  throw new Error(`forbidden words remain in ${what}:\n${where.join('\n')}`);
}

function soften(r: Checks, t: string): string {
  let s = t;
  for (const [a, b] of r.replace ?? []) {
    s = a.startsWith('(?i)') ? s.replace(new RegExp(a.slice(4), 'gi'), b) : s.split(a).join(b);
  }
  return s;
}

// Whether groups exclude it. With include, keep only items having one of them. Items having any of exclude are removed
export function groupFilter(e: Pick<ExportConf, 'include' | 'exclude'>) {
  return (groups?: string[]) => {
    const g = groups ?? [];
    if (e.include?.length && !g.some((x) => e.include!.includes(x))) return false;
    return !g.some((x) => e.exclude?.includes(x));
  };
}

export function narrow(v: DataFolder, e: ExportConf, checks: Checks | undefined, log: (s: string) => void = console.log): KnowledgeBase {
  const src = v.map;
  const r: Checks = checks ?? {};
  // The texts kept for whom it is for (sumFor in areas.md, for in priority.md), named as the checks are
  const shownTo = e.checks ? v.textsFor[e.checks] : undefined;
  const forbid = r.forbid ?? [];
  const dropWords = [...forbid, ...(r.drop ?? [])];
  const fix = (t: string) => soften(r, t);
  const keepGroups = groupFilter(e);
  // Action Markdown: with checks, embeds (![[…]], files outside the export) are removed, wiki links become names only, and lines still containing drop words are removed
  const redactDoc = (md: string) => (!checks ? md : fix(md.replace(/!\[\[[^\]\n]*\]\]/g, '').replace(/\[\[([^\]|]+)(?:\|([^\]]+))?\]\]/g, (_m, t: string, l?: string) => l ?? t.split('/').pop() ?? t))
    .split('\n').filter((line) => !dropWords.some((w) => hits(w, line))).join('\n'));
  const leaks = (t: string | undefined) => !!t && dropWords.some((w) => hits(w, t));
  // Source body: handled like action Markdown, but links to sources ([[src:…]]) stay; those pointing out of scope are shown as names only on the screen
  const redactBody = (md: string) => (!checks ? md : redactDoc(md.replace(/\[\[src:([^\]|]+)\|([^\]]+)\]\]/g, (_m, id: string, l: string) => `\u0000${id}\u0001${l}\u0002`))
    .replace(/\u0000([^\u0001]+)\u0001([^\u0002]+)\u0002/g, (_m, id: string, l: string) => `[[src:${id}|${l}]]`));
  // Sources: drop those out of scope (the collections or sources listed in sources) and those excluded by groups
  const want = e.sources?.length ? new Set(e.sources) : null;
  const inRange = (sid: string) => !want || want.has(sid) || want.has(v.sourceOf.get(sid) ?? '');
  const hiddenSrc = new Set(src.sources.filter((x) => !inRange(x.id) || !keepGroups(x.groups)).map((x) => x.id));
  // Insights from sources not taken firsthand (slides or summary only) are not shown, since one can explain only what one heard, watched or read
  const unseenSrc = new Set(e.firsthand ? src.sources.filter((x) => !firsthand(x.taken)).map((x) => x.id) : []);
  const shownInsights = src.insights.filter((i) => !unseenSrc.has(i.source) && !hiddenSrc.has(i.source) && keepGroups(i.groups));
  const sik = new Set(shownInsights.map((i) => i.id));
  // Insight links (ADR-0034). Approaches and actions whose supporting insights all come from sources not taken firsthand are not shown (they cannot be explained)
  const L = indexInsightLinks(src.insightLinks);
  const srcOf = new Map(src.insights.map((i) => [i.id, i.source]));
  const onlyUnseen = (id: string) => { const xs = L.insights(id); return xs.length > 0 && xs.every((b) => unseenSrc.has(srcOf.get(b) ?? '')); };
  // For actions under an approach, the approach holds the reasons and grounds (ADR-0029)
  const grounds = (a: { id: string; approach?: string }) => [...L.insights(a.id), ...(a.approach ? L.insights(a.approach) : [])];
  // Problems: filter by groups and contexts. With problems: linked, keep only problems tagged by remaining insights or having actions supported by them
  const ctxAreas = e.contexts?.length ? new Set(src.areas.filter((a) => a.context && e.contexts!.includes(a.context)).map((a) => a.id)) : null;
  let problemList = src.problems.filter((p) => keepGroups(p.groups) && (!ctxAreas || ctxAreas.has(p.area)));
  const candidates = src.actions.filter((a) => keepGroups(a.groups) && !onlyUnseen(a.id));
  if (e.problems === 'linked') {
    const pk = new Set([
      ...src.insightLinks.filter((l) => l.toEntity === 'Problem' && sik.has(l.insight)).map((l) => l.to),
      ...candidates.filter((a) => grounds(a).some((b) => sik.has(b))).flatMap((a) => [problemOfAction(src.approaches, a), ...(a.also ?? [])].filter((x): x is string => !!x)),
    ]);
    problemList = problemList.filter((p) => pk.has(p.id));
  }
  const problems = problemList.map((p) => ({
    ...p, name: fix(p.name), now: p.now.map(fix), concern: p.concern?.map(fix), own: p.own?.map(fix), why: p.why && fix(p.why),
  }));
  const keep = new Set(problems.map((p) => p.id));
  // Approaches: those whose main problem remains and that groups do not exclude
  const approaches = src.approaches.filter((x) => keep.has(x.problem) && keepGroups(x.groups) && !onlyUnseen(x.id)).map((x) => ({
    ...x, name: fix(x.name), why: x.why && fix(x.why), until: x.until && redactDoc(x.until), ends: x.ends?.map((c) => ({ ...c, text: fix(c.text) })), also: x.also?.filter((y) => keep.has(y)),
  }));
  const apk = new Set(approaches.map((x) => x.id));
  // Goals: those groups do not exclude. Goals whose problems and actions were all removed are removed later. Goals with nothing under them from the start (just set) stay
  const goalCands = new Set(src.goals.filter((g) => keepGroups(g.groups)).map((g) => g.id));
  const parentKept = (a: { problem?: string; approach?: string; goal?: string }) => (a.problem !== undefined ? keep.has(a.problem) : a.approach !== undefined ? apk.has(a.approach) : a.goal !== undefined && goalCands.has(a.goal));
  const actions = candidates
    .filter((a) => parentKept(a) && (e.problems !== 'linked' || grounds(a).some((b) => sik.has(b))))
    .map((a) => ({
      ...a, name: fix(a.name), why: a.why && fix(a.why), verify: a.verify && fix(a.verify), until: a.until && fix(a.until),
      also: a.also?.filter((x) => keep.has(x)),
      doc: a.doc && redactDoc(a.doc),
    }));
  const ak = new Set(actions.map((a) => a.id));
  const goalLinks = src.goalLinks.filter((l) => keep.has(l.problem) && goalCands.has(l.goal)).map((l) => ({ ...l, reason: fix(l.reason) }));
  const hadBelow = (id: string) => src.goalLinks.some((l) => l.goal === id) || src.actions.some((a) => a.goal === id);
  const goals = src.goals.filter((g) => goalCands.has(g.id) && (goalLinks.some((l) => l.goal === g.id) || actions.some((a) => a.goal === g.id) || !hadBelow(g.id)))
    .map((g) => ({ ...g, name: fix(g.name), state: g.state && redactDoc(g.state), until: g.until && redactDoc(g.until), ends: g.ends?.map((c) => ({ ...c, text: fix(c.text) })) }));
  // A problem whose main goal was removed takes the first remaining goal as main
  for (const pid of new Set(goalLinks.map((l) => l.problem))) goalLinks.filter((l) => l.problem === pid).forEach((l, i) => { l.main = i === 0; });
  // Insights: remove those whose targets were all removed. Insights never tagged to anything stay
  const gk = new Set(goals.map((g) => g.id));
  // Questions (ADR-0053): those whose parent remains and that groups do not exclude. Options and chosen ones out of scope are not pointed to
  const questions = src.questions
    .filter((q) => keepGroups(q.groups) && (q.goal !== undefined ? gk.has(q.goal) : q.problem !== undefined ? keep.has(q.problem) : q.approach !== undefined && apk.has(q.approach)))
    .map((q) => ({ ...q, name: fix(q.name), criteria: q.criteria && redactDoc(q.criteria), answer: q.answer && redactDoc(q.answer), chosen: q.chosen?.filter((x) => ak.has(x) || apk.has(x)) }));
  const qk = new Set(questions.map((q) => q.id));
  for (const x of [...approaches, ...actions]) if (x.option && !qk.has(x.option)) delete x.option;
  const keptTarget = (id: string) => keep.has(id) || apk.has(id) || ak.has(id) || gk.has(id) || qk.has(id);
  // Lineage (ADR-0084) points only to items the export keeps, so an excluded or removed item is not named by its ID
  for (const x of [...problems, ...approaches, ...actions]) {
    const kept = x.lineage?.filter((l) => keptTarget(l.id));
    if (kept?.length) x.lineage = kept;
    else delete x.lineage;
  }
  let dropped = 0;
  const insights = shownInsights
    .filter((i) => { const ts = L.targets(i.id); return !ts.length || ts.some(keptTarget); })
    .map((i) => ({ ...i, text: fix(i.text), who: i.who && fix(i.who), verify: i.verify && fix(i.verify), scope: i.scope && fix(i.scope), cite: i.cite && fix(i.cite) }))
    .filter((i) => {
      const bad = leaks(i.text) || leaks(i.who) || leaks(i.verify) || leaks(i.scope);
      if (bad) dropped++;
      return !bad;
    });
  const ik = new Set(insights.map((i) => i.id));
  // Only links whose ends both remain. Reasons with drop words are removed
  const insightLinks = src.insightLinks.filter((l) => ik.has(l.insight) && keptTarget(l.to)).map((l) => {
    const reason = l.reason && !leaks(fix(l.reason)) ? fix(l.reason) : undefined;
    return { insight: l.insight, to: l.to, toEntity: l.toEntity, ...(l.end ? { end: l.end } : {}), ...(reason ? { reason } : {}), ...(reason && l.by ? { by: l.by } : {}) };
  });
  const usedSrc = new Set(insights.map((i) => i.source));
  const problemLinks = src.problemLinks.filter((e) => keep.has(e.up) && keep.has(e.down)).map((e) => ({ ...e, reason: fix(e.reason) }));
  const sources = src.sources.filter((x) => !hiddenSrc.has(x.id) && (x.session || !unseenSrc.has(x.id) || usedSrc.has(x.id))).map((x) => ({ ...x, label: fix(x.label), title: x.title && fix(x.title), sum: x.sum && !leaks(fix(x.sum)) ? fix(x.sum) : undefined, points: x.points?.map(fix).filter((t) => !leaks(t)), links: x.links?.map((l) => ({ ...l, label: fix(l.label) })), body: e.body === false || !x.body ? undefined : redactBody(x.body) }));
  // If the source where it was found is out of scope, do not point to it
  const shown = new Set(sources.map((x) => x.id));
  for (const p of problems) if (p.found && !shown.has(p.found)) delete p.found;
  // If the action whose result is recorded is out of scope, do not point to it
  for (const x of sources) if (x.action && !ak.has(x.action)) delete x.action;
  if (checks || e.firsthand) log(`${e.name}: insights dropped by checks ${dropped}, insights from sources seen only as slides or summaries ${src.insights.filter((i) => unseenSrc.has(i.source)).length}, approaches and actions supported only by those ${[...src.approaches, ...src.actions].filter((a) => onlyUnseen(a.id)).length}`);
  return structuredClone({
    title: e.title,
    lead: e.lead ?? src.lead,
    contexts: src.contexts.map((c) => ({ ...c, name: fix(c.name), sum: c.sum && fix(c.sum) })),
    areas: src.areas.filter((a) => problems.some((p) => p.area === a.id)).map((a) => ({ ...a, sum: fix(shownTo?.areaSum[a.id] ?? a.sum) })),
    milestones: src.milestones,
    ticketUrls: src.ticketUrls,
    goals,
    goalLinks,
    problems,
    problemLinks,
    approaches,
    approachLinks: src.approachLinks.filter((l) => apk.has(l.from) && apk.has(l.to)).map((l) => ({ ...l, reason: fix(l.reason) })),
    // Session text also gets the replacements, and text with drop words is removed. Sessions of sources excluded by groups are not shown
    sessions: src.sessions.filter((s) => !hiddenSrc.has(s.id)).map((s) => {
      const clean = (t?: string) => (t && !leaks(fix(t)) ? fix(t) : undefined);
      return {
        ...s, name: fix(s.name), title: s.title && fix(s.title), who: s.who && fix(s.who), sum: clean(s.sum), take: clean(s.take),
        points: s.points?.map(fix).filter((t) => !leaks(t)), slides: s.slides?.map((x) => ({ ...x, label: fix(x.label) })),
      };
    }),
    sources,
    insights,
    insightLinks,
    actions,
    actionLinks: src.actionLinks.filter((l) => ak.has(l.from) && ak.has(l.to)).map((l) => ({ ...l, reason: fix(l.reason) })),
    questions,
    questionLinks: src.questionLinks.filter((l) => qk.has(l.to) && (ak.has(l.from) || qk.has(l.from))).map((l) => ({ ...l, reason: fix(l.reason) })),
    questionWaits: src.questionWaits.filter((l) => qk.has(l.from) && (ak.has(l.to) || apk.has(l.to))).map((l) => ({ ...l, reason: fix(l.reason) })),
    // The end conditions moved (ADR-0085): kept when both the action or approach and the owner of the condition are kept
    serveLinks: src.serveLinks.filter((l) => (ak.has(l.from) || apk.has(l.from)) && keptTarget(l.to.split('#')[0])).map((l) => (l.reason ? { ...l, reason: fix(l.reason) } : l)),
    // Source links only where both ends remain in scope. Reasons with drop words are removed
    sourceLinks: src.sourceLinks.filter((l) => shown.has(l.from) && shown.has(l.to)).map((l) => ({ ...l, reason: l.reason && !leaks(fix(l.reason)) ? fix(l.reason) : undefined })),
    vocab: { medium: src.vocab.medium.map((x) => ({ ...x, label: fix(x.label) })), collection: src.vocab.collection.map((x) => ({ ...x, label: fix(x.label) })) },
  });
}

// Collection summary. With checks, applies the replacements and removes items with drop words
export function toSummary(d: Summary | undefined, r?: Checks): Summary | undefined {
  if (!d) return undefined;
  const fix = (t: string) => (r ? soften(r, t) : t);
  const words = [...(r?.forbid ?? []), ...(r?.drop ?? [])];
  const leaks = (t: string) => words.some((w) => hits(w, t));
  return {
    title: fix(d.title),
    lead: fix(d.lead),
    themes: d.themes.map((t) => ({
      name: fix(t.name),
      sum: fix(t.sum),
      items: t.items.map((i) => ({ name: fix(i.name), sum: fix(i.sum), sessions: i.sessions })).filter((i) => !leaks(i.name) && !leaks(i.sum)),
    })).filter((t) => !leaks(t.name) && !leaks(t.sum)),
  };
}

