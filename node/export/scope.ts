// エクスポートで地図を絞る、ただ 1 つの場所（ADR-0011）。範囲（sources・contexts・problems: linked）、グループ、受け取り方で外し、
// 規則があれば言い換えを当て、外す語・止める語を含む文を外す。残ったものだけを指すように、つながりと参照を外す。
// 止める語は、書き出すもの（データ・HTML・レポート）ごとに assertClean でもう一度確かめる

import type { MapData, Summary } from '../../schema/types';
import { firsthand } from '../../schema/vocab';
import type { ExportConf, Root, Rules } from '../root/read';

// 禁止の語が入っているか。(?i) で始まる語は正規表現として扱う
function hits(w: string, t: string): boolean {
  return w.startsWith('(?i)') ? new RegExp(w.slice(4), 'i').test(t) : t.toLowerCase().includes(w.toLowerCase());
}
export const leaked = (forbid: string[], t: string) => forbid.filter((w) => hits(w, t));
// 止める語が残っていたら、どこに残っているかを添えて止める
export function assertClean(forbid: string[], text: string, what: string) {
  const leak = leaked(forbid, text);
  if (!leak.length) return;
  const where = leak.map((w) => {
    const i = w.startsWith('(?i)') ? text.search(new RegExp(w.slice(4), 'i')) : text.toLowerCase().indexOf(w.toLowerCase());
    return `${w}: …${text.slice(Math.max(0, i - 60), i + 40)}…`;
  });
  throw new Error(`forbidden words remain in ${what}:\n${where.join('\n')}`);
}

function soften(r: Rules, t: string): string {
  let s = t;
  for (const [a, b] of r.replace ?? []) {
    s = a.startsWith('(?i)') ? s.replace(new RegExp(a.slice(4), 'gi'), b) : s.split(a).join(b);
  }
  return s;
}

// グループで外すか。include があれば、そのどれかを持つものだけを残す。exclude のどれかを持つものは外す
export function groupFilter(e: Pick<ExportConf, 'include' | 'exclude'>) {
  return (groups?: string[]) => {
    const g = groups ?? [];
    if (e.include?.length && !g.some((x) => e.include!.includes(x))) return false;
    return !g.some((x) => e.exclude?.includes(x));
  };
}

