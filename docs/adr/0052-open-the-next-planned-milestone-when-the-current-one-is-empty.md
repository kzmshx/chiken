---
status: accepted
date: 2026-12-03
components:
  - domain
  - home
  - plan
  - now
stories:
  - S06
  - S07
---

# Open the next planned milestone when the current one is empty

Adds to how [ADR-0029](0029-use-the-levels-goal-to-step-and-make-a-pbi-the-unit-to-start.md) picks the milestone to work in.

## Context and problem

The milestone to work in was the one that contains today, else the earliest one that has not started. Which one holds the work was not looked at. When a quarter is ending and the work has already been put into the next one, the current quarter has no actions and no budgets, yet the home cards, the start of the milestone page and the now scene all opened it and showed zeros (nothing can start now, 0 SP planned).

## Decision

When it is known what is planned in each milestone (an action put in it, or a goal with a budget above 0 in it), a milestone with nothing in it is passed over:

- The current milestone, if something is planned in it (now)
- Else the earliest upcoming milestone that has something planned (next)
- Else as before: the current milestone, or the earliest upcoming one

The screens (home, milestone page, now scene) pass what is planned. The label still says next ("2027Q1 (next)"), so it is not mistaken for the current one. `chiken milestone ls` lists every milestone and keeps marking the one that contains today.

## Options considered

- Show the current and the next milestone side by side. The home cards double, and the zeros of the empty one stay
- Keep opening the current milestone and add a link to the next. One more press every time, and the now scene still shows nothing to start

## Consequences

- At the end of a quarter, once the next quarter is planned, the screens move to it before it starts. Actions in the next quarter show as ready to start in the now scene, ahead of its start date
- A milestone with only budgets of 0 counts as empty
