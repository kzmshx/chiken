# Stories

When users look at which levels and links, to decide what. One story is one deciding task. A guide for adding features and screens (ADR-0033).

The source is [src/domain/stories.ts](../src/domain/stories.ts). What to look at, the inputs to the decision and so on are written with the names and fields of the domain model ([src/domain/model.ts](../src/domain/model.ts)), and domain words in the prose are embedded as `{Problem}`. Renaming in the model becomes a type error, and synonyms ("issue", "task" and so on) are stopped by `pnpm arch`. `pnpm arch` writes the table below. The scenes follow [ADR-0031](adr/0031-make-the-screen-four-scenes-plan-now-map-and-library.md).

<!-- stories:start (written by pnpm arch. Do not edit by hand) -->

## List

| ID | Deciding task | When | Needed first | Scene now | Decisions |
| :- | :- | :- | :- | :- | :- |
| S11 | Add an Insight from a Source | When ingesting a Source and writing down what it says, before deciding whether the fact is new or already held by an Insight of another Source | — | **Gap** | [ADR-0048](adr/0048-keep-how-to-write-each-item-in-one-guide-for-ai.md) |
| S13 | Look over where each Problem gathers, by Area | Before setting a Goal, or when looking back on what has been picked up: seeing which Area holds many Problem, which Area draws many Insight, and how strongly each Area leans on the others | — | Map | — |
| S01 | Set a Goal | When deciding the next state to aim for, from the strategy above and each Problem felt strongly | — | Plan | [ADR-0034](adr/0034-make-insight-links-one-shape-that-links-any-model-with-a-reason.md)<br>[ADR-0036](adr/0036-put-the-goal-page-in-the-plan-scene-and-draw-lines-from-strategy.md)<br>[ADR-0037](adr/0037-set-goals-and-bundle-problems-by-drawing-lines-on-the-goal-page.md)<br>[ADR-0048](adr/0048-keep-how-to-write-each-item-in-one-guide-for-ai.md) |
| S02 | Bundle each Problem into a Goal | After setting a Goal, when gathering each Problem that stands in its way | S01 | Plan | [ADR-0036](adr/0036-put-the-goal-page-in-the-plan-scene-and-draw-lines-from-strategy.md)<br>[ADR-0037](adr/0037-set-goals-and-bundle-problems-by-drawing-lines-on-the-goal-page.md)<br>[ADR-0055](adr/0055-give-goals-and-problems-a-color-from-the-palette.md)<br>[ADR-0057](adr/0057-edit-what-a-detail-panel-shows-where-it-shows-it.md) |
| S03 | Decide the priority of each Problem | When looking over the order between each Problem and the others to decide which to solve first | S02 | Map | [ADR-0035](adr/0035-work-out-priority-inputs-from-links-and-mark-strategy-sources.md)<br>[ADR-0051](adr/0051-group-the-map-scene-by-goal-show-approaches-and-sp-and-drop-the-problem-board.md)<br>[ADR-0055](adr/0055-give-goals-and-problems-a-color-from-the-palette.md)<br>[ADR-0057](adr/0057-edit-what-a-detail-panel-shows-where-it-shows-it.md)<br>[ADR-0062](adr/0062-grow-the-action-diagram-into-a-nested-map-that-changes-with-zoom.md)<br>[ADR-0063](adr/0063-focus-the-map-scene-on-one-goal-and-draw-that-goal-alone.md)<br>[ADR-0064](adr/0064-drop-the-zoom-levels-of-the-action-map.md)<br>[ADR-0065](adr/0065-widen-the-goal-focus-to-the-goals-it-links-to.md) |
| S04 | Estimate the weight of solving a Problem | When deciding priority needs the size of each Approach and Action under a Problem | — | Map | [ADR-0051](adr/0051-group-the-map-scene-by-goal-show-approaches-and-sp-and-drop-the-problem-board.md)<br>[ADR-0053](adr/0053-hold-forks-as-questions-and-fold-alternatives-and-goal-uncertainties-into-them.md)<br>[ADR-0059](adr/0059-add-fold-promote-and-remove-items-from-the-detail-panel.md)<br>[ADR-0061](adr/0061-keep-the-map-filters-open-as-a-column-on-request.md)<br>[ADR-0062](adr/0062-grow-the-action-diagram-into-a-nested-map-that-changes-with-zoom.md)<br>[ADR-0063](adr/0063-focus-the-map-scene-on-one-goal-and-draw-that-goal-alone.md)<br>[ADR-0064](adr/0064-drop-the-zoom-levels-of-the-action-map.md)<br>[ADR-0065](adr/0065-widen-the-goal-focus-to-the-goals-it-links-to.md) |
| S14 | Settle a Question | Before choosing which Approach or Action to take for a Goal or Problem, or when the result of an Action comes in: seeing what is still undecided, which options it has, what they are compared by, which Insight support it, and whether what it waits for is done | S02 | Map | [ADR-0053](adr/0053-hold-forks-as-questions-and-fold-alternatives-and-goal-uncertainties-into-them.md)<br>[ADR-0057](adr/0057-edit-what-a-detail-panel-shows-where-it-shows-it.md)<br>[ADR-0059](adr/0059-add-fold-promote-and-remove-items-from-the-detail-panel.md)<br>[ADR-0067](adr/0067-print-the-whole-map-at-once-for-ai-tools.md) |
| S12 | Set the period and capacity of a Milestone | Before a period such as a quarter starts, when adding the next Milestone and deciding when it runs and how many SP can be spent in it | — | Plan | — |
| S05 | Put an Action into a Milestone | After the Goal to start on is decided, when weighing each Action under it and assigning it to a Milestone | S03, S04, S14 | Plan | [ADR-0053](adr/0053-hold-forks-as-questions-and-fold-alternatives-and-goal-uncertainties-into-them.md)<br>[ADR-0067](adr/0067-print-the-whole-map-at-once-for-ai-tools.md)<br>[ADR-0068](adr/0068-lay-out-each-milestone-again-at-build-time.md)<br>[ADR-0069](adr/0069-let-an-action-hold-the-tickets-of-another-tool.md) |
| S06 | Look over a Milestone | When seeing which Goal each Action in a Milestone goes to, and how much | S05 | Plan | [ADR-0052](adr/0052-open-the-next-planned-milestone-when-the-current-one-is-empty.md)<br>[ADR-0068](adr/0068-lay-out-each-milestone-again-at-build-time.md) |
| S07 | Pick an Action for today | When the Action needed first is done, and one is picked from what can start now | S05 | Now | [ADR-0052](adr/0052-open-the-next-planned-milestone-when-the-current-one-is-empty.md)<br>[ADR-0053](adr/0053-hold-forks-as-questions-and-fold-alternatives-and-goal-uncertainties-into-them.md)<br>[ADR-0069](adr/0069-let-an-action-hold-the-tickets-of-another-tool.md) |
| S08 | See the progress of a Goal | When seeing how far each Problem, Approach and Action under a Goal has come | S05 | Plan | [ADR-0063](adr/0063-focus-the-map-scene-on-one-goal-and-draw-that-goal-alone.md)<br>[ADR-0065](adr/0065-widen-the-goal-focus-to-the-goals-it-links-to.md)<br>[ADR-0067](adr/0067-print-the-whole-map-at-once-for-ai-tools.md) |
| S09 | Review a Problem | When checking whether a Problem matters in light of the strategy above, and which Insight it takes as grounds | S02 | Map | [ADR-0034](adr/0034-make-insight-links-one-shape-that-links-any-model-with-a-reason.md)<br>[ADR-0038](adr/0038-review-problems-through-insight-links-with-reasons-and-mark-ai-reasons.md)<br>[ADR-0039](adr/0039-close-and-reopen-problems-by-actions-and-edit-the-panel-in-place.md)<br>[ADR-0048](adr/0048-keep-how-to-write-each-item-in-one-guide-for-ai.md)<br>[ADR-0051](adr/0051-group-the-map-scene-by-goal-show-approaches-and-sp-and-drop-the-problem-board.md)<br>[ADR-0057](adr/0057-edit-what-a-detail-panel-shows-where-it-shows-it.md)<br>[ADR-0059](adr/0059-add-fold-promote-and-remove-items-from-the-detail-panel.md)<br>[ADR-0061](adr/0061-keep-the-map-filters-open-as-a-column-on-request.md)<br>[ADR-0062](adr/0062-grow-the-action-diagram-into-a-nested-map-that-changes-with-zoom.md)<br>[ADR-0066](adr/0066-stop-a-write-that-drops-links-other-items-hold.md) |
| S10 | Reread an Insight | When rereading each Insight picked up from an ingested Source, as help for thinking about a Problem | — | Library | [ADR-0050](adr/0050-take-the-picture-of-a-source-when-ingesting-and-keep-it-in-the-data-folder.md)<br>[ADR-0054](adr/0054-keep-images-of-the-material-of-a-source-in-the-data-folder.md)<br>[ADR-0057](adr/0057-edit-what-a-detail-panel-shows-where-it-shows-it.md) |

