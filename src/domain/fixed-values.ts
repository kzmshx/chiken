// The fixed values (ADR-0005). The domain model (src/domain/model.ts), the CLI, the exports and the screen use the same lists.
// Their English names live here (VALUE_NAMES), and the catalog of each language (src/i18n/, ADR-0028) holds the display names, so the screen, the report and every export use the same words (ADR-0011).
// No zod here (to keep zod out of the screen bundle)

import type { VocabEntry, Vocab } from './types';

// The keys of the value lists (ADR-0005). Their English names are VALUE_NAMES below
// Medium: what kind of thing one source is
export const MEDIUM = ['talk', 'article', 'video', 'podcast', 'book', 'paper', 'doc', 'note', 'interview', 'meeting'] as const;
// Taken: how the user took it. Anything but skimmed (slides or summary only) is firsthand. firsthand of an export can leave out skimmed
export const TAKEN = ['live', 'watched', 'read', 'skimmed'] as const;
// Collection: a folder that groups sources (kind of _index.md)
export const COLLECTION = ['event', 'series', 'book'] as const;
// The type of a note
export const NOTE_TYPE = ['research', 'plan', 'record'] as const;
export type Medium = (typeof MEDIUM)[number];
export type Taken = (typeof TAKEN)[number];
export type CollectionKind = (typeof COLLECTION)[number];
export type NoteType = (typeof NOTE_TYPE)[number];
// The role of a source. Sets strategy sources (such as the policy of the organization, the basis for choosing problems and goals) apart from other sources (ADR-0035)
export const SOURCE_ROLE = ['strategy'] as const;
export type SourceRole = (typeof SOURCE_ROLE)[number];

// The icons a value list can use (Lucide names). icon in vocab of chiken.yaml is chosen from here.
// To keep the screen bundle small, only these icons go in, not all of them
export const ICONS = [
  'presentation', 'file-text', 'video', 'podcast', 'book', 'graduation-cap', 'files', 'notebook-pen', 'messages-square', 'users',
  'mic', 'monitor-play', 'newspaper', 'scroll-text', 'calendar', 'library', 'layers', 'wrench', 'flask-conical', 'lightbulb',
  'globe', 'mail', 'image', 'code', 'circle-help',
] as const;
export type Icon = (typeof ICONS)[number];
// The icons of the core values. A value not in vocab (other) gets circle-help
export const MEDIUM_ICON: Record<Medium, Icon> = {
  talk: 'presentation', article: 'file-text', video: 'video', podcast: 'podcast', book: 'book', paper: 'graduation-cap',
  doc: 'files', note: 'notebook-pen', interview: 'messages-square', meeting: 'users',
};
export const COLLECTION_ICON: Record<CollectionKind, Icon> = { event: 'calendar', series: 'layers', book: 'library' };
export const OTHER_ICON: Icon = 'circle-help';

// Status (ADR-0015, ADR-0029). Only what a person decides is written. Actions without it are ideas (idea),
// problems and goals without it are open (open). A goal is done or dropped; whether it is worked on now is read from the current milestone, not written (ADR-0074). A problem that no longer feels like one is resolved (resolved), and one no longer followed is archived (archived, ADR-0039). Approaches have no status and take it from the actions under them (src/domain/levels.ts)
export const ACTION_STATUS = ['idea', 'doing', 'done', 'dropped'] as const;
export const GOAL_STATUS = ['open', 'done', 'dropped'] as const;
export const PROBLEM_STATUS = ['open', 'resolved', 'archived'] as const;
export type ActionStatus = (typeof ACTION_STATUS)[number];
export type GoalStatus = (typeof GOAL_STATUS)[number];
export type ProblemStatus = (typeof PROBLEM_STATUS)[number];
// The status of a question (ADR-0053): open (not decided yet), settled (decided or found out) or dropped (no longer asked). Without it, open
export const QUESTION_STATUS = ['open', 'settled', 'dropped'] as const;
export type QuestionStatus = (typeof QUESTION_STATUS)[number];
// The kind of a goal (ADR-0029): improve (close the gap from now) or keep (hold a good state). An action with no problem between can sit only right under a keep goal
export const GOAL_KIND = ['improve', 'keep'] as const;
export type GoalKind = (typeof GOAL_KIND)[number];
// The colors a goal or a problem can take (ADR-0055), in the order of the palette of the screen (--s1 to --s9). Without one, a goal takes the color of its ID and a problem that of its area
export const COLOR = ['blue', 'orange', 'teal', 'amber', 'pink', 'green', 'violet', 'red', 'brown'] as const;
export type Color = (typeof COLOR)[number];
// The palette index of a goal: its color, else the number in its ID (G01 is the first), so renaming it keeps its color and goals next to each other differ
export const goalColorIndex = (g: { id: string; color?: Color }): number => {
  if (g.color) return COLOR.indexOf(g.color);
  const n = Number(/\d+/.exec(g.id)?.[0] ?? NaN);
  if (Number.isFinite(n) && n > 0) return (n - 1) % COLOR.length;
  return [...g.id].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7) % COLOR.length;
};
// The size of an action (SP, ADR-0029). 1 SP is about 4 hours, 2 SP about 8 hours, 3 SP about 16 hours. Anything over 3 SP is split
export const SP = [1, 2, 3] as const;
export type Sp = (typeof SP)[number];
// The hours an SP stands for (ADR-0029), used to set the SP spent against the hours a goal returns (ADR-0071)
export const SP_HOURS: Record<Sp, number> = { 1: 4, 2: 8, 3: 16 };
// Done and dropped actions and closed problems (resolved, archived) are shown faded (ADR-0015, ADR-0039)
export const closed = (status: string) => status === 'done' || status === 'dropped' || status === 'resolved' || status === 'archived';

