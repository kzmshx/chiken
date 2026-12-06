---
status: accepted
date: 2026-12-06
components:
  - domain
  - markdown-folder
  - operations
  - cli
  - export
  - data
  - panels
  - edit
  - now
  - plan
stories:
  - S07
  - S14
---

# Let an action wait for a question

Adds to [ADR-0053](0053-hold-forks-as-questions-and-fold-alternatives-and-goal-uncertainties-into-them.md) and to what holds an action back in [ADR-0070](0070-answer-the-questions-of-planning-a-milestone-at-once.md).

## Context and problem

- A question could wait for actions and other questions (`needs` of the question), but an action could not wait for a question. `needs` of an action held only actions
- The only way to keep an action from starting until a question was settled was indirect: make the action, or its approach, an option of the question. That says something else: the action is one of the ways chosen between, and it is not chosen when another option is
- Work often needs only the answer, whichever it is. A trial of retries (`A004`) needs to know how short the lock waits can be (`Q01`), and is done whatever the answer. An AI tool planning with a data folder had to write such an action as a fake option, or leave the order unwritten, so the now scene offered it to start too early

## Decision

- `needs` of an action may list a question, with `kind: pre` and a reason, in the same form as an action needed first. The shape of the ID tells the two apart
- While the question is open, the action cannot start. A settled or dropped question no longer holds it: what was needed was the question being closed, not a chosen option
- The model keeps it apart from action links, as a question wait (`QuestionWait`, from the question to the action). Both ends of an action link stay actions, which the diagrams of the map, the edits and the prerequisites rely on
- `heldBy` gives the open question it waits for as a reason of kind `question`, told apart from an option by `via` (`option` or `needs`). The now scene, `chiken shape`, the chains of the plan scene and the detail panel read it from there
- `chiken link --from <question> --to <action>` writes it, `chiken unlink` removes it, and removing the question removes it from the actions (the write stops and lists it first, like other links held by items that stay, ADR-0066). Folding an action moves its waits with its other needs
- The check stops a wait on a missing question, and any cycle through a question: what a question needs first, the questions actions wait for and the order between actions are read as one graph
- `chiken show <action>` lists it in `before`, `chiken show <question>` lists the actions waiting (`waiting`), and `chiken dump` gives it as a link of type `wait`. An export keeps it only when both ends are kept
- The action diagram of the map does not draw it. The detail panel of the action shows the question among what comes before it, and the panel of the question lists the actions waiting for it
- A question waited for by an action in the current milestone can be decided now on the now scene, as one with an option in it can

## Options considered

- **Make the action an option of the question** : not taken. An option is a way chosen between; an action that is done whatever the answer would be not chosen when another option is, and its SP would stop adding up
- **Put question entries into action links** : not taken. Every reader of action links assumes both ends are actions (the layout of the action diagram, the prerequisites, fold and the map), and each would have to filter the questions out
- **A new field on the action (`waits: [Q01]`)** : not taken. `needs` already means "what has to come first", and one field keeps the order of an action in one place; the shape of the ID is enough to tell a question from an action, as in `needs` of a question
- **Hold the action only until a chosen option is done** : not taken. It would tie the action to the options, which it does not depend on

## Consequences

- The order "this cannot start until that is decided" is written once, on the action, and the now scene and `chiken shape` say what holds the action back
- No format change: the field is the same, and only an action with a question in `needs` reads differently. An older chiken reads such an entry as an action needed first that does not exist and reports it as a missing reference
- An open question passes on what it needs first: an action that waits for it, or is one of its options, needs the actions the question needs, directly or through the open questions it needs. The chains, the depth and `pre_outside_milestone` follow them, and the question itself is not a step of a chain; it is shown as a reason on the card
- The ledger of a milestone lists, under a goal, the open questions its actions in the milestone wait for, besides the questions under the goal
