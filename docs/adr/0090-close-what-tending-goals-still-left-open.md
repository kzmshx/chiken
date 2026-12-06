---
status: accepted
date: 2026-12-06
components:
  - domain
  - operations
  - markdown-folder
  - cli
  - panels
stories:
  - S01
  - S08
---

# Close what tending goals still left open

## Context and problem

After ADR-0088, seven more goals and the whole map were tended with 0.37.0 on a real data folder. What still had to be worked around:

- The check and `show --gaps` disagreed: actions that move no end condition were only in the check, conditions nothing moves only in the gaps, so a goal whose main condition nothing moved passed the check
- `problem split` copied the reasons of the goal links of the problem, written for the other concern, and had no way to give another area
- A problem that loses no hours a week that can be counted could not say so: leaving cost out listed it as not set, writing 0 warned
- A choice between one option and keeping things as they are warned as having one option
- A why that only tells what was done with the item ("filed as a ticket") passed as grounds
- `--now` split "1,929/2,000" at its commas; `problem set now` took prose that the check then refused; `action split` could not be named with `as` in apply; closed problems were still warned for having no actions

## Decision

- The check warns about end conditions nothing moves (`end_unmoved`), and `show --gaps` lists the actions to do that move no condition (`noEndMoved`); both read one function
- `problem split --goals G01=<reason>` binds a goal with a reason of its own, and `--area` gives the new problem another area
- `cost: none` says a problem loses no hours a week that can be counted: it is not listed as without cost, and adds nothing to the returns
- `statusQuo` on a question says what keeping things as they are means, and counts as an option
- The tend guide treats a why that only tells what was done with the item as history
- `--now` takes one line each when the value has line breaks, and keeps a comma between digits that groups thousands; `set now` (and concern, own) turns lines written without bullets into bullets; `as` works for `action split`; closed problems are not warned for having no actions or links
- Format 18 (with ADR-0089)

## Options considered

- **Detect a why that only tells history in the check**: the words differ by language and by habit, and a wrong warning on the user's own reasons costs more than a missed one. Not taken; the guide tells the tending agent
- **Write the status quo as an action that is an option**: an action is work to do, and keeping things as they are is not. Not taken
- **Let cost be 0 without a warning**: 0 is often written when the cost is not known yet. Not taken

## Consequences

- A goal with end conditions passes the check only when every condition is moved and every action moves one
- A problem made by a split reads right without a second command