export function narrow(v: Root, e: ExportConf, rules: Rules | undefined, log: (s: string) => void = console.log): MapData {
  const src = v.map;
  const r: Rules = rules ?? {};
  const forbid = r.forbid ?? [];
  const dropWords = [...forbid, ...(r.drop ?? [])];
  const fix = (t: string) => soften(r, t);
  const keepGroups = groupFilter(e);
  // アクションの Markdown: 規則があれば wiki リンクは名前だけにし、外す語が残る行は外す
  const redactDoc = (md: string) => (!rules ? md : fix(md.replace(/\[\[([^\]|]+)(?:\|([^\]]+))?\]\]/g, (_m, t: string, l?: string) => l ?? t.split('/').pop() ?? t))
    .split('\n').filter((line) => !dropWords.some((w) => hits(w, line))).join('\n'));
  const leaks = (t: string | undefined) => !!t && dropWords.some((w) => hits(w, t));
  // インプットの本文: アクションの Markdown と同じに扱う。ただし、インプットへのリンク（[[src:…]]）は残し、範囲の外を指すものは画面で名前だけにする
  const redactBody = (md: string) => (!rules ? md : redactDoc(md.replace(/\[\[src:([^\]|]+)\|([^\]]+)\]\]/g, (_m, id: string, l: string) => `\u0000${id}\u0001${l}\u0002`))
    .replace(/\u0000([^\u0001]+)\u0001([^\u0002]+)\u0002/g, (_m, id: string, l: string) => `[[src:${id}|${l}]]`));
  // インプット: 範囲（sources に書いたまとまりかインプット）の外と、グループで外すものは出さない
  const want = e.sources?.length ? new Set(e.sources) : null;
  const inRange = (sid: string) => !want || want.has(sid) || want.has(v.sourceOf.get(sid) ?? '');
  const hiddenSrc = new Set(src.insightSources.filter((x) => !inRange(x.id) || !keepGroups(x.groups)).map((x) => x.id));
  // 自分で受け取っていないインプット（資料や要約だけのもの）の知見は出さない。説明できるのは自分で聴いた・観た・読んだものだけなので
  const unseenSrc = new Set(e.firsthand ? src.insightSources.filter((x) => !firsthand(x.taken)).map((x) => x.id) : []);
  const srcOf = new Map(src.insights.map((i) => [i.id, i.source]));
  const onlyUnseen = (basis?: string[]) => !!basis?.length && basis.every((b) => unseenSrc.has(srcOf.get(b) ?? ''));
  const shownInsights = src.insights.filter((i) => !unseenSrc.has(i.source) && !hiddenSrc.has(i.source) && keepGroups(i.groups));
  // 課題: グループとコンテキストで外す。problems: linked なら、残る知見か、残る知見を根拠にするアクションが指す課題だけにする
  const ctxAreas = e.contexts?.length ? new Set(src.problemAreas.filter((a) => a.context && e.contexts!.includes(a.context)).map((a) => a.id)) : null;
  let problemList = src.problems.filter((p) => keepGroups(p.groups) && (!ctxAreas || ctxAreas.has(p.area)));
  const candidates = src.actions.filter((a) => keepGroups(a.groups) && !onlyUnseen(a.basis));
  if (e.problems === 'linked') {
    const sik = new Set(shownInsights.map((i) => i.id));
    const pk = new Set([...shownInsights.flatMap((i) => i.problems), ...candidates.filter((a) => a.basis?.some((b) => sik.has(b))).flatMap((a) => [a.problem, ...(a.also ?? [])])]);
    problemList = problemList.filter((p) => pk.has(p.id));
  }
  const problems = problemList.map((p) => ({
    ...p, name: fix(p.name), now: p.now.map(fix), concern: p.concern?.map(fix), own: p.own?.map(fix), why: p.why && fix(p.why),
  }));
  const keep = new Set(problems.map((p) => p.id));
  let dropped = 0;
  const insights = shownInsights
    // 結ばれた課題がすべて外れた知見は外す。もとからどの課題にも結ばれていない知見は残す
    .filter((i) => !i.problems.length || i.problems.some((x) => keep.has(x)))
    .map((i) => ({ ...i, problems: i.problems.filter((x) => keep.has(x)), text: fix(i.text), who: i.who && fix(i.who), verify: i.verify && fix(i.verify) }))
    .filter((i) => {
      const bad = leaks(i.text) || leaks(i.who) || leaks(i.verify);
      if (bad) dropped++;
      return !bad;
    });
  const ik = new Set(insights.map((i) => i.id));
  const actions = candidates
    .filter((a) => keep.has(a.problem) && (e.problems !== 'linked' || !!a.basis?.some((b) => ik.has(b))))
    .map((a) => ({
      ...a, name: fix(a.name), why: a.why && fix(a.why), check: a.check && fix(a.check), done: a.done && fix(a.done),
      also: a.also?.filter((x) => keep.has(x)), basis: a.basis?.filter((x) => ik.has(x)),
      doc: a.doc && redactDoc(a.doc),
    }));
  const ak = new Set(actions.map((a) => a.id));
  const usedSrc = new Set(insights.map((i) => i.source));
  const problemLinks = src.problemLinks.filter((e) => keep.has(e.up) && keep.has(e.down)).map((e) => ({ ...e, reason: fix(e.reason) }));
  const f = (ids: string[]) => ids.filter((id) => keep.has(id));
  const insightSources = src.insightSources.filter((x) => !hiddenSrc.has(x.id) && (x.session || !unseenSrc.has(x.id) || usedSrc.has(x.id))).map((x) => ({ ...x, label: fix(x.label), title: x.title && fix(x.title), sum: x.sum && !leaks(fix(x.sum)) ? fix(x.sum) : undefined, points: x.points?.map(fix).filter((t) => !leaks(t)), links: x.links?.map((l) => ({ ...l, label: fix(l.label) })), body: e.body === false || !x.body ? undefined : redactBody(x.body) }));
  // 気づいたインプットが範囲の外なら、指さない
  const shown = new Set(insightSources.map((x) => x.id));
  for (const p of problems) if (p.found && !shown.has(p.found)) delete p.found;
  // 結果を記録したアクションが範囲の外なら、指さない
  for (const x of insightSources) if (x.action && !ak.has(x.action)) delete x.action;
  if (rules || e.firsthand) log(`${e.name}: insights dropped by rules ${dropped}, insights from sources seen only as slides or summaries ${src.insights.filter((i) => unseenSrc.has(i.source)).length}, actions based only on those ${src.actions.filter((a) => onlyUnseen(a.basis)).length}`);
  return structuredClone({
    title: e.title,
    lead: r.lead ?? src.lead,
    priorityNote: src.priorityNote && { up: f(src.priorityNote.up), down: f(src.priorityNote.down), text: (r.priorityText ?? src.priorityNote.text).map(fix) },
    contexts: src.contexts.map((c) => ({ ...c, name: fix(c.name), sum: c.sum && fix(c.sum) })),
    problemAreas: src.problemAreas.filter((a) => problems.some((p) => p.area === a.id)).map((a) => ({ ...a, sum: fix(r.areaSum?.[a.id] ?? a.sum) })),
    problems,
    problemLinks,
    // セッションの文章にも言い換えを当て、外す語を含む文章は外す。グループで外したインプットのセッションは出さない
    sessions: src.sessions.filter((s) => !hiddenSrc.has(s.id)).map((s) => {
      const clean = (t?: string) => (t && !leaks(fix(t)) ? fix(t) : undefined);
      return {
        ...s, name: fix(s.name), title: s.title && fix(s.title), who: s.who && fix(s.who), sum: clean(s.sum), take: clean(s.take),
        notes: s.notes?.map(fix).filter((t) => !leaks(t)), points: s.points?.map(fix).filter((t) => !leaks(t)), slides: s.slides?.map((x) => ({ ...x, label: fix(x.label) })),
      };
    }),
    insightSources,
    insights,
    actions,
    actionLinks: src.actionLinks.filter((l) => ak.has(l.from) && ak.has(l.to)).map((l) => ({ ...l, reason: fix(l.reason) })),
    // インプットのつながりは、両端が範囲に残るものだけ。外す語を含む理由は外す
    sourceLinks: src.sourceLinks.filter((l) => shown.has(l.from) && shown.has(l.to)).map((l) => ({ ...l, reason: l.reason && !leaks(fix(l.reason)) ? fix(l.reason) : undefined })),
    vocab: { medium: src.vocab.medium.map((x) => ({ ...x, label: fix(x.label) })), collection: src.vocab.collection.map((x) => ({ ...x, label: fix(x.label) })) },
  });
}

// まとまりのまとめ。規則があれば言い換えを当て、外す語を含む項目を外す
export function toSummary(d: Summary | undefined, r?: Rules): Summary | undefined {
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

