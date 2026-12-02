// Goal を立てる材料（ストーリー S01、ADR-0036）。構想の知見ごとに、結ばれた Goal と課題、そのうちどの Goal にも束ねていない課題を出す。
// どれも保存せず、つながりから出す。CLI・レポート・画面が同じものを使う。ここは zod を読まない（画面の bundle に zod を入れないため）

import type { GoalLink, Insight, InsightLink, Problem, Source } from './types';
import type { ProblemWeight } from './priority';

export interface AimInput {
  problems: Problem[];
  goalLinks: GoalLink[];
  sources: Source[];
  insights: Insight[];
  insightLinks: InsightLink[];
}

export interface StrategyAim {
  insight: string; // 構想の知見（role: strategy のインプットの知見）
  goals: InsightLink[]; // この知見から Goal へのつながり
  problems: InsightLink[]; // この知見から課題へのつながり
  unbound: string[]; // そのうち、どの Goal にも束ねていない課題
}

// 構想のインプットの知見を、インプットの中の順に並べる
export function strategyAims(m: AimInput): StrategyAim[] {
  const strategic = new Set(m.sources.filter((s) => s.role === 'strategy').map((s) => s.id));
  const bound = new Set(m.goalLinks.map((l) => l.problem));
  const has = new Set(m.problems.map((p) => p.id));
  return m.insights.filter((i) => strategic.has(i.source)).map((i) => {
    const out = m.insightLinks.filter((l) => l.insight === i.id);
    const problems = out.filter((l) => l.toEntity === 'Problem' && has.has(l.to));
    return { insight: i.id, goals: out.filter((l) => l.toEntity === 'Goal'), problems, unbound: problems.map((l) => l.to).filter((p) => !bound.has(p)) };
  });
}

// どの Goal にも束ねていない、向き合っている課題。構想の知見の多いもの、後ろに続く課題の多いものから並べる（S03 の材料）
export function unboundProblems(m: AimInput, w: Map<string, ProblemWeight>): string[] {
  const bound = new Set(m.goalLinks.map((l) => l.problem));
  const n = (id: string) => w.get(id) ?? { strategy: [], downstream: [] };
  return m.problems.filter((p) => p.status === 'open' && !bound.has(p.id)).map((p) => p.id)
    .sort((a, b) => n(b).strategy.length - n(a).strategy.length || n(b).downstream.length - n(a).downstream.length || a.localeCompare(b));
}
