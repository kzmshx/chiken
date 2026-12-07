---
status: accepted
amended-by:
  - ADR-0076
  - ADR-0094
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

# Read a milestone in two rows, the user's hands and the team's

> Amended by ADR-0076 (2026-12-06): `hand`, `teamCapacity` and the team's row of the ledger are removed. chiken counts the user's hands only.

## Context and problem

- ADR-0071 let an action be the team's (`hand: team`) and kept it out of the capacity of the user. It decided only that. Planning a quarter with it, the user's plan read well, and everything that depends on the team did not
- **The team's room** : the team row of the ledger showed its SP with nothing to compare it to. Whether the team's work fits was worked out in a table outside chiken, from what the members had done in past quarters. The plan of a user who decides and lets the members build broke there first, before the user's own capacity
- **Goals lost their SP** : a goal whose actions moved to the team showed none of them. Its budget stayed, so the milestone read as full while SP was left. A goal with only team actions read as having nothing in the milestone
- **Payback** : the weeks to pay back divided the hours of the user's SP alone. A goal whose returns come only after the team builds and a question is settled read as the cheapest
- **Whose hours** : `cost` is the team's hours. Hours other people lose (the engineers of another team waiting for a release) could not be written without being added to the team's
- **Risk** : a goal chosen to stop incidents loses few hours a week and read as the worst on a ledger of hours alone
- **Reserve** : one number, with no word of what it is kept for
- **Carry-over** : an action the user expects to finish before the next milestone starts stayed in its carry-over with no way to say so

## Decision

The ledger reads in two rows: what the user's hands do, against the capacity, and what the team's hands do, against the team's room. Amends ADR-0071 where it kept the team row without capacity.

- **A milestone holds `teamCapacity`** : the SP the team can give to the work of this map in the milestone, one number or a range (`[15, 40]`), since what members can give swings with interrupts. The ledger compares the team row with it: over the upper end is over, over the lower end says it fits only in a good quarter. What members gave in past quarters is read by an AI tool from the tracker and shown to the user; chiken does not count it (ADR-0069)
- **Each goal shows both rows** : the user's SP and the team's SP. A goal with only team actions is a goal in the milestone. Team actions and carry-over are grouped by goal, not by problem
- **What remains** : `capacity − reserve − Σ max(budget, the user's SP) − the user's SP outside goals`. A budget is a placeholder until actions are put in and sized; once the user's SP passes it, the SP counts. Goals whose budget is above the user's SP are marked (budget left, often because the work went to the team), as well as goals over budget. Where the budget equals the user's SP, the budget is not shown
- **Payback** : the hours of the user's and the team's SP over the returns. Each goal lists what its returns wait on: open questions under it, and team actions in it not done
- **A problem holds `outsideCost`** : the hours a week people outside the team lose to it, a number or a range like `cost`. The ledger sums it apart and never adds it to `cost`
- **A problem holds `risk`** : `high`, `medium` or `low`, with its grounds (what happened, how often) in the body. A goal shows the highest risk of its open problems beside its returns. Hours and risk are not put on one scale
- **A milestone holds `reserveNote`** : one line on what the reserve is kept for
- **An action holds `due`** : the day the user expects it done. In the ledger of a later milestone, carry-over whose `due` is before that milestone starts is listed apart as expected to finish, and does not count against what remains. Once `due` has passed and the action is not done, it is carry-over again
- The format goes up to 14 (with ADR-0074)

## Options considered

- **A place for maintenance work in a milestone without a goal** : not taken. An action can sit directly under a keep goal (ADR-0029); one keep goal is lighter than a second kind of container
- **SP per ticket** : not taken. It would need chiken to read the tracker (ADR-0069). An AI tool compares the SP of an action with its tickets
- **Weeks or phases (early, middle, late) inside a milestone** : not taken as values. The depth of the chain of prerequisites gives the order, and the plan scene draws where the user's work hands over to the team's
- **The capacity of each member** : not taken. What the plan needs is whether the team's work fits, not who does it (ADR-0071)
- **Risk as hours (expected hours lost to incidents)** : not taken. The estimate would look more exact than it is, and it would hide that the goal was chosen for another reason

## Consequences

- The ledger answers whether the team's part of the plan fits, and does not read a goal as cheap or full when its work is the team's
- `ledgerOf` takes the day, for `due`
- Data folders move to format 14 with `chiken migrate` (with ADR-0074)
