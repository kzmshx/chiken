---
status: accepted
date: 2026-12-02
components:
  - domain
  - store
  - export
  - cli
  - problems
  - panel
  - scenes
stories:
  - S03
---

# Work out the priority inputs from the links and mark strategy sources

## Context and problem

Story S03 "decide the priority of problems" is the task of overseeing the order between problems and deciding which to solve first. The judgment weighs three things.

- Effect on the strategy: where in the strategy above (an organization's policy, for example) it takes effect
- Number of later problems: how many later problems become easier once it is dealt with
- Weight of solving it: how much effort it takes

The screen showed only part of these.

- Strategy insights could be linked to problems and goals from format 5, but they were not told apart from ordinary insights and were not counted
- The "later problems" of the problem list counted only direct ones, not problems that follow indirectly
- The sum of SP per problem and the number of unestimated actions were not shown

The view of where to start (`priority.md`) held, besides its text, "problems to solve first" (`up`) and "problems that follow" (`down`). These can be read from the order links between problems, did not change when the links changed, and drifted.

## Decision

- The inputs are not stored and are worked out from the links. `weighProblems` in `schema/priority.ts` returns the following for each problem, and the CLI, the report and the screen use the same thing
    - `downstream` and `upstream`: the problems reached by following the order between problems (`ProblemLink`) later and earlier, including indirect ones. Similar structure (`same`) is not an order and is not followed
    - `strategy`: the insight links (`InsightLink`) from insights of strategy sources to this problem
    - `goals`: the goals that bundle it
    - `sp` and `unsized`: the sum of SP of the actions not done yet (ideas and in progress) under it along main parents, and the number of those without SP. Done and dropped actions do not count toward the weight of solving
- Add a role (`role`) to sources, and mark a strategy source with `role: strategy`. It is optional and set with `chiken source set <ID> role strategy`
- Drop `up` and `down` of `priority.md` and keep only the text (`text`). What the order cannot express (urgency, the view of AI) is written in the text
- Make it format 6. `chiken migrate` removes `up` and `down` from `priority.md`
- The result of deciding the priority is not held in a new field. A decided problem shows by being bundled into a goal, or by putting the actions to start into a milestone
- On the screen, they are shown as columns of the problem list (strategy, later, earlier, SP) with sorting, as marks on the nodes of the problem map, and in the "priority inputs" section of the problem detail. They are also shown in `chiken problem ls` and the report
- In exports handed to others, removed sources and insights are not counted (counted from the map after narrowing the range)

## Options considered

- **Represent strategy as a medium (`medium: strategy`)** : not taken. Medium is the axis of "how it was taken in", and the meanings would mix
- **Represent strategy with a group name (`groups`)** : not taken. Groups are the axis of what is shown, and the meanings would mix
- **Treat insights linked to goals as strategy** : not taken. Strategy insights linked directly to problems would not be counted
- **Keep `up` and `down` of `priority.md` and show the inputs separately** : not taken. What can be read from the order would be in two places and drift
- **Store the inputs** : not taken. More values would need fixing every time the links change, and they would drift
- **Add a rank field to problems** : not taken. The reason for the decision would not remain, and it would overlap with the reason of goal links (`GoalLink.reason`)

## Consequences

- Effect on the strategy, later problems and the weight of solving can be seen side by side in the problem list, map and detail, `problem ls` and the report
- The inputs change when the links are fixed, and do not drift from the text of the view
- A data folder cannot be exported until `chiken migrate` moves it to format 6
- Strategy sources need the extra step of setting `role: strategy` after ingesting
