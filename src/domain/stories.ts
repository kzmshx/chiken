// Stories: when a user looks at which levels and links to decide what (ADR-0033). A guide for features and screens.
// One story is one deciding task. They are listed in the order of deciding.
//
// The words come from the domain model (src/domain/model.ts).
// - What is seen, the inputs to the decision and so on are written as names of ENTITIES ('Problem') or their fields ('Action.sp'). Renaming in the model makes them type errors
// - Domain words in the prose (name, when) are embedded as {Problem}. When written to the docs, they are replaced with the display name of the model (Problem)
// - pnpm arch stops when a synonym (SYNONYMS) appears in the prose
// The repository is public, so write in general terms. No internal policies or specific problems.
//
// tools/check/architecture.ts checks them and writes docs/stories.md.

import type { z } from 'zod';
import type { ENTITIES } from './model';
import type { Scene } from './fixed-values';

export type Entity = keyof typeof ENTITIES;
type FieldOf<E extends Entity> = keyof z.infer<(typeof ENTITIES)[E]> & string;
// A thing ('Problem') or one of its fields ('Action.sp')
export type Ref = Entity | { [E in Entity]: `${E}.${FieldOf<E>}` }[Entity];

export interface Story {
  id: string; // S and 2 digits
  name: string; // The deciding task. Prose
  when: string; // When it happens. Prose
  sees: Ref[]; // What is seen, and links
  groupBy: Ref | null; // What it is grouped by
  weighs: Ref[]; // Inputs to the decision
  needs: string[]; // Stories done before (IDs)
  scene: Scene | null; // The scene that supports it now. null if none
  avoid: Ref[]; // What this task does not show
}

// Synonyms not to write in the prose. Domain words are embedded as {…}
export const SYNONYMS: Partial<Record<Entity, string[]>> = {
  Goal: ['objective', 'target'],
  Problem: ['issue'],
  Action: ['task', 'PBI', 'ticket'],
  Source: ['input', 'material'],
};

