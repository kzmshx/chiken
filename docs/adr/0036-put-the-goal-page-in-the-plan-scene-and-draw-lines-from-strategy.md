---
status: accepted
date: 2026-12-02
components:
  - domain
  - cli
  - scenes
  - shell
  - blocks
stories:
  - S01
  - S02
---

# Put the page for setting goals in the plan scene and draw lines from the strategy to goals and problems

Amends the part of [ADR-0031](0031-make-the-screen-four-scenes-plan-now-map-and-library.md) that makes the plan scene only the books of a milestone and hides it when there are no milestones.

## Context and problem

Story S01 "set goals" is the task of deciding the next target state from the strategy above and the problems felt strongly. No scene supported it.

- A list of goals appeared only in plan (only when there were milestones), now and the home. A data folder without milestones had no place to see goals as a list
- Which aims of the strategy had no goal yet could be found only by opening the strategy insights one by one
- There was no place to find problems that affect the strategy but are bundled into no goal
- There were no instructions for having AI propose goals

## Decision

- Make the plan scene two pages, "set goals" and "milestone", and show it even without milestones. Setting goals (S01) and bundling problems into goals (S02) are one continuous "deciding" task up to putting work into a milestone (S05), so they go in the plan scene. The map scene stays the scene for overseeing what there is and how it is linked
- The "set goals" page lays out strategy → goals → problems in three full-width columns and draws the links as lines
    - Strategy: the insights of strategy sources (`role: strategy`, [ADR-0035](0035-work-out-priority-inputs-from-links-and-mark-strategy-sources.md)). Pressing one shows the full text. An insight not linked to any goal shows "No goal yet"
    - Goals: in status order (idea → in progress → achieved → dropped)
    - Problems: problems bundled into goals (in goal order) → problems linked only to the strategy → other problems (folded). A problem bundled into no goal has a dashed frame
    - Lines are normally drawn for strategy → goal (insight links) and goal → problem (goal links). Links made directly from the strategy to a problem are drawn dashed only when the strategy card is hovered or opened. Only what connects to the hovered item is drawn darker
- A goal proposal is not a new field but a goal with `status: idea`. One from AI has `origin: ai`. The reason to aim for it is an insight link from a strategy insight to the goal, and the obstacles are goal links. The user decides, by setting `status: doing`. The origin is not rewritten
- For each strategy insight, what it maps to (linked goals and problems, and among them the problems bundled into no goal) is worked out from the links by `strategyAims` in `schema/goals.ts`, and the CLI, the report and the screen use the same thing
- The CLI: `insight ls --strategy`, `problem ls --unbound`, and columns for the origin and the number of reasons to aim in `goal ls`. The instructions for AI are `chiken agents goal`

## Options considered

- **Add a goal page to the map scene** : first built this way, but not taken. Setting and bundling goals are deciding tasks and continue into putting work into a milestone. In the map scene, the list of goals would appear in two places, map and plan
- **Make a table of strategy to goals, with a list of goals and a list of unbundled problems below** : first built this way, but not taken. The flow strategy → goal → problem is split into table rows and separate sections, and the links cannot be followed. Put it on one page with lines across three columns
- **Always draw direct links from the strategy to problems** : not taken. More lines cross the goal column, and the flow strategy → goal → problem becomes hard to read
- **Make a goal proposal an unsaved suggestion or a new field** : not taken. It would have to be made again as a goal once taken. `status: idea` and `origin: ai` are enough

## Consequences

- Strategy with no goal, and problems that affect the strategy but are bundled into no goal, can be seen on one page
- The plan scene appears even without milestones. The milestone page says so when there are none
- The overview of the map scene (a nested diagram of goal → problem → approach → action) is handled in a separate batch of work
- Drawing lines in edit mode to set goals and link problems is added in a separate batch of work (goal-edit)
