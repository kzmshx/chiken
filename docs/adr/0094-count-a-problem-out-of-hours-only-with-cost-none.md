---
status: accepted
date: 2026-12-07
components:
  - domain
  - plan
  - cli
stories:
  - S05
  - S12
---

# Count a problem out of hours only with cost none

## Context and problem

- A goal's ledger lists its open problems whose hours lost are not filled in (`noCost`), so that a missing number is never read as 0 ([ADR-0071](0071-read-a-milestone-with-what-it-returns-what-it-keeps-back-and-whose-hands.md))
- [ADR-0073](0073-read-a-milestone-in-two-rows-the-users-hands-and-the-teams.md) kept a problem with a `risk` or an `outsideCost` out of that list: writing either was read as leaving `cost` out on purpose
- [ADR-0090](0090-close-what-tending-goals-still-left-open.md) added `cost: none`, which says it directly. Since then there were three ways to say "not counted in hours": `cost: none`, a risk or others' time without cost, and nothing at all. The second could not be told from a cost forgotten on a problem that also has a risk, and the detail panel showed it as "Not set" while the ledger did not list it

## Decision

- Only `cost: none` fills in the hours lost of a problem that loses no time the team can count. A problem with a risk or others' time and no `cost` is listed as not filled in, like any other
- The file format does not change. A data folder with such problems sees them in the ledger and in `milestone ls` until it writes `cost: none` (`chiken problem set <problem> cost none`) or a number

## Options considered

- **Keep the exclusion** : not taken. It is a second way to say what `cost: none` says, and it hides a forgotten cost
- **Write cost none on migration where a risk or outsideCost stands alone** : not taken. Whether the team loses countable time is the user's call; a migration would make it for them

## Consequences

- One way to say a problem is not counted in hours. The ledger, `milestone ls` and the detail panel agree on what is not set
- Problems written as a risk only appear under "not set" once, until the user decides
