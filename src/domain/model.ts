// The domain model (ADR-0014). Describes with zod the shape of the knowledge base (KnowledgeBase) read from a data folder.
// From here come the value and shape checks of the rules (src/domain/rules.ts), the TypeScript types (src/domain/types.ts), the JSON Schema,
// and the domain model diagram and term table (tools/generate/docs.ts → docs/domain-model.md).
// In meta, title is the name shown in the diagram and tables, description explains it, and ref is what the field points to.
// The entity titles take their English word from the term table (src/domain/glossary.ts).
// hint describes the expected form in the error messages of the CLI and check (on values with a fixed form)

import { z } from 'zod';
import { DEFAULT_HEADINGS_EN, LANGS, VALUE_NAMES, ACTION_KIND, ACTION_LINK_KIND, ACTION_STATUS, QUESTION_STATUS, AUTHOR, COLOR, COLLECTION, GOAL_KIND, GOAL_STATUS, ICONS, INSIGHT_KIND, INSIGHT_TO, LINK_KIND, MEDIUM, NOTE_TYPE, ORIGIN, RISK, SOURCE_ROLE, PROBLEM_STATUS, SOURCE_LINK_KIND, TAKEN, LINEAGE_HOW } from './fixed-values';
import { TERMS } from './glossary';
import { END_PATTERN, ID_PATTERNS } from './ids';

// Descriptions go into the docs and the JSON Schema, so the display names are the English names of the values
const described = (o: Record<string, string>) => Object.entries(o).map(([k, v]) => `${v} (${k})`).join(', ');
const T = TERMS.things;
const V = TERMS.values;
// Fields kept as body sections take their title from the default English headings
const H = DEFAULT_HEADINGS_EN;

// ---- IDs and values ----
export const ContextId = z.string().regex(/^[a-z][a-z0-9]*$/).meta({ description: 'A lowercase letter, then lowercase letters and digits', hint: 'a lowercase letter, then lowercase letters and digits' });
export const AreaId = z.string().regex(/^[a-z]+$/).meta({ description: 'Lowercase letters only', hint: 'lowercase letters only' });
export const ProblemId = z.string().regex(ID_PATTERNS.problem).meta({ description: 'P and 2 or more digits', hint: 'P and 2 or more digits, e.g. P03' });
export const ActionId = z.string().regex(ID_PATTERNS.action).meta({ description: 'A and 3 or more digits', hint: 'A and 3 or more digits, e.g. A012' });
export const GoalId = z.string().regex(ID_PATTERNS.goal).meta({ description: 'G and 2 or more digits', hint: 'G and 2 or more digits, e.g. G01' });
// Told apart from the A and 3 digits of an action by its form
export const ApproachId = z.string().regex(ID_PATTERNS.approach).meta({ description: 'AP and 2 or more digits', hint: 'AP and 2 or more digits, e.g. AP01' });
export const QuestionId = z.string().regex(ID_PATTERNS.question).meta({ description: 'Q and 2 or more digits', hint: 'Q and 2 or more digits, e.g. Q01' });
// The ID of a milestone (a quarter, for example). Listed in milestones of chiken.yaml
// The ID of a ticket in another tool (INF-5768 in Backlog, for example) that an action stands for (ADR-0069). The part before the first hyphen picks the URL in tickets of chiken.yaml
export const TicketId = z.string().regex(/^[^\s,]+$/).meta({ description: 'The key of the ticket in the other tool, without spaces or commas (INF-5768, for example)', hint: 'the ticket key, e.g. INF-5768' });
export const MilestoneId = z.string().regex(/^[A-Za-z0-9][A-Za-z0-9-]*$/).meta({ description: 'Letters, digits and hyphens (2027Q1, for example)', hint: 'letters, digits and hyphens, e.g. 2027Q1' });
// The ID of a session is the ID of its source (collection/short name)
export const SessionId = z.string().regex(/^[a-z0-9][a-z0-9-]*(\/[a-z0-9][a-z0-9-]*)*$/).meta({ hint: '<collection>/<short name> in lowercase letters, digits and hyphens' });
export const SourceId = z.string();
export const InsightId = z.string();
// Groups: free names put on problems, actions, sources and insights. An export narrows by the groups it includes and excludes (ADR-0011)
export const Group = z.string().regex(/^[a-z0-9][a-z0-9-]*$/).meta({ description: 'Lowercase letters, digits and hyphens', hint: 'lowercase letters, digits and hyphens' });
const groups = z.array(Group).optional().meta({ title: V.groups.en });

