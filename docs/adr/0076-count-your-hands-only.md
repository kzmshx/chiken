---
status: accepted
date: 2026-12-06
components:
  - domain
  - markdown-folder
  - cli
  - plan
  - map
  - panels
  - home
  - i18n
stories:
  - S08
---

# Count your hands only

## Context and problem

- ADR-0071 let an action be the team's (`hand: team`), and ADR-0073 read a milestone in two rows: the user's hands against the capacity, and the team's against the team's room (`teamCapacity`), with the team's SP under each goal, handoffs between the two hands, and the team's actions in what the returns wait on
- Using it to plan a quarter, the user found that taking other people's work into account was a step too far at this stage: who is assigned what is the business of an application with users and permissions behind it, not of a folder of notes one person keeps. The user also does not mean to hand the work to anyone, and would rather not depend on other people's work
- The user decided that work assigned to members becomes the user's own, and that the data must stay readable

## Decision

chiken counts the user's hands only. Amends ADR-0071 (removes `hand`) and ADR-0073 (removes the team's row).

- **Data** : `hand` of actions and `teamCapacity` of milestones are removed. `chiken migrate` (format 14 to 15) removes `hand` (an action with `hand: team` becomes the user's own, kept otherwise as it is, with nothing added to its body) and `teamCapacity`
- **Ledger** : one row again, the actions against the capacity. Goals lose `teamSp`; what the returns wait on is open questions; the payback divides the SP of the goal. `team` leaves the ledger, `over_team_capacity` leaves the check
- **CLI** : `--hand`, `hand`, `--team-capacity` and `teamCapacity` go; `goal ls --milestone` shows the SP against the budget; `shape` loses `team`, `handoffs` and `waitsOnTeam`
- **Screen** : the plan scene loses the team's row, the team's SP and lists under goals, and the handoff marks in the chains of prerequisites (the chains stay, one a row); cards and rows lose the team mark; the filters lose hands; the panel and the milestone form lose their fields
- **What stays** : `outsideCost` (hours people outside the team lose to a problem: a value of the problem, not an assignment), `risk`, `due`, `reserveNote`
- **Capacity** : the SP of former team actions now counts against the capacity. A milestone that goes over is left over by the migration and reported by the check (`over_capacity`); the user stacks the work up, sees it go over, and then adjusts

## Options considered

- **Keep `hand` read-only** : not taken. The screen would keep saying whose hands an action is in, while the ledger counts one pair of hands
- **Note in the body that an action was the team's** : not taken. The user does not mean to hand it to anyone
- **Take former team actions out of their milestone in the migration** : not taken. Which to take out is the user's to decide on the plan scene

## Consequences

- One pair of hands, one capacity, one row. The ledger reads as it did before ADR-0073, with the returns, risk, hours others lose and carry-over expected done kept
- AI tools that read `team`, `teamSp`, `handoffs` or `waitsOnTeam` from the JSON find them gone (`chiken agents` says so)
- Data folders move to format 15 with `chiken migrate`; an older chiken refuses the newer format as before, so nothing is dropped unseen
