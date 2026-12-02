// 知見のつながり（ADR-0034）を、知見の側と行き先の側の両方から引く。CLI・書き出し・画面が同じものを使う。
// ここは zod を読まない（画面の bundle に zod を入れないため）

import type { InsightLink } from './types';
import type { InsightTo } from './vocab';

export interface InsightLinks {
  from(insight: string, to?: InsightTo): InsightLink[]; // その知見が支えるもの（行き先のモデルで絞れる）
  to(target: string): InsightLink[]; // その項目を支える知見
  targets(insight: string, to?: InsightTo): string[];
  insights(target: string): string[];
}

export function indexInsightLinks(links: InsightLink[]): InsightLinks {
  const byInsight = new Map<string, InsightLink[]>();
  const byTarget = new Map<string, InsightLink[]>();
  for (const l of links) {
    (byInsight.get(l.insight) ?? byInsight.set(l.insight, []).get(l.insight)!).push(l);
    (byTarget.get(l.to) ?? byTarget.set(l.to, []).get(l.to)!).push(l);
  }
  const from = (insight: string, to?: InsightTo) => (byInsight.get(insight) ?? []).filter((l) => !to || l.toEntity === to);
  return {
    from,
    to: (target) => byTarget.get(target) ?? [],
    targets: (insight, to) => from(insight, to).map((l) => l.to),
    insights: (target) => (byTarget.get(target) ?? []).map((l) => l.insight),
  };
}
