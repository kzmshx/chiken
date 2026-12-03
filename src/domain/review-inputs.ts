// Inputs for reviewing a problem (story S09, ADR-0038). Nothing is stored; all is worked out from the links. The CLI and the screen use the same code. Strategy insights are in the priority inputs (priority.ts).
// Insight links with a reason are read as grounds. Those without a reason are insights not checked yet.
// No zod here (to keep zod out of the screen bundle)

import type { GoalLink, InsightLink, Problem } from './types';
import type { WeighInput } from './priority-inputs';

export interface ProblemReview {
  id: string;
  goals: GoalLink[]; // The goals it is bundled into, and why it stands in their way
  why: boolean; // Whether the why section of the body is written
  grounds: InsightLink[]; // Insight links with a reason (grounds). Reasons by the user first, by AI after
  loose: InsightLink[]; // Insight links without a reason
}

export type ReviewInput = Pick<WeighInput, 'goalLinks' | 'insightLinks'> & { problems: Pick<Problem, 'id' | 'why'>[] };

export function reviewProblems(m: ReviewInput): Map<string, ProblemReview> {
  const byTarget = new Map<string, InsightLink[]>();
  for (const l of m.insightLinks) (byTarget.get(l.to) ?? byTarget.set(l.to, []).get(l.to)!).push(l);
  const out = new Map<string, ProblemReview>();
  for (const p of m.problems) {
    const links = byTarget.get(p.id) ?? [];
    out.set(p.id, {
      id: p.id,
      goals: m.goalLinks.filter((l) => l.problem === p.id),
      why: !!p.why?.trim(),
      grounds: links.filter((l) => l.reason).sort((a, b) => Number(a.by === 'ai') - Number(b.by === 'ai')),
      loose: links.filter((l) => !l.reason),
    });
  }
  return out;
}
