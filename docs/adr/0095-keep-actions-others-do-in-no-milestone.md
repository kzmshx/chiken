---
status: accepted
date: 2026-12-07
components:
  - domain
  - cli
stories:
  - S05
---

# Keep actions others do in no milestone

## Context and problem

- [ADR-0076](0076-count-your-hands-only.md) made chiken count the user's hands only: every action was the user's, and work left to others was not kept
- In use, the user keeps the actions other members of the team do: with their SP, so the size of the work stays readable, and with no milestone, since a milestone holds the SP the user spends. The user's own actions often need them first
- The check then warns `pre_outside_milestone` on every action in a milestone that needs one of them ([ADR-0070](0070-answer-the-questions-of-planning-a-milestone-at-once.md)), and the warning only said to put the prerequisite in the milestone, which is not what the user does with others' work

## Decision

- An action someone else does may be kept with its SP and no milestone. A milestone still counts only the user's hands, as ADR-0076 decided; this amends only "work left to others is not kept"
- The `pre_outside_milestone` warning, when a prerequisite is in no milestone, adds that an action someone else does stays in no milestone and that what is left is to find out when it will be done. The warning stays: whether the prerequisite is planned at all is still worth asking
- The guide for AI says the same where it explains that chiken counts the user's hands

## Options considered

- **A mark for the actions others do (a field like the former `hand`)** : not taken. ADR-0076 removed `hand` for the weight it put on every action; the case here only needs the warning read differently, and the user knows whose each action is
- **Drop the warning when the prerequisite is in no milestone** : not taken. A prerequisite nobody planned would then go unseen

## Consequences

- The warning stays for these actions, and now says what to do about it
- Nothing in the data tells the user's actions from others'. If that is ever needed for counting, it is a new decision
