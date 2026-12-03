// The fixed values (ADR-0005). The data definition (src/domain/model.ts), the CLI and export (node/) and the screen (src/) use the same lists.
// Display names live in the catalog of each language (src/i18n/, ADR-0028), so the screen, the report and every export use the same words (ADR-0011).
// No zod here (to keep zod out of the screen bundle)

import type { VocabEntry, Vocab } from './types';

// The keys of the value lists (ADR-0005). The catalog of each language (src/i18n/) holds the display names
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

// Status (ADR-0015, ADR-0029). Only what a person decides is written. Actions and goals without it are ideas (idea),
// problems without it are open (open). A problem that no longer feels like one is resolved (resolved), and one no longer followed is archived (archived, ADR-0039). Approaches have no status and take it from the actions under them (src/domain/levels.ts)
export const ACTION_STATUS = ['idea', 'doing', 'done', 'dropped'] as const;
export const GOAL_STATUS = ACTION_STATUS;
export const PROBLEM_STATUS = ['open', 'resolved', 'archived'] as const;
export type ActionStatus = (typeof ACTION_STATUS)[number];
export type GoalStatus = ActionStatus;
export type ProblemStatus = (typeof PROBLEM_STATUS)[number];
// The kind of a goal (ADR-0029): improve (close the gap from now) or keep (hold a good state). An action with no problem between can sit only right under a keep goal
export const GOAL_KIND = ['improve', 'keep'] as const;
export type GoalKind = (typeof GOAL_KIND)[number];
// The size of an action (SP, ADR-0029). 1 SP is about 4 hours, 2 SP about 8 hours, 3 SP about 16 hours. Anything over 3 SP is split
export const SP = [1, 2, 3] as const;
export type Sp = (typeof SP)[number];
// Done and dropped actions and closed problems (resolved, archived) are shown faded (ADR-0015, ADR-0039)
export const closed = (status: string) => status === 'done' || status === 'dropped' || status === 'resolved' || status === 'archived';

// Origin and author
export const ORIGIN = ['self', 'ai'] as const;
export const AUTHOR = ['self', 'external', 'ai'] as const;
export const INSIGHT_KIND = ['fact', 'impression'] as const;
// The kind of an action, from lightest to deepest: study (gather what a decision needs) → try (a small move in one place) → change (change how the team or production works)
export const ACTION_KIND = ['study', 'try', 'change'] as const;
// The kinds of links
export const LINK_KIND = ['pre', 'ease', 'same'] as const;
export const ACTION_LINK_KIND = ['pre', 'alt'] as const;
export const SOURCE_LINK_KIND = ['refer', 'same'] as const;
// The target models of an insight link (ADR-0034). The meaning depends on the target: a reason behind a goal, a help for a problem, a basis for why an approach should work, a basis for an action
export const INSIGHT_TO = ['Goal', 'Problem', 'Approach', 'Action'] as const;
export type InsightTo = (typeof INSIGHT_TO)[number];

// Scene: the top-level division of the screen, switched on the top bar (ADR-0031). Stories (src/domain/stories.ts) point to the current screen with these values too
export const SCENES = ['home', 'plan', 'now', 'map', 'library'] as const;
export type Scene = (typeof SCENES)[number];
export type Origin = (typeof ORIGIN)[number];
export type Author = (typeof AUTHOR)[number];
export type InsightKind = (typeof INSIGHT_KIND)[number];
export type ActionKind = (typeof ACTION_KIND)[number];
export type LinkKind = (typeof LINK_KIND)[number];
export type ActionLinkKind = (typeof ACTION_LINK_KIND)[number];
export type SourceLinkKind = (typeof SOURCE_LINK_KIND)[number];

// The groups that order sources (src/screen/data/map.ts). Sessions of an event are split into firsthand ones and slides-only ones, notes by their type, others by medium (ADR-0005)
export type SourceGroup = 'firsthand' | 'slides' | 'talk' | 'research' | 'plan' | 'record' | 'article' | 'video' | 'podcast' | 'book' | 'paper' | 'doc' | 'interview' | 'meeting' | 'other';

// Whether the user heard, watched or read it (taken is not skimmed). Used by firsthand of an export
export const firsthand = (t?: string) => t !== 'skimmed';
// Looks up a value list. A value not in the list is kept and shown as is with the generic icon (the check reports it). other is the display name when there is no value (other of the catalog)
export const entryOf = (list: VocabEntry[], id: string | undefined, other: string): VocabEntry => list.find((e) => e.id === id) ?? { id: id ?? '', label: id || other, icon: OTHER_ICON };
// The name in the heading of a collection: the event type for events, otherwise the display name of the collection kind. Display names come from the catalog (eventType, other)
export const collectionLabel = (c: { eventType: Record<string, string>; other: string }, v: Vocab, kind: string, type?: string) => (type && c.eventType[type]) || entryOf(v.collection, kind, c.other).label;

// The section keys of a body (ADR-0013). The default headings come from the catalog (sections) of the lang of the data folder, and sections in chiken.yaml can change them per kind and key (ADR-0027)
export const SECTION_KEYS = {
  goal: ['state', 'unknown'],
  problem: ['now', 'concern', 'own', 'why'],
  approach: ['why'],
  action: ['verify', 'until', 'why', 'steps'],
} as const;
export type SectionKey<K extends keyof typeof SECTION_KEYS> = (typeof SECTION_KEYS)[K][number];
export type Headings = { [K in keyof typeof SECTION_KEYS]: Record<SectionKey<K>, string> };
