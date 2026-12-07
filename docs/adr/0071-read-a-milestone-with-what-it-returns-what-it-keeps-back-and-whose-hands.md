---
status: accepted
amended-by:
  - ADR-0073
  - ADR-0076
date: 2026-12-05
components:
  - domain
  - markdown-folder
  - cli
  - plan
  - panels
stories:
  - S05
  - S06
  - S12
---

# Read a milestone with what it returns, what it keeps back and whose hands do the work

> Amended by ADR-0076 (2026-12-06): `hand`, `teamCapacity` and the team's row of the ledger are removed. chiken counts the user's hands only.

## Context and problem

- The ledger of a milestone (ADR-0029) holds the cost side only: the capacity, the budgets of goals and the SP of the actions put in. Planning a quarter with an AI tool, the user had to keep five things outside chiken, in tables and in the head
- **What a goal returns** : the SP spent is known, but not the time the team loses today to the problems it bundles. Estimates of that time are ranges, often two or three times apart, and some problems (help each new service needs, things not built yet) lose no time per week that can be counted
- **Interrupts** : in a past quarter, half of the SP done was work not in the plan at its start. The capacity was set to include interrupts, but how much of it to keep back for them had no place
- **A draft** : putting an action in a milestone reads as decided. While an AI tool laid out a quarter and before the user took it, the draft and a decided plan looked the same
- **Whose hands** : the capacity is the SP of one person (ADR-0029). Work handed to team members could only be kept out of milestones, so the plan could not show it
- **Carry-over** : actions left in an earlier milestone, not done, were missed when the next quarter was planned. The next quarter is planned before the current one ends, so "milestones that have ended" finds nothing at that time

## Decision

The five are decided together, since each changes how the ledger reads (`ledgerOf`, the plan scene, `milestone ls`, `shape`).

- **A problem holds `cost`** : the hours a week the team loses to it today, one number (`8`) or a range (`[8, 20]`). Its grounds go in the body. No field for how sure it is: a range says that
    - The returns of a goal are the sum of the `cost` of its problems (main and also). Problems without `cost` are shown as not filled in, never read as 0, so goals whose problems cannot be counted per week do not sink to the bottom
    - Problems may count the same hours twice (two faces of one release, for example). The ledger says the sum may overlap when it adds two or more
    - The ledger writes the SP of the user and the hours a week of the team apart, and shows the weeks to pay back: the hours of the SP (about 4, 8 and 16 hours for 1, 2 and 3 SP, ADR-0029) over the returns. A range gives a range
- **A milestone holds `reserve`** : the SP kept back for interrupts not known yet. What remains is `capacity − reserve − budgets`. Interrupts already known are actions, put under a keep goal. The past interrupts are read by an AI tool from the tracker and shown to the user; chiken does not hold or count them (ADR-0069)
- **A milestone holds `draft: true`** : a draft. Its actions are shown as a draft in the ledger, the plan scene and `shape`, and not offered to start on the now scene. Taking the draft is removing `draft`. One draft is changed in place; there is no way to hold several drafts
- **An action holds `hand`** : `self` (the default) or `team`. Only `self` actions use the capacity and count against budgets. `team` actions can be put in milestones and are shown on a row of their own, with no capacity. This changes ADR-0029, which kept members' work out of milestones
- **Carry-over** : the ledger of a milestone lists the actions in milestones that start before it and are neither done nor dropped, whether or not those milestones have ended. `shape` lists them too. Moving them is left to the user
- The format goes up to 13. An older chiken would warn of unknown fields and read a draft as decided and team work as the user's

## Options considered

- **Write the returns on the goal** : not taken. The time is lost to problems, and a goal bundles them. Writing it on both would hold it twice
- **A field for how sure the returns are** : not taken. A range says it, and a number of sureness would look more exact than the estimate
- **Count interrupts from the tracker in chiken** : not taken. The tracker marks only the first of a chain of interrupts, so a count is smaller than what happened, and chiken does not read other tools (ADR-0069)
- **Hold drafts in another file or another milestone** : not taken. Taking the draft would mean copying it over, and `milestone` would have two kinds of values
- **Names of the people, or a value between self and team** : not taken. What the plan needs is whether the user's hands do it. Work the user designs and a member builds is split into two actions
- **Only the milestone just before, or only milestones that have ended, for carry-over** : not taken. The first misses what is left from two quarters back; the second finds nothing while the next quarter is planned
- **Move carry-over to the next milestone by itself** : not taken. Whether to carry it is the user's decision

## Consequences

- The ledger answers "what does this goal return for what it costs" and "how much is left after what is kept back", and shows team work and carry-over beside the user's plan
- Data folders move to format 13 with `chiken migrate`. Migrating writes only the format