export const stories: Story[] = [
  {
    id: 'S11',
    name: 'Add an {Insight} from a {Source}',
    when: 'When ingesting a {Source} and writing down what it says, before deciding whether the fact is new or already held by an {Insight} of another {Source}',
    sees: ['Source', 'Insight', 'InsightLink'],
    groupBy: 'InsightLink.to',
    weighs: ['Insight.text', 'Insight.source', 'InsightLink.to'],
    needs: [],
    scene: null,
    avoid: [],
  },
  {
    id: 'S13',
    name: 'Look over where each {Problem} gathers, by {Area}',
    when: 'Before setting a {Goal}, or when looking back on what has been picked up: seeing which {Area} holds many {Problem}, which {Area} draws many {Insight}, and how strongly each {Area} leans on the others',
    sees: ['Area', 'Problem', 'InsightLink', 'ProblemLink'],
    groupBy: 'Area',
    weighs: ['Problem.area', 'InsightLink.to', 'ProblemLink'],
    needs: [],
    scene: 'map',
    avoid: ['Action', 'ActionLink'],
  },
  {
    id: 'S01',
    name: 'Set a {Goal}',
    when: 'When deciding the next state to aim for, from the strategy above and each {Problem} felt strongly',
    sees: ['Goal', 'Problem', 'Insight', 'InsightLink', 'GoalLink'],
    groupBy: 'Source',
    weighs: ['Source.role', 'Insight.text', 'InsightLink.reason', 'Problem.concern', 'GoalLink.reason'],
    needs: [],
    scene: 'plan',
    avoid: ['Action', 'ActionLink'],
  },
  {
    id: 'S02',
    name: 'Bundle each {Problem} into a {Goal}',
    when: 'After setting a {Goal}, when gathering each {Problem} that stands in its way',
    sees: ['Goal', 'Problem', 'GoalLink', 'ProblemLink'],
    groupBy: 'Goal',
    weighs: ['GoalLink.reason', 'ProblemLink.kind'],
    needs: ['S01'],
    scene: 'plan',
    avoid: ['ActionLink'],
  },
  {
    id: 'S03',
    name: 'Decide the priority of each {Problem}',
    when: 'When looking over the order between each {Problem} and the others to decide which to solve first',
    sees: ['Problem', 'ProblemLink'],
    groupBy: 'Goal',
    weighs: ['InsightLink.reason', 'Source.role', 'ProblemLink.kind', 'Action.sp'],
    needs: ['S02'],
    scene: 'map',
    avoid: ['ActionLink'],
  },
  {
    id: 'S04',
    name: 'Estimate the weight of solving a {Problem}',
    when: 'When deciding priority needs the size of each {Approach} and {Action} under a {Problem}',
    sees: ['Problem', 'Approach', 'Action', 'ActionLink'],
    groupBy: 'Problem',
    weighs: ['Action.sp', 'Approach.why', 'Question.chosen'],
    needs: [],
    scene: 'map',
    avoid: [],
  },
  {
    id: 'S14',
    name: 'Settle a {Question}',
    when: 'Before choosing which {Approach} or {Action} to take for a {Goal} or {Problem}, or when the result of an {Action} comes in: seeing what is still undecided, which options it has, what they are compared by, which {Insight} support it, whether what it waits for is done, and which {Action} and {Approach} wait for it',
    sees: ['Question', 'Approach', 'Action', 'QuestionLink', 'QuestionWait', 'InsightLink'],
    groupBy: 'Goal',
    weighs: ['Question.status', 'Question.criteria', 'Question.chosen', 'Approach.option', 'Action.option', 'QuestionLink', 'QuestionWait', 'InsightLink.reason'],
    needs: ['S02'],
    scene: 'map',
    avoid: ['Milestone'],
  },
  {
    id: 'S12',
    name: 'Set the period and capacity of a {Milestone}',
    when: 'Before a period such as a quarter starts, when adding the next {Milestone} and deciding when it runs and how many SP can be spent in it',
    sees: ['Milestone'],
    groupBy: null,
    weighs: ['Milestone.start', 'Milestone.end', 'Milestone.capacity', 'Milestone.reserve', 'Milestone.draft'],
    needs: [],
    scene: 'plan',
    avoid: ['ActionLink'],
  },
  {
    id: 'S05',
    name: 'Put an {Action} into a {Milestone}',
    when: 'After the {Goal} to start on is decided, when weighing each {Action} under it and assigning it to a {Milestone}',
    sees: ['Goal', 'Problem', 'Action', 'Milestone'],
    groupBy: 'Goal',
    weighs: ['Milestone.capacity', 'Milestone.reserve', 'Goal.budget', 'Problem.cost', 'Action.sp', 'ActionLink', 'Question.chosen'],
    needs: ['S03', 'S04', 'S14'],
    scene: 'plan',
    avoid: [],
  },
  {
    id: 'S06',
    name: 'Look over a {Milestone}',
    when: 'When seeing which {Goal} each {Action} in a {Milestone} goes to, and how much',
    sees: ['Milestone', 'Goal', 'Problem', 'Action'],
    groupBy: 'Goal',
    weighs: ['Milestone.capacity', 'Milestone.reserve', 'Milestone.draft', 'Goal.budget', 'Problem.cost', 'Action.sp', 'Action.status', 'Action.milestone'],
    needs: ['S05'],
    scene: 'plan',
    avoid: ['ActionLink'],
  },
  {
    id: 'S07',
    name: 'Pick an {Action} for today',
    when: 'When the {Action} needed first is done, and one is picked from what can start now',
    sees: ['Action', 'ActionLink', 'Question', 'QuestionWait'],
    groupBy: 'Goal',
    weighs: ['Action.status', 'ActionLink.kind', 'Action.milestone', 'Question.status', 'QuestionLink', 'QuestionWait'],
    needs: ['S05'],
    scene: 'now',
    avoid: [],
  },
  {
    id: 'S08',
    name: 'See the progress of a {Goal}',
    when: 'When seeing how far each {Problem}, {Approach} and {Action} under a {Goal} has come',
    sees: ['Goal', 'Problem', 'Approach', 'Action'],
    groupBy: 'Goal',
    weighs: ['Action.status', 'Action.sp', 'Problem.status', 'Question.status'],
    needs: ['S05'],
    scene: 'plan',
    avoid: ['ActionLink'],
  },
  {
    id: 'S09',
    name: 'Review a {Problem}',
    when: 'When checking whether a {Problem} matters in light of the strategy above, and which {Insight} it takes as grounds',
    sees: ['Problem', 'Insight', 'InsightLink', 'Source', 'GoalLink', 'Question'],
    groupBy: 'Goal',
    weighs: ['GoalLink.reason', 'Problem.why', 'Problem.status', 'InsightLink.reason', 'InsightLink.by', 'Insight.scope', 'Question.status'],
    needs: ['S02'],
    scene: 'map',
    avoid: ['Action'],
  },
  {
    id: 'S10',
    name: 'Reread an {Insight}',
    when: 'When rereading each {Insight} picked up from an ingested {Source}, as help for thinking about a {Problem}',
    sees: ['Source', 'Insight', 'SourceLink'],
    groupBy: 'Source.collection',
    weighs: ['Insight.kind', 'Insight.author', 'Source.taken'],
    needs: [],
    scene: 'library',
    avoid: [],
  },
];
