// The types of the knowledge base (KnowledgeBase). The data handed to the screen (Payload) is in src/screen/payload.ts.

import type { z } from 'zod';
import type * as S from './model';

export interface Photo {
  t: string; // The thumbnail shown in lists
  f: string; // The image shown when enlarged
}

// ---- Knowledge base (made from src/domain/model.ts. Change the shape in src/domain/model.ts) ----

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
export type Question = z.infer<typeof S.Question>;
export type QuestionLink = z.infer<typeof S.QuestionLink>;
export type QuestionWait = z.infer<typeof S.QuestionWait>;
export type ProblemLink = z.infer<typeof S.ProblemLink>;
export type Source = z.infer<typeof S.Source> & { pictures?: Photo[] }; // pictures: the images as thumbnails and large views in an export (ADR-0054)
export type Insight = z.infer<typeof S.Insight>;
export type InsightLink = z.infer<typeof S.InsightLink>;
export type Action = z.infer<typeof S.Action>;
export type VocabEntry = z.infer<typeof S.VocabEntry>;
export type Vocab = z.infer<typeof S.Vocab>;
export type ActionLink = z.infer<typeof S.ActionLink>;
export type SourceLink = z.infer<typeof S.SourceLink>;
export type KnowledgeBase = Omit<z.infer<typeof S.KnowledgeBase>, 'sessions' | 'sources'> & {
  sessions: Session[];
  sources: Source[];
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
export type Lineage = NonNullable<Problem['lineage']>;
export type ServeLink = z.infer<typeof S.ServeLink>;
