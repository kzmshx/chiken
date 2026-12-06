---
status: accepted
date: 2026-12-06
components:
  - domain
  - cli
stories:
  - S01
  - S08
---

# Count what moves a goal, and what needs grounds, the same way everywhere

## Context and problem

A review of 0.39.0 found the counts behind the end conditions (ADR-0085, ADR-0090) and the grounds of actions disagreeing with what they claim:

- An action counted as moving its goal when it moved any end condition at all, even one of another goal
- A condition counted as moved when only a dropped action or an option not chosen moved it
- An item under a problem bound to two goals was told it served outside when it moved the second goal
- An approach could hold end conditions, but nothing told when none of them was moved
- `show <goal> --gaps` listed actions under an approach as lacking grounds, which the check does not ask of them, and the check asked grounds and why of actions already done or dropped
- An action could be in progress while it was not chosen, or while it waited for a question still open, and nothing said so

## Decision

- An action moves a goal only through a condition of that goal or of an approach under it, directly or through its approach
- A serve from a dropped action, a dropped approach (all its actions dropped) or an option not chosen moves nothing. A done action still counts: it moved its condition
- `serves_outside` accepts the goals the problem of the item is bound to, main or not, and those of the problems in `also`
- The check tells an approach the end conditions nothing moves (`end_unmoved`), unless the approach was not chosen, is done or dropped, or its problem is closed
- One function decides whether an action holds its own grounds and why (`needsOwnGrounds`): an action still to do directly under a problem. The check (`no_basis`, `no_why`) and `noGrounds` of the gaps both use it. The JSON names do not change
- The check warns about an action in progress that was not chosen, or that waits for an open question (`active_undecided`)

## Options considered

- **Warn about the actions under an approach that move none of its conditions, as for a goal**: an action under an approach often moves the goal directly, and would be warned for that. Not taken; only the conditions nothing moves are told
- **Warn about an action in progress that is an option of an open question**: trying an option is a common way to decide the question. Not taken
- **Rename `noGrounds` in the JSON**: it is read by agents and scripts. Not taken

## Consequences

- A goal or approach with end conditions passes the check only when what moves them is still live and points at them
- Fewer warnings about grounds on finished actions; the gaps and the check list the same actions
- The format does not change