// Origin: something the user feels (self) or an AI proposal (ai)
export const Origin = z.enum(ORIGIN).meta({ description: 'The user (self) or an AI proposal (ai)' });
export const Risk = z.enum(RISK).meta({ description: described(VALUE_NAMES.risk) });
export const LinkKind = z.enum(LINK_KIND).meta({ description: 'A prerequisite (pre), makes it easier (ease) or similar structure (same)' });
export const ActionKind = z.enum(ACTION_KIND).meta({ description: 'How deep it goes: study (makes material for a decision), try (a small move in one place) or change (changes how the team or production works)' });
export const Author = z.enum(AUTHOR).meta({ description: 'The user (self), an outside speaker, document or article (external), or an AI proposal (ai)' });
export const InsightKind = z.enum(INSIGHT_KIND).meta({ description: 'A fact (fact) or an impression (impression)' });
export const InsightTo = z.enum(INSIGHT_TO).meta({ description: 'Goal, Problem, Approach, Action or Question' });
export const LineageHow = z.enum(LINEAGE_HOW).meta({ description: described(VALUE_NAMES.lineageHow) });
export const SourceLinkKind = z.enum(SOURCE_LINK_KIND).meta({ description: 'Refers to (refer, has a direction) or the same topic (same, no direction)' });
export const ActionLinkKind = z.enum(ACTION_LINK_KIND).meta({ description: 'Needed first (pre). Alternatives are the options of a question (ADR-0053)' });
// Medium and collection kind have core values (held by chiken), and vocab in chiken.yaml can add more (ADR-0016)
export const ActionStatus = z.enum(ACTION_STATUS).meta({ description: described(VALUE_NAMES.actionStatus) });
export const ProblemStatus = z.enum(PROBLEM_STATUS).meta({ description: described(VALUE_NAMES.problemStatus) });
export const QuestionStatus = z.enum(QUESTION_STATUS).meta({ description: described(VALUE_NAMES.questionStatus) });
export const GoalStatus = z.enum(GOAL_STATUS).meta({ description: described(VALUE_NAMES.goalStatus) });
export const Color = z.enum(COLOR).meta({ description: described(VALUE_NAMES.color) });
export const GoalKind = z.enum(GOAL_KIND).meta({ description: 'Improve (improve, closes the gap with now) or keep (keep, holds a good state)' });
// The estimate (ADR-0029). 1 SP is about 4 hours, 2 SP about 8 hours and 3 SP about 16 hours
export const Sp = z.union([z.literal(1), z.literal(2), z.literal(3)]).meta({ description: '1, 2 or 3 (about 4, 8 or 16 hours)', hint: '1, 2 or 3 (about 4, 8 or 16 hours)' });
export const Hours = z.number().min(0).meta({ description: 'A number, 0 or more', hint: 'a number of hours, 0 or more' });
// The hours a week the team loses to a problem today (ADR-0071): one number, or a range from the lower to the upper estimate
export const Cost = z.union([Hours, z.tuple([Hours, Hours]).refine(([a, b]) => a <= b, 'the lower estimate comes first')]).meta({ description: 'Hours a week: a number, or a range [lower, upper]', hint: 'hours a week, a number or a range like 8-20' });
// The cost of a problem may also say that it loses no hours a week that can be counted, on purpose (none, ADR-0090): it is not a cost left to fill in
export const ProblemCost = z.union([Hours, z.tuple([Hours, Hours]).refine(([a, b]) => a <= b, 'the lower estimate comes first'), z.literal('none')]).meta({ description: 'Hours a week: a number, a range [lower, upper], or none when it loses no time that can be counted', hint: 'hours a week, a number or a range like 8-20, or none when no time can be counted' });
// SP the team can give in a milestone (ADR-0073): one number, or a range, since what members can give swings with interrupts
export const SpRange = z.union([z.number().min(0), z.tuple([z.number().min(0), z.number().min(0)]).refine(([a, b]) => a <= b, 'the lower estimate comes first')]).meta({ description: 'SP: a number, or a range [lower, upper]', hint: 'SP, a number or a range like 15-40' });
export const Day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine((x) => !Number.isNaN(Date.parse(x))).meta({ hint: 'YYYY-MM-DD' });
export const CoreMedium = z.enum(MEDIUM).meta({ description: described(VALUE_NAMES.medium) });
export const Medium = z.string().regex(/^[a-z][a-z0-9-]*$/).meta({ description: `A core medium (${Object.entries(VALUE_NAMES.medium).map(([k, v]) => `${v} ${k}`).join(', ')}) or one added in vocab of chiken.yaml`, hint: 'lowercase letters, digits and hyphens: a core medium or one added in vocab.medium of chiken.yaml' });
export const Taken = z.enum(TAKEN).meta({ description: described(VALUE_NAMES.taken) });
export const NoteType = z.enum(NOTE_TYPE).meta({ description: described(VALUE_NAMES.noteType) });
export const SourceRole = z.enum(SOURCE_ROLE).meta({ description: described(VALUE_NAMES.sourceRole) });
export const CoreCollectionKind = z.enum(COLLECTION).meta({ description: described(VALUE_NAMES.collection) });
export const CollectionKind = z.string().regex(/^[a-z][a-z0-9-]*$/).meta({ description: `A core collection kind (${Object.entries(VALUE_NAMES.collection).map(([k, v]) => `${v} ${k}`).join(', ')}) or one added in vocab of chiken.yaml`, hint: 'lowercase letters, digits and hyphens: a core collection kind or one added in vocab.collection of chiken.yaml' });
// Language (ADR-0028). The language the data folder is written in, and the language of the screen and the report
export const Lang = z.enum(LANGS).meta({ description: 'Japanese (ja) or English (en)' });
export const Icon = z.enum(ICONS).meta({ description: 'The icon of a value list entry (a Lucide name)' });
// Date and time (ADR-0016). An ISO 8601 date, or a date and time with an offset. Without a known time, write only the date, never a made-up time
export const At = z.string()
  .regex(/^\d{4}-\d{2}-\d{2}(T\d{2}:\d{2}(:\d{2})?(Z|[+-]\d{2}:\d{2}))?$/)
  .refine((x) => !Number.isNaN(Date.parse(x)))
  .meta({ description: 'YYYY-MM-DD, or a date and time with an offset, YYYY-MM-DDTHH:MM+09:00', hint: 'YYYY-MM-DD, or a date and time with an offset, YYYY-MM-DDTHH:MM+09:00' });

