// 組織向けの書き換え（ADR-0004）。share: self のものと、自分で受け取っていないインプットの知見を外し、言い換えを当て、禁止の語を含むものを外す

import type { MapData, Summary } from '../../src/types';
import { firsthand } from '../../src/model/source';
import type { Root, RootConfig } from '../root/read';

export type OrgConf = RootConfig['org'];

// 禁止の語が入っているか。(?i) で始まる語は正規表現として扱う
function hits(w: string, t: string): boolean {
  return w.startsWith('(?i)') ? new RegExp(w.slice(4), 'i').test(t) : t.toLowerCase().includes(w.toLowerCase());
}
export const leaked = (forbid: string[], t: string) => forbid.filter((w) => hits(w, t));

function soften(org: OrgConf, t: string): string {
  let s = t;
  for (const [a, b] of org.replace) {
    s = a.startsWith('(?i)') ? s.replace(new RegExp(a.slice(4), 'gi'), b) : s.split(a).join(b);
  }
  return s;
}

export function toOrg(org: OrgConf, src: MapData, share: Root['share'], firsthandOnly: boolean, title: string, lead: string): MapData {
  const fix = (t: string) => soften(org, t);
  // アクションの Markdown: wiki リンクは名前だけにし、禁止の語が残る行は外す
  const orgDoc = (md: string) => fix(md.replace(/\[\[([^\]|]+)(?:\|([^\]]+))?\]\]/g, (_m, t: string, l?: string) => l ?? t.split('/').pop() ?? t))
    .split('\n').filter((line) => !org.forbid.some((w) => hits(w, line))).join('\n');
  const leaks = (t: string | undefined) => !!t && (org.forbid.some((w) => hits(w, t)) || t.includes('自分'));
  const drop = share.problems;
  const problems = src.problems.filter((p) => !drop.has(p.id)).map((p) => ({
    ...p, name: fix(p.name), now: p.now.map(fix), concern: p.concern?.map(fix), own: p.own?.map(fix), why: p.why && fix(p.why),
  }));
  const keep = new Set(problems.map((p) => p.id));
  // 自分で受け取っていないインプット（資料や要約だけのもの）の知見は出さない。説明できるのは自分で聴いた・観た・読んだものだけなので
  const unseenSrc = new Set(firsthandOnly ? src.insightSources.filter((x) => !firsthand(x.taken)).map((x) => x.id) : []);
  const srcOf = new Map(src.insights.map((i) => [i.id, i.source]));
  const onlyUnseen = (basis?: string[]) => !!basis?.length && basis.every((b) => unseenSrc.has(srcOf.get(b) ?? ''));
  let dropped = 0;
  const insights = src.insights
    .filter((i) => !unseenSrc.has(i.source) && !share.insights.has(i.id))
    .map((i) => ({ ...i, problems: i.problems.filter((x) => keep.has(x)), text: fix(i.text), who: i.who && fix(i.who), verify: i.verify && fix(i.verify), line: undefined }))
    .filter((i) => i.problems.length)
    .filter((i) => {
      const bad = leaks(i.text) || leaks(i.who) || leaks(i.verify);
      if (bad) dropped++;
      return !bad;
    });
  const ik = new Set(insights.map((i) => i.id));
  const actions = src.actions
    .filter((a) => !a.personal && keep.has(a.problem) && !onlyUnseen(a.basis))
    .map((a) => ({
      ...a, name: fix(a.name), why: a.why && fix(a.why), check: a.check && fix(a.check), done: a.done && fix(a.done),
      also: a.also?.filter((x) => keep.has(x)), basis: a.basis?.filter((x) => ik.has(x)),
      doc: a.doc && orgDoc(a.doc),
    }));
  const ak = new Set(actions.map((a) => a.id));
  const usedSrc = new Set(insights.map((i) => i.source));
  const problemLinks = src.problemLinks.filter((e) => keep.has(e.up) && keep.has(e.down)).map((e) => ({ ...e, reason: fix(e.reason) }));
  const f = (ids: string[]) => ids.filter((id) => keep.has(id));
  console.log(`組織向けで外した知見（個人の記述を含む）: ${dropped}、資料や要約だけのインプットの知見: ${src.insights.filter((i) => unseenSrc.has(i.source)).length}、それだけを根拠にするアクション: ${src.actions.filter((a) => onlyUnseen(a.basis)).length}`);
  return {
    title,
    lead,
    priorityNote: src.priorityNote && { up: f(src.priorityNote.up), down: f(src.priorityNote.down), text: (org.priorityText ?? src.priorityNote.text).map(fix) },
    contexts: src.contexts.map((c) => ({ ...c, name: fix(c.name), sum: c.sum && fix(c.sum) })),
    problemAreas: src.problemAreas.filter((a) => problems.some((p) => p.area === a.id)).map((a) => ({ ...a, sum: fix(org.areaSum?.[a.id] ?? a.sum) })),
    problems,
    problemLinks,
    // セッションの文章にも言い換えを当て、禁止の語や「自分」を含む文章は外す
    sessions: src.sessions.map((s) => {
      const clean = (t?: string) => (t && !leaks(fix(t)) ? fix(t) : undefined);
      return {
        ...s, name: fix(s.name), title: s.title && fix(s.title), who: s.who && fix(s.who), sum: clean(s.sum), take: clean(s.take),
        notes: s.notes?.map(fix).filter((t) => !leaks(t)), points: s.points?.map(fix).filter((t) => !leaks(t)), slides: s.slides?.map((x) => ({ ...x, label: fix(x.label) })),
      };
    }),
    insightSources: src.insightSources.filter((x) => usedSrc.has(x.id) || x.session).map((x) => ({ ...x, label: fix(x.label), title: x.title && fix(x.title), points: x.points?.map(fix).filter((t) => !leaks(t)), links: x.links?.map((l) => ({ ...l, label: fix(l.label) })) })),
    insights,
    actions,
    actionLinks: src.actionLinks.filter((l) => ak.has(l.from) && ak.has(l.to)).map((l) => ({ ...l, reason: fix(l.reason) })),
  };
}

// まとまりのまとめ。組織向けは言い換えを当て、個人の記述を含む項目を外す
export function toSummary(d: Summary | undefined, org?: OrgConf): Summary | undefined {
  if (!d) return undefined;
  const fix = (t: string) => (org ? soften(org, t) : t);
  const leaks = (t: string) => !!org && (org.forbid.some((w) => hits(w, t)) || t.includes('自分'));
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

