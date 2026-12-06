---
status: accepted
date: 2026-12-06
components:
  - data
  - panels
stories:
  - S01
  - S08
---

# Show end conditions, what moves them and history on the detail panels

## Context and problem

ADR-0085 gave goals and approaches end conditions and let actions and approaches say which of them they move; ADR-0084 kept where problems, approaches and actions came from. Both were read only through `show` and `dump`. The user reads the map on the screen, so a goal tended against its conditions looked the same there as before: the conditions were not shown at all, nor what moves them, and an item split off another showed no trace of it.

## Decision

- The goal and approach panels show "done when" after the target state or "why it may work". With numbered items, each condition is listed with what moves it and the reason, or with a note that nothing moves it yet; without numbered items, the text is shown as written
- The action panel shows what it moves in the box of its parents, as its role next to them: the ID of each condition, which opens its goal or approach, its text and the reason. The approach panel shows the same as its own section
- The problem, approach and action panels show the history: the items it came from and the items that came from it, with the day. An ID that no longer exists is shown as such
- The screen model gives `servesOf`, `movedBy` and `sprungFrom`, built once from the data

## Options considered

- **Draw what moves each condition on the diagram**: the diagram is already dense with parents and order, and the role is read on one item at a time. Not taken now
- **Edit conditions and what moves them on the screen**: writing goes through `set` and `link` in the CLI for now; the screen reads. Left for when it is needed

## Consequences

- A goal can be read against its conditions on the screen, and the conditions nothing moves stand out
- The role of an action reads next to its parents, and its history at the end of the panel