// ---- Entities ----

export const Context = z.object({
  id: ContextId,
  name: z.string().meta({ title: 'Name' }),
  sum: z.string().optional().meta({ title: 'Summary' }),
}).meta({ title: T.context.en, description: T.context.means });

export const Area = z.object({
  id: AreaId,
  name: z.string().meta({ title: 'Name' }),
  sum: z.string().meta({ title: 'Summary' }),
  context: ContextId.optional().meta({ title: T.context.en, ref: 'Context' }),
}).meta({ title: T.area.en, description: T.area.means });

export const Milestone = z.object({
  id: MilestoneId,
  start: Day.meta({ title: 'Start' }),
  end: Day.meta({ title: 'End' }),
  capacity: z.number().min(0).optional().meta({ title: V.capacity.en, description: 'The SP that can be used in the period. The budgets of goals are taken from it', hint: 'a number of SP, 0 or more' }),
  reserve: z.number().min(0).optional().meta({ title: V.reserve.en, description: V.reserve.means, hint: 'a number of SP, 0 or more' }),
  draft: z.boolean().optional().meta({ title: V.draft.en, description: V.draft.means }),
  reserveNote: z.string().optional().meta({ title: V.reserveNote.en, description: V.reserveNote.means }),
}).meta({ title: T.milestone.en, description: T.milestone.means });

