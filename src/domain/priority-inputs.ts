// Priority inputs for problems (story S03, ADR-0035). Nothing is stored; all is worked out from the links. The CLI, the report and the screen use the same code.
// No zod here (to keep zod out of the screen bundle)

import type { Action, Approach, Goal, GoalLink, Insight, InsightLink, Problem, ProblemLink, Source } from './types';
import { buildTree, type Tree } from './levels';

export interface ProblemWeight {
  id: string;
  downstream: string[]; // Later problems. Follows problem links (pre, ease) forward, through indirect ones. Does not follow similar structure (same)
  upstream: string[]; // Earlier problems. Followed backward the same way
  strategy: InsightLink[]; // Links to this problem from insights of strategy sources (role: strategy)
  goals: string[]; // The goals it is bundled into
  sp: number; // Sum of SP of the actions not done yet (idea, doing) below it, following main parents
  unsized: number; // Number of those actions not done yet that have no SP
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
  // The check stops cycles, but nodes already seen are not followed again so that reading also ends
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