// Origin and author
export const ORIGIN = ['self', 'ai'] as const;
export const AUTHOR = ['self', 'external', 'ai'] as const;
// How bad the incidents a problem lets happen are (ADR-0073), kept apart from the hours it loses
export const RISK = ['high', 'medium', 'low'] as const;
export const INSIGHT_KIND = ['fact', 'impression'] as const;
// The kind of an action, from lightest to deepest: study (gather what a decision needs) → try (a small move in one place) → change (change how the team or production works)
export const ACTION_KIND = ['study', 'try', 'change'] as const;
// The kinds of links
export const LINK_KIND = ['pre', 'ease', 'same'] as const;
// Only needed first (pre). Either one (alt) was folded into the options of a question in format 9 (ADR-0053)
export const ACTION_LINK_KIND = ['pre'] as const;
export const SOURCE_LINK_KIND = ['refer', 'same'] as const;
// How an item came from another (ADR-0084): split off it, merged from it, folded into it, or promoted from it
export const LINEAGE_HOW = ['split', 'merge', 'fold', 'promote'] as const;
// The target models of an insight link (ADR-0034). The meaning depends on the target: a reason behind a goal, a help for a problem, a basis for why an approach should work, a basis for an action,
// grounds for settling a question (ADR-0053)
export const INSIGHT_TO = ['Goal', 'Problem', 'Approach', 'Action', 'Question'] as const;
export type InsightTo = (typeof INSIGHT_TO)[number];

// Scene: the top-level division of the screen, switched on the top bar (ADR-0031). Stories (src/domain/stories.ts) point to the current screen with these values too
export const SCENES = ['home', 'plan', 'now', 'map', 'library'] as const;
export type Scene = (typeof SCENES)[number];
export type Origin = (typeof ORIGIN)[number];
export type Risk = (typeof RISK)[number];
export type Author = (typeof AUTHOR)[number];
export type InsightKind = (typeof INSIGHT_KIND)[number];
export type ActionKind = (typeof ACTION_KIND)[number];
export type LinkKind = (typeof LINK_KIND)[number];
export type ActionLinkKind = (typeof ACTION_LINK_KIND)[number];
export type SourceLinkKind = (typeof SOURCE_LINK_KIND)[number];
export type LineageHow = (typeof LINEAGE_HOW)[number];

// The groups that order sources (src/screen/data/map.ts). Sessions of an event are split into firsthand ones and slides-only ones, notes by their type, others by medium (ADR-0005)
export type SourceGroup = 'firsthand' | 'slides' | 'talk' | 'research' | 'plan' | 'record' | 'article' | 'video' | 'podcast' | 'book' | 'paper' | 'doc' | 'interview' | 'meeting' | 'other';

// Whether the user heard, watched or read it (taken is not skimmed). Used by firsthand of an export
export const firsthand = (t?: string) => t !== 'skimmed';
// Looks up a value list. A value not in the list is kept and shown as is with the generic icon (the check reports it). other is the display name when there is no value (other of the catalog)
export const entryOf = (list: VocabEntry[], id: string | undefined, other: string): VocabEntry => list.find((e) => e.id === id) ?? { id: id ?? '', label: id || other, icon: OTHER_ICON };
// The core value a value of a value list inherits its behavior from (base)
export const baseOf = (entries: VocabEntry[], id: string | undefined) => entries.find((e) => e.id === id)?.base;
// The name in the heading of a collection: the event type for events, otherwise the display name of the collection kind. Display names come from the catalog (eventType, other)
export const collectionLabel = (c: { eventType: Record<string, string>; other: string }, v: Vocab, kind: string, type?: string) => (type && c.eventType[type]) || entryOf(v.collection, kind, c.other).label;

