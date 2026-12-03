// Looks up insight links (ADR-0034) from both the insight side and the target side. The CLI, the export and the screen use the same code.
// No zod here (to keep zod out of the screen bundle)

import type { InsightLink } from './types';
import type { InsightTo } from './vocab';

export interface InsightLinks {
  from(insight: string, to?: InsightTo): InsightLink[]; // What the insight supports (can be narrowed by the target model)
  to(target: string): InsightLink[]; // The insights that support the item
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
