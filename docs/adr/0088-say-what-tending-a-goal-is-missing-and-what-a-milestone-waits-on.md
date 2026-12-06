---
status: accepted
date: 2026-12-06
components:
  - domain
  - operations
  - cli
stories:
  - S01
  - S08
---

# Say what tending a goal is missing, and what a milestone waits on

## Context and problem

A goal was tended with 0.37.0 following `chiken agents tend`, on a copy of a real data folder. Five places misled or slowed it down:

- `show <goal> --gaps` said "end conditions nothing moves (0)" for a goal that had no end conditions at all, so a missing list read as a complete one
- "Actions to do without grounds" counted insight links only. Writing "why it may work", as the guide says, did not take an action off the list, and "why it may work" reads as grounds too
- `problem split --questions` refused a question directly under the goal, although every action that is its input was moving to the new problem; the question had to be moved by hand
- The ledger listed every open question under a goal as what its returns wait on, including one no action in the milestone waited for
- A problem made by a split had no cost, so it went straight into the list of problems without cost

## Decision

- `show <goal> --gaps` says "no end conditions" with the command to write them when the goal has none (`noEnds` in JSON). The list of actions without insights is titled so ("with no insight behind them") and marks those that have a why it may work (`noGroundsWithWhy`)
- `problem split --questions` also takes a question directly under a goal the problem is bound to; it moves under the new problem. Any other question is refused with the command that moves it on its own
- `problem split` takes `--cost`, `--outside-cost` and `--risk`, written on the new problem as `problem add` does
- The ledger lists as what the returns of a goal wait on only the open questions its actions in the milestone wait for, are options of (themselves or through their approach) or are an input to

## Options considered

- **Count a why as grounds**: a why is the user's or AI's reasoning; an insight is what was seen elsewhere. Folding them would hide that no source backs the action. Not taken; the why is shown next to it
- **Keep every open question under the goal in the ledger, marked apart**: what the ledger answers is what has to be decided before the milestone pays back. A question none of its actions waits on is still listed by `show --gaps` and `shape`. Not taken

## Consequences

- The gaps of a goal no longer read as complete before its end conditions are written
- A split can carry a question and the cost along in one command
- The ledger's list of questions shrinks to those that hold the milestone back
