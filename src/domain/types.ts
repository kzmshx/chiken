// The types of the data: the knowledge base read from a data folder (KnowledgeBase) and the data handed to the screen (Payload).

import type { z } from 'zod';
import type * as S from './model';
import type { Flows } from '../screen/payload';
import type { Lang } from '../i18n';

export interface Photo {
  t: string; // The thumbnail shown in lists
  f: string; // The image shown when enlarged
}

// ---- Map (made from src/domain/model.ts. Change the shape in src/domain/model.ts) ----

export type Slide = z.infer<typeof S.Slide>;
export type Session = z.infer<typeof S.Session> & { photos?: Photo[] };
export type Origin = z.infer<typeof S.Origin>;
export type ActionKind = z.infer<typeof S.ActionKind>; // study, try, change (from lightest to deepest)
export type LinkKind = z.infer<typeof S.LinkKind>;
export type Author = z.infer<typeof S.Author>;
export type Context = z.infer<typeof S.Context>;
export type Area = z.infer<typeof S.Area>;
export type Milestone = z.infer<typeof S.Milestone>;
export type Goal = z.infer<typeof S.Goal>;
export type GoalLink = z.infer<typeof S.GoalLink>;
export type Problem = z.infer<typeof S.Problem>;
export type Approach = z.infer<typeof S.Approach>;
export type ApproachLink = z.infer<typeof S.ApproachLink>;
export type ProblemLink = z.infer<typeof S.ProblemLink>;
export type Source = z.infer<typeof S.Source>;
export type Insight = z.infer<typeof S.Insight>;
export type InsightLink = z.infer<typeof S.InsightLink>;
export type Action = z.infer<typeof S.Action>;
export type VocabEntry = z.infer<typeof S.VocabEntry>;
export type Vocab = z.infer<typeof S.Vocab>;
export type ActionLink = z.infer<typeof S.ActionLink>;
export type SourceLink = z.infer<typeof S.SourceLink>;
export type KnowledgeBase = Omit<z.infer<typeof S.KnowledgeBase>, 'sessions'> & {
  sessions: Session[];
  flow?: Flows; // The coordinates of the map diagrams. Added at build time
};

// ---- Summary (items drawn from the sessions, per collection) ----

export interface SummaryItem {
  name: string;
  sum: string;
  sessions: string[]; // The ids of the sessions the item came from
}

export interface SummaryTheme {
  name: string;
  sum: string;
  items: SummaryItem[];
}

export interface Summary {
  title: string;
  lead: string;
  themes: SummaryTheme[];
}

// The entry of the screen and its names (ADR-0031): what the home shows, and the names of the library and the map
export interface Front {
  home: 'cover' | 'summary'; // What the home shows. An export that starts from sources (start: sources) shows the collection covers, others the summary of the four scenes
  library: string; // The name of the library. The collection name in an export narrowed to one collection, otherwise "Library" (in the screen language)
  map: string; // The name of the map: problems of <context>
  context?: string; // The context name when all areas of the export belong to one context (src/export/payload.ts)
}

// Handed only in edit mode: the ID of a problem, action or source → its path relative to the data folder
export interface EditInfo {
  files: Record<string, string>;
}

// A collection in the range of the export (event, series, book). Each collection has its own summary
export interface CollectionInfo {
  id: string;
  name: string;
  kind: string; // The collection kind (event, series, book)
  type?: string; // The type of the event
  dates?: string[]; // The days it was held
  kindLabel: string;
  summary?: Summary;
}

export interface Payload {
  lang: Lang; // The language of the screen (ADR-0028). The lang of the export, or else the lang of chiken.yaml
  front: Front;
  edit?: EditInfo;
  collections: CollectionInfo[];
  title: string;
  map: KnowledgeBase;
}