// Where an item came from (ADR-0084). The ID may point to an item that no longer exists (a merged problem, a folded action)
const LineageEntry = z.object({ id: z.string().meta({ title: 'From' }), how: LineageHow.meta({ title: 'How' }), date: Day.meta({ title: 'Day' }) });
const lineage = z.array(LineageEntry).optional().meta({ title: V.lineage.en, description: V.lineage.means });

// An end condition of a goal or an approach (ADR-0085): a numbered item of its "done when" section
const End = z.object({ n: z.number().int().meta({ title: 'Number' }), text: z.string().meta({ title: 'Condition' }) });
const ends = z.array(End).optional().meta({ title: V.ends.en, description: V.ends.means });

export const Goal = z.object({
  id: GoalId,
  kind: GoalKind.meta({ title: 'Kind' }),
  origin: Origin.meta({ title: V.origin.en }),
  status: GoalStatus.meta({ title: V.status.en, description: 'Open (open) when not written; whether it is worked on now is read from the current milestone (ADR-0074)' }),
  name: z.string().meta({ title: 'Name' }),
  state: z.string().optional().meta({ title: H.goal.state }),
  until: z.string().optional().meta({ title: H.goal.until }),
  ends,
  budget: z.record(MilestoneId, z.number().min(0)).optional().meta({ title: V.budget.en, description: 'The SP planned for this goal in each milestone, taken from the capacity of the milestone. Not an estimate of what reaching the goal needs. Without it, the goal counts only the SP of your actions (ADR-0073)', ref: 'Milestone' }),
  color: Color.optional().meta({ title: V.color.en, description: 'The color of the goal on the screen (ADR-0055). Without it, the color of its ID' }),
  groups,
}).meta({ title: T.goal.en, description: T.goal.means });

export const Problem = z.object({
  id: ProblemId,
  area: AreaId.meta({ title: T.area.en, ref: 'Area' }),
  origin: Origin.meta({ title: V.origin.en }),
  status: ProblemStatus.meta({ title: V.status.en, description: 'Open (open) when not written' }),
  name: z.string().meta({ title: 'Name' }),
  now: z.array(z.string()).min(1).meta({ title: H.problem.now }),
  concern: z.array(z.string()).optional().meta({ title: H.problem.concern }),
  own: z.array(z.string()).optional().meta({ title: H.problem.own }),
  why: z.string().optional().meta({ title: H.problem.why }),
  found: SourceId.optional().meta({ title: TERMS.links.found.en, ref: 'Source' }),
  color: Color.optional().meta({ title: V.color.en, description: 'The color of the problem on the screen (ADR-0055). Without it, the color of its area' }),
  cost: ProblemCost.optional().meta({ title: V.cost.en, description: V.cost.means }),
  outsideCost: Cost.optional().meta({ title: V.outsideCost.en, description: V.outsideCost.means }),
  risk: Risk.optional().meta({ title: V.risk.en, description: V.risk.means }),
  lineage,
  groups,
}).meta({ title: T.problem.en, description: T.problem.means });

export const ProblemLink = z.object({
  up: ProblemId.meta({ title: 'Earlier problem', ref: 'Problem' }),
  down: ProblemId.meta({ title: 'Later problem', ref: 'Problem' }),
  kind: LinkKind.meta({ title: 'Kind' }),
  reason: z.string().meta({ title: 'Reason' }),
}).meta({ title: `${T.problem.en} link`, description: 'The order between problems. Links inferred by AI are treated as accepted too' });

