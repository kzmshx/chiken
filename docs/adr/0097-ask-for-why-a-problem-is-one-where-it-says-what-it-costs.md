---
status: accepted
date: 2026-12-07
components:
  - domain
  - cli
stories:
  - S09
---

# Ask for why a problem is one where it says what it costs

## Context and problem

- The body of a problem has "why it is a problem". The guides gave it three jobs: what the problem costs or blocks and for whom, the grounds of `cost` (what was counted, how often), and, in the tend guide, something every problem needs
- The check said nothing about it. A problem could carry `cost: [8, 20]` or `risk: high` with nothing behind the number, while the tend guide listed every problem without the section, including ones whose "now" and goal reasons already say enough

## Decision

- The section is asked for where the problem says what it costs: an open problem with `cost` (a number or a range), `risk` or `outsideCost` and no "why it is a problem" gets the warning `no_why`, the same code approaches and actions use for their "why it may work". The message names what the problem has and what the section should hold
- `cost: none` does not ask for it: it says no time is lost that can be counted
- The tend guide lists a missing section only in that case

## Options considered

- **Ask every open problem for it** : not taken. Most problems are said well enough by the user's "now" and the reasons of the goals they stand in the way of; the warning would be noise on problems the user wrote and does not mean to price
- **Leave the check silent** : not taken. A number without grounds is read in the ledger as if it were measured

## Consequences

- Each number on a problem has its grounds next to it, or a warning
- A problem with no cost, risk or others' hours may still have the section; nothing asks for it
