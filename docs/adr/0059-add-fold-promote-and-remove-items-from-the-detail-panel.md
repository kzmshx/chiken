---
status: accepted
date: 2026-12-04
components:
  - edit
  - panels
  - blocks
stories:
  - S04
  - S09
  - S14
---

# Add, fold, promote and remove items from the detail panel

Widens [ADR-0057](0057-edit-what-a-detail-panel-shows-where-it-shows-it.md), which left adding items from a panel, and folding, promoting or removing them, to a later decision.

## Context and problem

- On the screen only goals and problems could be made (on the goal page, ADR-0037). Approaches, actions and questions were made with the CLI only
- Only milestones could be removed on the screen. A goal or problem made on the screen could not be removed there, and folding an action into another (`action fold`) or turning it into an approach (`action promote`) were CLI only
- Reviewing a problem (S09), weighing how to solve it (S04) and settling a question (S14) meant going back and forth between the screen and the CLI

## Decision

- What can be added under an item is added from its panel, at the end of the section where those children are listed:
    - a problem: approaches, actions and questions
    - an approach: actions and questions
    - a goal: questions, and actions when it is a keep goal (ADR-0029)
- A draft asks for the name and what is quick to decide: the kind and SP of an action, "why it may work" of an approach or of an action directly under a problem, and the criteria of a question. Insights, problems also moved and milestones are given afterwards from the panel. What is added on the screen is the user's (`origin: self`), as goals and problems added on the goal page are, and the new item is opened
- Removing, folding and promoting an item are done from its panel, after a step that says what will change. Removing stops, as the CLI does, while children are under the item. Since the user presses them on the screen, an item of the user's own is folded or renamed without the stop the CLI keeps for AI (`--force`)
- The writes are the CLI words, as before (`<kind> add`, `<kind> rm`, `action fold`, `action promote`)

## Options considered

- **One entry to add on the top bar, picking the parent** : not taken. Finding and picking the parent is an extra step, while a review reads an item and adds under it
- **Remove only approaches, actions and questions** : not taken. Goals and problems made on the screen could not be removed there. Dropping a goal and archiving a problem stay, so removing is for tidying up what was made by mistake
- **Remove sources and insights too** : not taken for now. Ingesting is done by AI with the CLI, and there is no step on the screen that needs it

## Consequences

- An approach, action or question can be added while reading the item it goes under, and opens right away to be given the rest
- Panels in edit mode show a few more entries (the dashed "+" at the end of the sections of children, and the questions section even when there are none yet)
