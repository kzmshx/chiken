// Looks up insight links (ADR-0034) from both the insight side and the target side. The CLI, the export and the screen use the same code.
// No zod here (to keep zod out of the screen bundle)

import type { Insight, InsightLink } from './types';
import type { InsightTo } from './fixed-values';

// How a link is written in to: the item, or <goal or approach>#<n> for one of its end conditions (ADR-0093)
export const refOf = (l: Pick<InsightLink, 'to' | 'end'>) => (l.end ? `${l.to}#${l.end}` : l.to);

export interface InsightLinks {
  from(insight: string, to?: InsightTo): InsightLink[]; // What the insight supports (can be narrowed by the target model)
  to(target: string): InsightLink[]; // The insights that support the item, including those that support one of its end conditions
  ofEnd(owner: string, n: number): InsightLink[]; // The insights that support one end condition (ADR-0093)
  targets(insight: string, to?: InsightTo): string[]; // The items, once each (a link to an end condition gives its goal or approach)
  insights(target: string): string[]; // Once each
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
    ofEnd: (owner, n) => (byTarget.get(owner) ?? []).filter((l) => l.end === n),
    targets: (insight, to) => [...new Set(from(insight, to).map((l) => l.to))],
    insights: (target) => [...new Set((byTarget.get(target) ?? []).map((l) => l.insight))],
  };
}

// Insights that may say the same as a new one (the story of adding an insight). Only insights from other sources that support one of the same targets are compared.
// Two signals, because the same fact is often written in other words: a rare word both use (a name of a company, product or mechanism, used by few insights),
// or nearly the same sentence (Dice of Latin words and Japanese character pairs). Measured on a real data folder of 678 insights: a fact written twice in other
// words shared only a name (the sentences scored 0.10), while sentences at 0.35 or more were near copies; in English, unrelated sentences stay under 0.3. It only proposes; whether to merge is decided by whoever adds
export interface Overlap {
  id: string;
  text: string;
  to: string[]; // The targets both support
  words: string[]; // The rare words both use
  similarity: number; // Dice of the pieces (Latin words, character pairs of Japanese), 0 to 1
}

export const SAME = 0.35; // At or above this similarity, the sentences are near copies
const LIMIT = 3;
const norm = (t: string) => t.normalize('NFKC').toLowerCase();
// Latin words of 3 or more with a letter first, and katakana words of 3 or more. Numbers alone and kanji are left out (kanji words are mostly common nouns)
const WORD = /[a-z][a-z0-9_./-]*[a-z0-9]{2}|[\u30a1-\u30fa\u30fc]{3,}/g;
const wordsOf = (t: string) => new Set(norm(t).match(WORD) ?? []);
// The pieces two sentences are compared by: Latin words as they are, and pairs of characters in runs of other scripts (Japanese has no spaces between words)
const piecesOf = (t: string) => {
  const s = norm(t);
  const out = new Set(s.match(/[a-z0-9]+/g) ?? []);
  for (const run of s.match(/[^\s\p{P}\p{S}\x00-\x7f]+/gu) ?? []) {
    if (run.length === 1) out.add(run);
    for (let i = 0; i < run.length - 1; i++) out.add(run.slice(i, i + 2));
  }
  return out;
};
const dice = (a: Set<string>, b: Set<string>) => (a.size + b.size ? (2 * [...a].filter((x) => b.has(x)).length) / (a.size + b.size) : 0);

export function overlapsOf(text: string, source: string, targets: string[], insights: Pick<Insight, 'id' | 'source' | 'text'>[], links: InsightLinks): Overlap[] {
  if (!targets.length) return [];
  // A word is rare when few insights use it. The bar grows with the data folder (14 of about 700, about 2 %), and is at least 2
  const df = new Map<string, number>();
  for (const i of insights) for (const w of wordsOf(i.text)) df.set(w, (df.get(w) ?? 0) + 1);
  const rare = Math.max(2, Math.round(insights.length / 50));
  const weight = (ws: string[]) => ws.reduce((n, w) => n + 1 / ((df.get(w) ?? 0) + 1), 0);
  // Rarest first, so that the names lead when the words are shown
  const mine = [...wordsOf(text)].filter((w) => (df.get(w) ?? 0) + 1 <= rare).sort((a, b) => (df.get(a) ?? 0) - (df.get(b) ?? 0));
  const pieces = piecesOf(text);
  const want = new Set(targets);
  return insights
    .filter((i) => i.source !== source)
    .flatMap((i) => {
      const to = links.targets(i.id).filter((t) => want.has(t));
      if (!to.length) return [];
      const w = wordsOf(i.text);
      const words = mine.filter((x) => w.has(x));
      const similarity = Math.round(dice(pieces, piecesOf(i.text)) * 100) / 100;
      return words.length || similarity >= SAME ? [{ id: i.id, text: i.text, to, words, similarity }] : [];
    })
    .sort((a, b) => Number(b.similarity >= SAME) - Number(a.similarity >= SAME) || weight(b.words) - weight(a.words) || b.similarity - a.similarity || a.id.localeCompare(b.id))
    .slice(0, LIMIT);
}
