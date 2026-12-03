// Inputs for setting goals (story S01, ADR-0036). For each strategy insight, the goals and problems it is linked to, and those problems not bundled into any goal.
// Nothing is stored; all is worked out from the links. The CLI, the report and the screen use the same code. No zod here (to keep zod out of the screen bundle)

import type { GoalLink, Insight, InsightLink, Problem, Source } from './types';
import type { ProblemWeight } from './priority-inputs';

export interface AimInput {
  problems: Problem[];
  goalLinks: GoalLink[];
  sources: Source[];
  insights: Insight[];
  insightLinks: InsightLink[];
}

export interface StrategyAim {
  insight: string; // A strategy insight (an insight of a source with role: strategy)
  goals: InsightLink[]; // Links from this insight to goals
  problems: InsightLink[]; // Links from this insight to problems
  unbound: string[]; // Of those, the problems not bundled into any goal
}

// The insights of strategy sources, in their order within the source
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

// Open problems not bundled into any goal. Those with more strategy insights come first, then those with more later problems (an input of S03)
export function unboundProblems(m: AimInput, w: Map<string, ProblemWeight>): string[] {
  const bound = new Set(m.goalLinks.map((l) => l.problem));
  const n = (id: string) => w.get(id) ?? { strategy: [], downstream: [] };
  return m.problems.filter((p) => p.status === 'open' && !bound.has(p.id)).map((p) => p.id)
    .sort((a, b) => n(b).strategy.length - n(a).strategy.length || n(b).downstream.length - n(a).downstream.length || a.localeCompare(b));
}
