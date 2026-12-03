---
status: accepted
date: 2026-12-04
components:
  - domain
  - store
  - operations
  - cli
  - export
stories:
  - S04
  - S05
  - S07
  - S14
---

# Hold forks as questions, and fold alternatives and goal uncertainties into them

Adds to the levels of [ADR-0029](0029-use-the-levels-goal-to-step-and-make-a-pbi-the-unit-to-start.md). Replaces the either-one link (`alt`) between actions and between approaches, and the uncertainties section of a goal.

## Context and problem

Reviewing a problem often comes down to a fork: which of several ways to take, or what has to be found out before taking one. The model had the order of work (`pre`) but no place for the fork itself. Five things had nowhere to go:

- what is being decided (the question)
- which options there are, including three or more
- what the options are compared by (the criteria)
- what was decided (the result)
- what has to be finished before deciding

Forks were written in three places that did not meet:

- `alt` in `needs` joined two actions or two approaches. It had no direction and held only pairs. With A–B and B–C, the relation of A and C was unknown, and whether one or several could be taken could not be written
- The uncertainties of a goal were prose in its body
- Approaches were used to group checks of a fact, not only ways to move a problem

In a data folder in use, the few `alt` links joined options of different questions, or options under different problems. Both options of one fork carried SP, so the fork was counted twice up the tree.

Notations for flowcharts and workflows separate three layers:

- order (sequence, parallel, join)
- how a path is taken (exclusive choice, multiple choice, and a deferred choice decided by what happens on the way, as in the Workflow Patterns of van der Aalst and others)
- how a decision is made (question, options, criteria and arguments, as in IBIS and QOC)

chiken already holds order and arguments (insight links with reasons). It lacked the decision.

## Decision

Add a question (`Question`, `Q01`, in `questions/`): what has to be decided or found out to go on.

- A question has exactly one parent: a goal, a problem or an approach. It holds no SP and is not a level of the tree
- A choice has approaches or actions as its options. A question of fact has none. The link is written only on the option (`option: Q01`)
- `status` is open, settled or dropped. A settled choice writes the options it took in `chosen`, one or more, so both an exclusive and a multiple choice can be written
- `needs` of a question lists the actions and questions to finish before deciding (the event of a deferred choice). Insights link to a question as its grounds
- The body holds the criteria and the answer
- Options of an open question cannot start. A settled question's other options are not chosen: shown faded, their SP not added up and not offered to start. Their own status is not rewritten, so it stays possible to tell "not chosen" from "dropped for another reason". An action under an approach that was not chosen is not chosen either
- An option outside the tree under its question is a warning, not an error, like `also`
- `alt` leaves `ActionLinkKind`. Order between actions, approaches and questions is `pre` only
- The uncertainties section of a goal is removed. What is unknown is written as questions under the goal

Format 9 moves existing data: a group of `alt` links becomes one open question with all of them as options, and each uncertainty of a goal becomes an open question under the goal with its words kept.

## Options considered

- Keep the model and set a writing rule (make the options approaches and join them with `alt`). The question, criteria, result and what to finish first still have no place, and the joins across questions and problems stay
- Bring in a general flowchart (decision nodes, guarded arrows, joins). It does not fit the tree, the SP that add up along it and the milestones actions go into, and a person thinks of a fork as "which one", not as control flow
- Nest approaches and make the parent approach the fork. An approach would carry three meanings (a way, a check, a fork)
- Hold only choices as decisions and keep the uncertainties as prose. Questions of fact and choices would live in two places, and the uncertainties would overlap the decisions
- Add AND and OR to links between problems (as in fault trees). It describes how causes combine, but helps neither to rank problems nor to choose what to do

## Consequences

- A fork is written once, with its options, criteria, result and what it waits for. After settling, SP counts only what was chosen
- Reviewing a problem shows what is still undecided under it, and the now scene can show the questions that can be decided
- The insight links with reasons are the arguments for the options, with no new kind of link
- Data folders move to format 9 with `chiken migrate`. The questions made from `alt` take their name from a reason, which is not phrased as a question, so they are worth renaming after the move
- File names are cut at 60 characters, since a question made from an uncertainty can be long
