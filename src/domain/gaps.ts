// What is missing around one goal (show --gaps), for an AI to see the next work at a glance.
// The check reads the same rules (needsOwnGrounds, endGaps), so the two list the same things.

import type { Goal, KnowledgeBase } from './types';
import type { Tree } from './levels';
import type { InsightLinks } from './insight-links';
import { endGaps } from './ends';
import { needsOwnGrounds } from './rules';

export interface GoalGaps {
  noAction: string[];
  noGrounds: string[];
  noGroundsWithWhy: string[];
  noSp: string[];
  noMilestone: string[];
  deadEnds: string[];
  openQuestions: string[];
  endsUnmoved: string[];
  noEndMoved: string[];
  noEnds: boolean;
}

export function goalGaps(m: KnowledgeBase, t: Tree, L: InsightLinks, g: Goal): GoalGaps {
  const id = g.id;
  const acts = t.actionsUnder(id);
  const toDo = (x: (typeof acts)[number]) => (x.status === 'idea' || x.status === 'doing') && t.optionState(x.id) !== 'notChosen';
  const live = acts.filter(toDo);
  const after = new Set(m.actionLinks.map((l) => l.from));
  const probs = m.goalLinks.filter((l) => l.goal === id).map((l) => m.problems.find((p) => p.id === l.problem)).filter((p): p is NonNullable<typeof p> => !!p && p.status === 'open');
  const openProb = new Set(probs.map((p) => p.id));
  const ends = endGaps(m, t, g);
  return {
    // A problem bound with also keeps its actions under its main goal: count them wherever they are counted
    noAction: probs.filter((p) => !m.actions.some((x) => toDo(x) && t.problemOf(x) === p.id)).map((p) => p.id),
    // No insight behind it, counted as the check counts no_basis (needsOwnGrounds: under an approach the approach holds them, directly under a keep goal none are needed).
    // "Why it may work" is written apart: those with one are also listed in noGroundsWithWhy, as an insight is still missing behind them
    noGrounds: live.filter((x) => needsOwnGrounds(x, t) && !L.insights(x.id).length).map((x) => x.id),
    noGroundsWithWhy: live.filter((x) => needsOwnGrounds(x, t) && !L.insights(x.id).length && !!x.why).map((x) => x.id),
    noSp: live.filter((x) => x.sp === undefined).map((x) => x.id),
    noMilestone: live.filter((x) => !x.milestone).map((x) => x.id),
    deadEnds: acts.filter((x) => x.status === 'done' && !after.has(x.id) && openProb.has(t.problemOf(x) ?? '')).map((x) => x.id),
    openQuestions: m.questions.filter((q) => q.status === 'open' && t.goalOf(q.approach ?? q.problem ?? q.goal ?? '') === id).map((q) => q.id),
    // End conditions of the goal that no action or approach moves (ADR-0085)
    endsUnmoved: ends.unmoved,
    // Actions to do that move none of the end conditions, as the check warns (no_end_moved)
    noEndMoved: ends.idle,
    // A goal with no end conditions has nothing to measure its actions by: said apart, so that "nothing moves (0)" does not read as all moved
    noEnds: !g.ends?.length,
  };
}
