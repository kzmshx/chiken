---
status: accepted
date: 2026-12-05
components:
  - domain
  - markdown-folder
  - export
  - cli
  - home
  - plan
  - map
  - panels
  - i18n
stories:
  - S06
  - S08
---

# Drop what no decision uses

## Context and problem

- Planning a quarter with 0.30.0, every field and figure on the screen was checked against one question: what decision does it serve. Some served none, and two said the same thing from two places
- **Hours spent on an action** : not filled in on any action of a real data folder of 130 actions, and shown as "0 hours" on the ledger, the panel and `milestone ls` all the same. What was spent is kept by the tracker
- **The status of a goal** : every goal of the same data folder was an idea. Whether a goal is being worked on is already said by the milestone (a budget or actions in the current one), so the status said nothing the ledger did not, and "goals in progress: 0" was always shown
- **Where to start (`priority.md`)** : a text an AI tool writes once, shown on the home scene above the figure chiken works out from the links of problems. The two disagreed once the links changed, and the text was the one out of date
- **Figures and columns** : the home counts of problems the user feels and AI proposals, sources and insights; the counts of later and earlier problems and of grounds in the problem list, which the diagram shows; the counts of insights and links on the cards of the now scene; the kind of a goal on every card, though nearly all are improve; the source a problem was found in and the context of an area, unused by a data folder with one context; a goal picker in the filters, a third way in beside the list of goals (ADR-0072) and the goal chip
- **Words** : the budget was called a budget, an allocation and an amount of work in different places. The hours a problem loses were "hours lost", "returns", "no cost" and `unpriced` in the screen, the CLI and the JSON

## Decision

- **Remove `hours` from actions** : `chiken migrate` moves a value, where there is one, into the body of the action as a line, then removes the field. The ledger, `milestone ls`, `goal ls` and the panels stop showing hours
- **A goal's `status` is `done` or `dropped`, or nothing** : nothing is a goal still open. Whether it is worked on now is worked out from the current milestone. `chiken migrate` removes `idea` and `doing`
- **Stop reading `priority.md`** : the home scene shows only what chiken works out. The check says once that the file is no longer read, and leaves deleting it to the user
- **Off the screen, kept in the data** : the kind of a goal is shown only for keep goals; the source a problem was found in and the context of an area are not shown; the home keeps only the count of insights bound to nothing; the problem list shows the hours lost, the risk and the SP in the current milestone in place of later, earlier and grounds; the cards of the now scene show the hands and the milestone in place of insights and links; the filters lose the goal picker
- **One name for one thing** : the budget is the budget (no allocation, no amount of work). The hours a problem loses are "hours lost" on a problem and "returns" on a goal, with "not filled in" (`noCost` in the JSON) for problems without them. The glossary, the catalogs, the CLI and the JSON use these names

## Options considered

- **Keep hours for calibrating estimates** : not taken. Calibration needs what was spent, which the tracker keeps; a copy in chiken was never filled in
- **Keep the status of a goal and fill it in** : not taken. It would say again what the milestone says, and go stale when it did not
- **Keep `priority.md` and mark it as old** : not taken. Two answers to one question, one of them by hand, will disagree again
- **Remove the found source and the context from the data** : not taken. Other data folders use them; only the screen drops them

## Consequences

- Fewer figures, each tied to a decision. AI tools reading `dump` or `--json` see the new names
- Data folders move to format 14 with `chiken migrate` (with ADR-0073). A goal written as `doing` by an older chiken reads as open