// The section keys of a body (ADR-0013). The default headings come from DEFAULT_HEADINGS_EN and the catalog of the lang of the data folder, and sections in chiken.yaml can change them per kind and key (ADR-0027)
export const SECTION_KEYS = {
  goal: ['state', 'until'],
  problem: ['now', 'concern', 'own', 'why'],
  approach: ['why', 'until'],
  // change is the heading of verify on an action of kind change: one section, its words follow the kind (ADR-0086)
  action: ['verify', 'until', 'why', 'steps', 'change'],
  question: ['criteria', 'answer'],
} as const;
export type SectionKey<K extends keyof typeof SECTION_KEYS> = (typeof SECTION_KEYS)[K][number];
export type Headings = { [K in keyof typeof SECTION_KEYS]: Record<SectionKey<K>, string> };

// ---- Languages and the English words of the values ----

// The languages a data folder, an export and the screen can be in (ADR-0028). The first is the default
export const LANGS = ['ja', 'en'] as const;
export type Lang = (typeof LANGS)[number];

type Labels<K extends string> = Record<K, string>;
// The English names of the fixed values. The docs, the JSON Schema and the English catalog use them; the Japanese catalog (src/i18n/ja.ts) translates them
export const VALUE_NAMES = {
  medium: {
    talk: 'Talk', article: 'Article', video: 'Video', podcast: 'Podcast', book: 'Book', paper: 'Paper', doc: 'Internal doc', note: 'Note', interview: 'Interview', meeting: 'Meeting',
  } satisfies Labels<Medium>,
  taken: { live: 'Heard live', watched: 'Watched a recording', read: 'Read in full', skimmed: 'Slides or summary only' } satisfies Labels<Taken>,
  collection: { event: 'Event', series: 'Series', book: 'Book' } satisfies Labels<CollectionKind>,
  noteType: { research: 'Research', plan: 'Plan', record: 'Record' } satisfies Labels<NoteType>,
  sourceRole: { strategy: 'Strategy' } satisfies Labels<SourceRole>,
  actionStatus: { idea: 'Idea', doing: 'In progress', done: 'Done', dropped: 'Dropped' } satisfies Labels<ActionStatus>,
  problemStatus: { open: 'Open', resolved: 'Resolved', archived: 'Archived' } satisfies Labels<ProblemStatus>,
  questionStatus: { open: 'Open', settled: 'Settled', dropped: 'Dropped' } satisfies Labels<QuestionStatus>,
  goalStatus: { open: 'Open', done: 'Achieved', dropped: 'Dropped' } satisfies Labels<GoalStatus>,
  goalKind: { improve: 'Improve', keep: 'Keep' } satisfies Labels<GoalKind>,
  color: { blue: 'Blue', orange: 'Orange', teal: 'Teal', amber: 'Amber', pink: 'Pink', green: 'Green', violet: 'Violet', red: 'Red', brown: 'Brown' } satisfies Labels<Color>,
  origin: { self: 'Mine', ai: 'AI suggestion' } satisfies Labels<Origin>,
  risk: { high: 'High', medium: 'Medium', low: 'Low' } satisfies Labels<Risk>,
  author: { self: 'Me', external: 'Speaker or source', ai: 'AI suggestion' } satisfies Labels<Author>,
  insightKind: { fact: 'Fact', impression: 'Impression' } satisfies Labels<InsightKind>,
  actionKind: { study: 'Study', try: 'Try', change: 'Change' } satisfies Labels<ActionKind>,
  linkKind: { pre: 'Prerequisite', ease: 'Makes it easier', same: 'Similar structure' } satisfies Labels<LinkKind>,
  actionLinkKind: { pre: 'Needed first' } satisfies Labels<ActionLinkKind>,
  sourceLinkKind: { refer: 'Refers to', same: 'Same topic' } satisfies Labels<SourceLinkKind>,
  lineageHow: { split: 'Split off', merge: 'Merged from', fold: 'Folded in', promote: 'Promoted from' } satisfies Labels<LineageHow>,
};
// The default English headings of the body sections (ADR-0013). The Japanese catalog translates them, and sections in chiken.yaml can change them
export const DEFAULT_HEADINGS_EN = {
  goal: { state: 'Target state', until: 'Done when' } satisfies Labels<SectionKey<'goal'>>,
  approach: { why: 'Why it may work', until: 'Done when' } satisfies Labels<SectionKey<'approach'>>,
  problem: { now: 'Now', concern: 'Concerns', own: 'My view', why: 'Why it is a problem' } satisfies Labels<SectionKey<'problem'>>,
  action: { verify: 'What to verify', until: 'Done when', why: 'Why it may work', steps: 'Steps', change: 'What to change' } satisfies Labels<SectionKey<'action'>>,
  question: { criteria: 'Criteria', answer: 'Answer' } satisfies Labels<SectionKey<'question'>>,
} satisfies Headings;

// The heading of the content of an action follows its kind (ADR-0086): what to change for change, what to verify for study and try
export const contentKey = (kind: string | undefined) => (kind === 'change' ? 'change' : 'verify') as 'change' | 'verify';