export const GoalLink = z.object({
  goal: GoalId.meta({ title: T.goal.en, ref: 'Goal' }),
  problem: ProblemId.meta({ title: T.problem.en, ref: 'Problem' }),
  reason: z.string().meta({ title: 'Reason', description: 'Why the problem stands in the way of this goal' }),
  main: z.boolean().meta({ title: 'Main', description: 'The first of goals of the problem is the main goal. The others are "also"' }),
}).meta({ title: `${T.goal.en} link`, description: 'Bundles a problem into a goal. Written with a reason in goals of the problem' });

export const Slide = z.object({
  label: z.string().meta({ title: 'Label' }),
  host: z.string().meta({ title: 'Host' }),
  url: z.string().meta({ title: 'URL' }),
}).meta({ title: 'Slides', description: 'The published slides of a session (Speaker Deck and so on)' });

export const Session = z.object({
  id: SessionId,
  at: At.meta({ title: V.at.en }),
  day: z.number().int().min(1).meta({ title: 'Day', description: 'Counted from dates of the collection and the date and time (not stored)' }),
  time: z.string().regex(/^[0-9]{2}:[0-9]{2}$/).meta({ title: 'Time', description: 'The time of the date and time (not stored)', hint: 'HH:MM' }),
  name: z.string().meta({ title: 'Name' }),
  title: z.string().optional().meta({ title: 'Title' }),
  who: z.string().optional().meta({ title: 'Speaker' }),
  firsthand: z.boolean().meta({ title: V.firsthand.en, description: 'Whether it was taken as something other than slides or summary only (skimmed)' }),
  sum: z.string().optional().meta({ title: 'Summary' }),
  take: z.string().optional().meta({ title: 'Takeaway' }),
  points: z.array(z.string()).optional().meta({ title: 'Key points of the slides' }),
  slides: z.array(Slide).optional().meta({ title: 'Slides' }),
}).meta({ title: T.session.en, description: T.session.means });

export const Source = z.object({
  id: SourceId,
  session: SessionId.optional().meta({ title: T.session.en, ref: 'Session' }),
  label: z.string().meta({ title: 'Name' }),
  title: z.string().optional().meta({ title: 'Title' }),
  collection: z.string().optional().meta({ title: T.collection.en }),
  medium: Medium.optional().meta({ title: V.medium.en }),
  taken: Taken.optional().meta({ title: V.taken.en }),
  noteType: NoteType.optional().meta({ title: 'Note type' }),
  role: SourceRole.optional().meta({ title: V.role.en, description: 'strategy for a strategy source (the policy of the organization and so on, what problems and goals are chosen by). When its insights are linked to a problem, they count toward the strategy fit of the problem (ADR-0035)' }),
  at: At.optional().meta({ title: V.at.en, description: 'The date and time of the source itself (the start of a talk, the publication of an article)' }),
  takenAt: At.optional().meta({ title: V.takenAt.en, description: 'The same as the date and time when not written' }),
  sum: z.string().optional().meta({ title: 'Summary' }),
  points: z.array(z.string()).optional().meta({ title: 'Key points' }),
  links: z.array(Slide).optional().meta({ title: 'Links' }),
  url: z.string().optional().meta({ title: 'URL' }),
  cover: z.string().optional().meta({ title: 'Cover', description: 'The picture of the source (the og:image of an article, the thumbnail of a video), taken in when ingesting (ADR-0050). The file when read, its thumbnail in an export' }),
  images: z.array(z.string()).optional().meta({ title: 'Images', description: 'Pictures of the material itself (slides, pages of a document), in order, taken in when ingesting (ADR-0054). The files when read' }),
  body: z.string().optional().meta({ title: 'Body', description: 'The Markdown body of the note (without the title line and HTML comments)' }),
  action: ActionId.optional().meta({ title: 'Action of the result', description: 'Written in a note (record). The insights from trying it are shown as the result of the action', ref: 'Action' }),
  groups,
}).meta({ title: T.source.en, description: T.source.means });

