// The edits of a knowledge base. Each takes the edit (the promise of the store, src/store/store.ts) and what it sees (Snapshot), checks the rules, and writes through the edit.
// The CLI and edit mode call them inside one transaction

import { link, linkGoal, linkSources, tag } from './links';
import { rename, rm, set } from './items';
import { fold, newAction, newApproach, newGoal, newProblem, newQuestion, promote, setProblemWhy } from './levels';
import { addInsight, merge, setInsight } from './insights';
import { addCollection, addImages, addSource, mvSource, retargetSource, rmImage, rmSource, setCover } from './sources';
import { addArea, addMilestone, rmMilestone, setMilestone } from './milestones';

export { kindOf, nextId, type ItemKind } from './shared';

export const operations = {
  link, linkGoal, linkSources, tag,
  set, rename, rm,
  newGoal, newProblem, newApproach, newAction, newQuestion, promote, fold, setProblemWhy,
  addInsight, setInsight, merge,
  addSource, addCollection, retargetSource, rmSource, mvSource, setCover, addImages, rmImage,
  addMilestone, setMilestone, rmMilestone, addArea,
};
