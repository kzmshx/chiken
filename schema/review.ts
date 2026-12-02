// 課題のレビューの材料（ストーリー S09、ADR-0038）。どれも保存せず、つながりから出す。CLI と画面が同じものを使う。構想の知見は優先の材料（priority.ts）が持つ。
// 理由のある知見のつながりを「手がかり」と読む。理由のないものは、まだ確かめていない知見。
// ここは zod を読まない（画面の bundle に zod を入れないため）

import type { GoalLink, InsightLink, Problem } from './types';
import type { WeighInput } from './priority';

export interface ProblemReview {
  id: string;
  goals: GoalLink[]; // 束ねた Goal と、障壁である理由
  why: boolean; // 課題と見た理由（本文の節）があるか
  grounds: InsightLink[]; // 理由のある知見のつながり（手がかり）。本人の理由が先、AI の理由が後
  loose: InsightLink[]; // 理由のない知見のつながり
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
