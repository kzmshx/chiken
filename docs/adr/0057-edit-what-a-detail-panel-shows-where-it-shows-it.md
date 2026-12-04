---
status: accepted
date: 2026-12-04
components:
  - edit
  - panels
  - data
stories:
  - S02
  - S03
  - S09
  - S10
  - S14
---

# Edit what a detail panel shows where it shows it

Widens [ADR-0039](0039-close-and-reopen-problems-by-actions-and-edit-the-panel-in-place.md), which made the badges above the title of problems, goals and actions open their choices in place.

## Context and problem

- The choices in place reached only some badges. In the same row, the origin of goals, approaches, actions and questions and the groups of every item were only shown, and the detail of a source or an insight could not be edited at all
- Each panel added its own controls, so each new field had to be remembered panel by panel, and some were missed. The CLI can set all of them (`set` of each kind)
- Groups decide what an export to others leaves out (ADR-0011), yet the problem panel did not show them, and the source panel neither

## Decision

- What a detail panel shows can be changed where it shows it, in edit mode. Body sections stay in the editor, through "Open the file" (ADR-0009, ADR-0039)
- The controls are made by the shape of the field, not per panel, and the panels only place them:
    - **Picks** for values from a fixed list: origin, kind, author, how a source was taken, the role of a source, and groups
    - **Pointers** for fields that point at other items: parents, the options and needs of questions, the source a problem was found in
    - **Short text** in place, as names already are: the fields of sources and insights that are one line or a few sentences, hours and budgets
- Groups are shown on every kind in edit mode, with a dashed entry when an item has none. Pressing them puts the item in or takes it out of one of the names used in the data (`private` is always offered). New names are still given with the CLI
- In edit mode a source shows how it was taken and its role even when it has none, as the entry to give one
- The writes are the CLI words, as before. Adding items from a panel and folding, promoting or removing them are left to a later decision

## Options considered

- **Write body sections on the screen too** : not taken, as in ADR-0009. It would mean building and keeping a Markdown editor, and the body is read and written in the editor
- **Add the missing controls panel by panel** : not taken. The same work grows with each panel and each field, and the next field would be missed again

## Consequences

- An item can be kept from an export to others from the panel where it is read
- A panel shows a few more entries in edit mode (groups, the taken and role of a source). The view-only screen does not change