export const Insight = z.object({
  id: InsightId,
  source: SourceId.meta({ title: T.source.en, ref: 'Source' }),
  text: z.string().meta({ title: 'Text' }),
  who: z.string().optional().meta({ title: 'Speaker' }),
  kind: InsightKind.meta({ title: 'Kind' }),
  author: Author.meta({ title: V.author.en }),
  verify: z.string().optional().meta({ title: 'What can be checked' }),
  scope: z.string().optional().meta({ title: 'Scope', description: 'The situation the insight held in (scale, shape of the organization, what was used). Lets a reader who uses it as grounds check whether it applies to them' }),
  cite: z.string().optional().meta({ title: 'Cite', description: 'Where in the source it is (a slide number, a time in a video, a section of an article). Lets a reader check it against the original' }),
  groups,
}).meta({ title: T.insight.en, description: T.insight.means });

export const Approach = z.object({
  id: ApproachId,
  origin: Origin.meta({ title: V.origin.en }),
  name: z.string().meta({ title: 'Name' }),
  why: z.string().optional().meta({ title: H.approach.why }),
  until: z.string().optional().meta({ title: H.approach.until }),
  ends,
  problem: ProblemId.meta({ title: 'Main problem', ref: 'Problem' }),
  also: z.array(ProblemId).optional().meta({ title: 'Also moves', ref: 'Problem' }),
  option: QuestionId.optional().meta({ title: TERMS.links.option.en, description: 'The question this approach is an option of (ADR-0053)', ref: 'Question' }),
  lineage,
  groups,
}).meta({ title: T.approach.en, description: T.approach.means });

export const ApproachLink = z.object({
  from: ApproachId.meta({ title: 'Earlier approach', ref: 'Approach' }),
  to: ApproachId.meta({ title: 'Later approach', ref: 'Approach' }),
  kind: ActionLinkKind.meta({ title: 'Kind' }),
  reason: z.string().meta({ title: 'Reason' }),
}).meta({ title: `${T.approach.en} link`, description: 'The same shape as an action link. Alternative ways are the options of a question (ADR-0053)' });

// A question (ADR-0053): what has to be decided or found out to go on. A choice (which way to take) or a fact (what is true).
// Not part of the tree of SP: it holds no SP and adds none to the levels above
export const Question = z.object({
  id: QuestionId,
  origin: Origin.meta({ title: V.origin.en }),
  status: QuestionStatus.meta({ title: V.status.en, description: 'Open (open) when not written' }),
  name: z.string().meta({ title: 'Name', description: 'The question as a sentence' }),
  goal: GoalId.optional().meta({ title: T.goal.en, description: 'The parent. Exactly one of a goal, a problem or an approach', ref: 'Goal' }),
  problem: ProblemId.optional().meta({ title: T.problem.en, description: 'The parent', ref: 'Problem' }),
  approach: ApproachId.optional().meta({ title: T.approach.en, description: 'The parent', ref: 'Approach' }),
  chosen: z.array(z.union([ApproachId, ActionId])).optional().meta({ title: TERMS.links.chosen.en, description: 'The options chosen, written only on a settled question that was a choice. One or more', ref: 'Action' }),
  statusQuo: z.string().optional().meta({ title: 'Status quo', description: 'Keeping things as they are, as one of the options: what staying as is means (ADR-0090). It counts as an option, so one option and the status quo make a choice' }),
  criteria: z.string().optional().meta({ title: H.question.criteria }),
  answer: z.string().optional().meta({ title: H.question.answer }),
  groups,
}).meta({ title: T.question.en, description: T.question.means });

