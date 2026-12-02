// 課題の優先を決める材料（ストーリー S03、ADR-0035）。どれも保存せず、つながりから出す。CLI・レポート・画面が同じものを使う。
// ここは zod を読まない（画面の bundle に zod を入れないため）

import type { Action, Approach, Goal, GoalLink, Insight, InsightLink, Problem, ProblemLink, Source } from './types';
import { buildTree, type Tree } from './tree';

export interface ProblemWeight {
  id: string;
  downstream: string[]; // 後ろに続く課題。課題の前後（pre・ease）を後ろへ間接までたどる。似た構造（same）はたどらない
  upstream: string[]; // 前にある課題。同じく前へたどる
  strategy: InsightLink[]; // この課題に結ばれた、構想のインプット（role: strategy）の知見のつながり
  goals: string[]; // 束ねた Goal
  sp: number; // 主の親でたどった下の、まだ済んでいないアクション（候補・進行中）の SP の和
  unsized: number; // 下の、まだ済んでいないアクションのうち SP のないものの数
}

export interface WeighInput {
  goals: Goal[];
  goalLinks: GoalLink[];
  problems: Problem[];
  problemLinks: ProblemLink[];
  approaches: Approach[];
  actions: Action[];
  sources: Source[];
  insights: Insight[];
  insightLinks: InsightLink[];
}

const open = (a: Action) => a.status === 'idea' || a.status === 'doing';

export function weighProblems(m: WeighInput, tree: Tree = buildTree(m)): Map<string, ProblemWeight> {
  const next = new Map<string, string[]>();
  const prev = new Map<string, string[]>();
  const has = new Set(m.problems.map((p) => p.id));
  for (const l of m.problemLinks) {
    if (l.kind === 'same' || !has.has(l.up) || !has.has(l.down)) continue;
    (next.get(l.up) ?? next.set(l.up, []).get(l.up)!).push(l.down);
    (prev.get(l.down) ?? prev.set(l.down, []).get(l.down)!).push(l.up);
  }
  // 輪は点検が止めるが、読み込みの途中でも止まるように、見たものはたどらない
  const reach = (from: string, edges: Map<string, string[]>): string[] => {
    const seen = new Set<string>([from]);
    const out: string[] = [];
    const st = [...(edges.get(from) ?? [])];
    while (st.length) {
      const x = st.pop()!;
      if (seen.has(x)) continue;
      seen.add(x);
      out.push(x);
      st.push(...(edges.get(x) ?? []));
    }
    return out.sort();
  };
  const strategic = new Set(m.sources.filter((s) => s.role === 'strategy').map((s) => s.id));
  const sourceOf = new Map(m.insights.map((i) => [i.id, i.source]));
  const out = new Map<string, ProblemWeight>();
  for (const p of m.problems) {
    const acts = tree.actionsUnder(p.id).filter(open);
    out.set(p.id, {
      id: p.id,
      downstream: reach(p.id, next),
      upstream: reach(p.id, prev),
      strategy: m.insightLinks.filter((l) => l.to === p.id && strategic.has(sourceOf.get(l.insight) ?? '')),
      goals: m.goalLinks.filter((l) => l.problem === p.id).map((l) => l.goal),
      sp: acts.reduce((n, a) => n + (a.sp ?? 0), 0),
      unsized: acts.filter((a) => a.sp === undefined).length,
    });
  }
  return out;
}
