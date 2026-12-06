// The kinds of items and the shape of their IDs. Every place that tells a kind from an ID, or numbers a new item, reads it here.
// Goals, problems, approaches, actions and questions are notes of their own with a numbered ID: a prefix and a number of at least so many digits.
// An end condition of a goal or an approach is pointed to as <goal or approach>#<n> (G04#1, AP08#2; ADR-0085).
// This goes into the screen bundle, so it does not import zod

// The levels of the tree (ADR-0029)
export type Level = 'goal' | 'problem' | 'approach' | 'action';
// The items kept as notes of their own: the levels and questions (ADR-0053)
export type NoteKind = Level | 'question';
// Every item an ID points to
export type ItemKind = NoteKind | 'source' | 'insight';

// The prefix and the least digits of each numbered ID. The A of an action and the AP of an approach share a first letter: tell them apart by the whole form
export const ID_FORMS: Record<NoteKind, { prefix: string; digits: number }> = {
  goal: { prefix: 'G', digits: 2 },
  problem: { prefix: 'P', digits: 2 },
  approach: { prefix: 'AP', digits: 2 },
  action: { prefix: 'A', digits: 3 },
  question: { prefix: 'Q', digits: 2 },
};
const NOTE_KINDS = Object.keys(ID_FORMS) as NoteKind[];
const idSource = (k: NoteKind) => `${ID_FORMS[k].prefix}[0-9]{${ID_FORMS[k].digits},}`;
export const ID_PATTERNS = Object.fromEntries(NOTE_KINDS.map((k) => [k, new RegExp(`^${idSource(k)}$`)])) as Record<NoteKind, RegExp>;

// The kind of a numbered ID from its form
export const noteKindOf = (id: string): NoteKind | undefined => NOTE_KINDS.find((k) => ID_PATTERNS[k].test(id));
export const isQuestionId = (id: string) => ID_PATTERNS.question.test(id);
// The level from the form of an ID (a question is not a level)
export function levelOf(id: string): Level | undefined {
  const k = noteKindOf(id);
  return k === 'question' ? undefined : k;
}
// The ID of a new item of the kind after the highest number in use
export const idOf = (k: NoteKind, n: number) => `${ID_FORMS[k].prefix}${String(n).padStart(ID_FORMS[k].digits, '0')}`;
export const numberOf = (k: NoteKind, id: string) => Number(id.slice(ID_FORMS[k].prefix.length));

// An end condition, <goal or approach>#<n>. END_REF captures the owner and the number
const endOwner = `(?:${idSource('goal')}|${idSource('approach')})`;
export const END_PATTERN = new RegExp(`^${endOwner}#[0-9]+$`);
export const END_REF = new RegExp(`^(${endOwner})#([0-9]+)$`);
// What an insight supports, in the --to of insight add: a numbered ID or an end condition, as source text to build a larger pattern from
export const TARGET_SOURCE = `${NOTE_KINDS.map(idSource).join('|')}|${endOwner}#[0-9]+`;