export const QuestionLink = z.object({
  from: z.union([ActionId, QuestionId]).meta({ title: 'Needed first', description: 'An action or a question to finish before deciding', ref: 'Action' }),
  to: QuestionId.meta({ title: T.question.en, ref: 'Question' }),
  kind: ActionLinkKind.meta({ title: 'Kind' }),
  reason: z.string().meta({ title: 'Reason' }),
}).meta({ title: `${T.question.en} link`, description: 'What has to be finished before a question can be decided. Written in needs of the question' });

// An action or an approach that waits for a question (ADR-0081): it cannot start while the question is open, and every action under a waiting approach waits too.
// A settled or dropped question no longer holds it. Held apart from action and approach links, whose two ends are both actions or both approaches
export const QuestionWait = z.object({
  from: QuestionId.meta({ title: 'Question waited for', ref: 'Question' }),
  to: z.union([ActionId, ApproachId]).meta({ title: 'Waiting action or approach', description: 'An action, or an approach whose actions all wait', ref: 'Action' }),
  kind: ActionLinkKind.meta({ title: 'Kind' }),
  reason: z.string().meta({ title: 'Reason' }),
}).meta({ title: `${T.question.en} wait`, description: 'An action or an approach that cannot start until a question is settled. Written in needs of the action or approach (ADR-0081)' });

export const Action = z.object({
  id: ActionId,
  kind: ActionKind.meta({ title: 'Kind' }),
  origin: Origin.meta({ title: V.origin.en }),
  status: ActionStatus.meta({ title: V.status.en, description: 'Idea (idea) when not written' }),
  name: z.string().meta({ title: 'Name' }),
  why: z.string().optional().meta({ title: H.action.why }),
  problem: ProblemId.optional().meta({ title: 'Main problem', description: 'The main parent. Exactly one of a problem, an approach or a goal (keep goals only)', ref: 'Problem' }),
  approach: ApproachId.optional().meta({ title: T.approach.en, description: 'The main parent', ref: 'Approach' }),
  goal: GoalId.optional().meta({ title: T.goal.en, description: 'The main parent. Keep goals only', ref: 'Goal' }),
  also: z.array(ProblemId).optional().meta({ title: 'Also moves', ref: 'Problem' }),
  option: QuestionId.optional().meta({ title: TERMS.links.option.en, description: 'The question this action is an option of (ADR-0053)', ref: 'Question' }),
  sp: Sp.optional().meta({ title: 'SP estimate' }),
  milestone: MilestoneId.optional().meta({ title: T.milestone.en, ref: 'Milestone' }),
  tickets: z.array(TicketId).optional().meta({ title: 'Tickets', description: 'The tickets in another tool (such as Backlog) this action stands for (ADR-0069). Only the IDs: their status is read from that tool' }),
  due: Day.optional().meta({ title: V.due.en, description: V.due.means }),
  verify: z.string().optional().meta({ title: H.action.verify }),
  until: z.string().optional().meta({ title: H.action.until }),
  lineage,
  groups,
  doc: z.string().optional().meta({ title: 'Details' }),
}).meta({ title: T.action.en, description: T.action.means });

// Which end condition an action or an approach moves (ADR-0085). Written in serves of the action or approach
export const ServeLink = z.object({
  from: z.union([ActionId, ApproachId]).meta({ title: 'Action or approach', ref: 'Action' }),
  to: z.string().regex(END_PATTERN).meta({ title: 'End condition', description: '<goal or approach>#<n>', hint: '<goal or approach>#<n>, e.g. G04#1' }),
  reason: z.string().optional().meta({ title: 'Reason' }),
}).meta({ title: V.serves.en, description: V.serves.means });