## What it sees and weighs

| ID | Sees | Grouped by | Weighs | Hides |
| :- | :- | :- | :- | :- |
| S11 | Source (`Source`)<br>Insight (`Insight`)<br>Insight link (`InsightLink`) | To of Insight link (`InsightLink.to`) | Text of Insight (`Insight.text`)<br>Source of Insight (`Insight.source`)<br>To of Insight link (`InsightLink.to`) | — |
| S13 | Area (`Area`)<br>Problem (`Problem`)<br>Insight link (`InsightLink`)<br>Problem link (`ProblemLink`) | Area (`Area`) | Area of Problem (`Problem.area`)<br>To of Insight link (`InsightLink.to`)<br>Problem link (`ProblemLink`) | Action (`Action`)<br>Action link (`ActionLink`) |
| S01 | Goal (`Goal`)<br>Problem (`Problem`)<br>Insight (`Insight`)<br>Insight link (`InsightLink`)<br>Goal link (`GoalLink`) | Source (`Source`) | Role of Source (`Source.role`)<br>Text of Insight (`Insight.text`)<br>Reason of Insight link (`InsightLink.reason`)<br>Concerns of Problem (`Problem.concern`)<br>Reason of Goal link (`GoalLink.reason`) | Action (`Action`)<br>Action link (`ActionLink`) |
| S02 | Goal (`Goal`)<br>Problem (`Problem`)<br>Goal link (`GoalLink`)<br>Problem link (`ProblemLink`) | Goal (`Goal`) | Reason of Goal link (`GoalLink.reason`)<br>Kind of Problem link (`ProblemLink.kind`) | Action link (`ActionLink`) |
| S03 | Problem (`Problem`)<br>Problem link (`ProblemLink`) | Goal (`Goal`) | Reason of Insight link (`InsightLink.reason`)<br>Role of Source (`Source.role`)<br>Kind of Problem link (`ProblemLink.kind`)<br>SP estimate of Action (`Action.sp`) | Action link (`ActionLink`) |
| S04 | Problem (`Problem`)<br>Approach (`Approach`)<br>Action (`Action`)<br>Action link (`ActionLink`) | Problem (`Problem`) | SP estimate of Action (`Action.sp`)<br>Why it may work of Approach (`Approach.why`)<br>Chosen of Question (`Question.chosen`) | — |
| S14 | Question (`Question`)<br>Approach (`Approach`)<br>Action (`Action`)<br>Question link (`QuestionLink`)<br>Insight link (`InsightLink`) | Goal (`Goal`) | Status of Question (`Question.status`)<br>Criteria of Question (`Question.criteria`)<br>Chosen of Question (`Question.chosen`)<br>Option of Approach (`Approach.option`)<br>Option of Action (`Action.option`)<br>Question link (`QuestionLink`)<br>Reason of Insight link (`InsightLink.reason`) | Milestone (`Milestone`) |
| S12 | Milestone (`Milestone`) | — | Start of Milestone (`Milestone.start`)<br>End of Milestone (`Milestone.end`)<br>Capacity of Milestone (`Milestone.capacity`) | Action link (`ActionLink`) |
| S05 | Goal (`Goal`)<br>Action (`Action`)<br>Milestone (`Milestone`) | Goal (`Goal`) | Capacity of Milestone (`Milestone.capacity`)<br>Budget of Goal (`Goal.budget`)<br>SP estimate of Action (`Action.sp`)<br>Action link (`ActionLink`)<br>Chosen of Question (`Question.chosen`) | — |
| S06 | Milestone (`Milestone`)<br>Goal (`Goal`)<br>Action (`Action`) | Goal (`Goal`) | Capacity of Milestone (`Milestone.capacity`)<br>Budget of Goal (`Goal.budget`)<br>SP estimate of Action (`Action.sp`)<br>Status of Action (`Action.status`) | Action link (`ActionLink`) |
| S07 | Action (`Action`)<br>Action link (`ActionLink`)<br>Question (`Question`) | Goal (`Goal`) | Status of Action (`Action.status`)<br>Kind of Action link (`ActionLink.kind`)<br>Milestone of Action (`Action.milestone`)<br>Status of Question (`Question.status`)<br>Question link (`QuestionLink`) | — |
| S08 | Goal (`Goal`)<br>Problem (`Problem`)<br>Approach (`Approach`)<br>Action (`Action`) | Goal (`Goal`) | Status of Action (`Action.status`)<br>SP estimate of Action (`Action.sp`)<br>Hours spent of Action (`Action.hours`)<br>Status of Problem (`Problem.status`)<br>Status of Question (`Question.status`) | Action link (`ActionLink`) |
| S09 | Problem (`Problem`)<br>Insight (`Insight`)<br>Insight link (`InsightLink`)<br>Source (`Source`)<br>Goal link (`GoalLink`)<br>Question (`Question`) | Goal (`Goal`) | Reason of Goal link (`GoalLink.reason`)<br>Why it is a problem of Problem (`Problem.why`)<br>Status of Problem (`Problem.status`)<br>Reason of Insight link (`InsightLink.reason`)<br>Reason author of Insight link (`InsightLink.by`)<br>Scope of Insight (`Insight.scope`)<br>Status of Question (`Question.status`) | Action (`Action`) |
| S10 | Source (`Source`)<br>Insight (`Insight`)<br>Source link (`SourceLink`) | Collection of Source (`Source.collection`) | Kind of Insight (`Insight.kind`)<br>Author of Insight (`Insight.author`)<br>Taken of Source (`Source.taken`) | — |

## Gaps

Stories that no scene supports now.

- S11 Add an Insight from a Source

## Not referred to by any story

In the domain model, but no story sees or weighs it. See whether a story is missing or the model has something it does not need.

- Context (`Context`)
- Approach link (`ApproachLink`)
- Session (`Session`)
- Slides (`Slide`)
- Value (`VocabEntry`)

<!-- stories:end -->