export const InsightLink = z.object({
  insight: InsightId.meta({ title: T.insight.en, ref: 'Insight' }),
  to: z.string().meta({ title: 'To', description: 'The ID of a goal, problem, approach, action or question' }),
  toEntity: InsightTo.meta({ title: 'Model at the other end', description: 'Set when reading, from which model the ID at the other end belongs to. The screen and the report read this, not the form of the ID' }),
  end: z.number().int().positive().optional().meta({ title: 'End condition', description: 'Set when the insight supports one end condition of the goal or approach at the other end (written as <goal or approach>#<n> in to): its number. The insight still counts among the grounds of the goal or approach (ADR-0093)' }),
  reason: z.string().optional().meta({ title: 'Reason', description: 'Why this insight supports the other end' }),
  by: z.literal('ai').optional().meta({ title: TERMS.links.reasonBy.en, description: 'ai for a reason written by AI. Goes away when the user rewrites it (ADR-0038)' }),
}).meta({ title: TERMS.links.insightLink.en, description: TERMS.links.insightLink.means });

export const ActionLink = z.object({
  from: ActionId.meta({ title: 'Earlier action', ref: 'Action' }),
  to: ActionId.meta({ title: 'Later action', ref: 'Action' }),
  kind: ActionLinkKind.meta({ title: 'Kind' }),
  reason: z.string().meta({ title: 'Reason' }),
}).meta({ title: `${T.action.en} link`, description: 'The order of the work. Held apart from problem links' });

export const SourceLink = z.object({
  from: SourceId.meta({ title: 'Referring source', ref: 'Source' }),
  to: SourceId.meta({ title: 'Referred source', ref: 'Source' }),
  kind: SourceLinkKind.meta({ title: 'Kind' }),
  reason: z.string().optional().meta({ title: 'Reason' }),
}).meta({ title: TERMS.links.sourceLink.en, description: TERMS.links.sourceLink.means });

export const VocabEntry = z.object({
  id: z.string().regex(/^[a-z][a-z0-9-]*$/).meta({ title: 'ID', description: 'The value written in notes. Never changed' }),
  label: z.string().meta({ title: 'Display name' }),
  icon: Icon.optional().meta({ title: 'Icon' }),
  base: z.string().optional().meta({ title: 'Base value', description: 'The core value whose behavior (fields it can use, whether it becomes a session, its section in the order) it inherits' }),
}).meta({ title: 'Value', description: 'A value of medium or collection kind. The core values and those added in vocab of chiken.yaml' });
export const Vocab = z.object({
  medium: z.array(VocabEntry),
  collection: z.array(VocabEntry),
}).meta({ title: V.vocab.en, description: 'The core values first, then the added values in the order written' });

export const KnowledgeBase = z.object({
  title: z.string(),
  lead: z.string(),
  contexts: z.array(Context),
  areas: z.array(Area),
  milestones: z.array(Milestone),
  ticketUrls: z.record(z.string(), z.string()).meta({ description: 'The URL of a ticket for each prefix of its ID (the part before the first hyphen), with {id} standing for the ID (tickets in chiken.yaml, ADR-0069)' }),
  goals: z.array(Goal),
  goalLinks: z.array(GoalLink),
  problems: z.array(Problem),
  problemLinks: z.array(ProblemLink),
  approaches: z.array(Approach),
  approachLinks: z.array(ApproachLink),
  sessions: z.array(Session),
  sources: z.array(Source),
  insights: z.array(Insight),
  insightLinks: z.array(InsightLink),
  actions: z.array(Action),
  actionLinks: z.array(ActionLink),
  questions: z.array(Question),
  questionLinks: z.array(QuestionLink),
  questionWaits: z.array(QuestionWait),
  serveLinks: z.array(ServeLink),
  sourceLinks: z.array(SourceLink),
  vocab: Vocab,
}).meta({ title: T.knowledgeBase.en, description: T.knowledgeBase.means });

// What goes into the diagram and tables (in this order)
export const ENTITIES = { Context, Area, Milestone, Goal, GoalLink, Problem, ProblemLink, Approach, ApproachLink, Question, QuestionLink, QuestionWait, ServeLink, Session, Slide, Source, Insight, InsightLink, Action, ActionLink, SourceLink, VocabEntry } as const;
