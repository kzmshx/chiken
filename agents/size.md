---
about: when the user decides what to start under a goal, size its actions as PBIs - split large ones through an approach, fold small ones into the steps of another, and set SP and the milestone
---

# Size the actions under a goal (chiken {{version}})

The general rules are in `chiken agents`. Read them first if you have not, especially "Levels".

Actions are sized only when the user decides what to start, under the goal they decided on. Do not size the whole data folder at once: backlog actions may stay unsized.

## 1. Show a table first

List the actions under the goal with `chiken action ls --goal <goal> --json` (and `chiken show <action>` for their bodies). For each action, propose one of these and show the table to the user. Do not change anything yet.

- **keep**: it fits one PBI. Propose the SP: 1 (about 4 hours), 2 (about 8 hours) or 3 (about 16 hours)
- **split**: it is larger than 3 SP. Propose the approach (the shared hypothesis, usually the action's own name and "why") and the PBIs, each with a name, what to verify, when it is done, and its SP (write them as in `chiken agents write`, Actions). Open questions become 1 to 2 SP "study" actions, and if the PBIs are alternatives, propose a question with them as options instead of doing them all
- **split off the first step**: the action is a bit too big, but its name and what it aims at should stay (often an action the user named). `chiken action split <action> --name <first step> --sp <SP>` adds the step as an AI action under the same parent and milestone, needed first by the action; then lower the SP of the action. No `--force` is needed, since the action's name does not change
- **fold**: it is smaller than 1 SP and its result is not evidence for anything else. Propose the action whose steps it goes into. SP has no 0.5: two half-SP actions (a lookup, a one-line fix) listed apart count as 2 SP and make the milestone look heavier than the work, so put them together into one action of the same problem, as its steps
- **goal**: it is as large as a direction of work, not a way. Propose leaving it out of this goal's PBIs and discussing it as a goal of its own

Also propose the milestone of each PBI (`chiken milestone ls`; if the quarter is missing, ask the user for its dates and add it with `chiken milestone add`), and compare the sum of SP with the goal's budget for that milestone and with what remains of the milestone's capacity (`chiken milestone ls`).

## 2. Apply only what the user takes

Write the rows the user takes as commands, one per line, in a file:

- split: `["action", "promote", "<action>", "--name", "<name of the first PBI>"]`, then `["action", "add", "--name", …, "--approach", "<approach>", "--kind", …, "--sp", …, "--milestone", …, "--verify", …, "--until", …, "--origin", "ai"]` for each other PBI. `promote` moves the name, the "why" section and the insights linked to the action to the new approach; the action keeps its ID, status, links and records and becomes the first PBI. Rewrite its "verify" and "until" for the first PBI in the body afterwards
- fold: `["action", "fold", "<action>", "--into", "<action>"]`. The body goes into the steps of the other action, and links, records and wiki links move with it. An action with `origin: self` needs `--force`; fold it only when the user said so for that action
- keep: `["action", "set", "<action>", "sp", "2"]` and `["action", "set", "<action>", "milestone", "<milestone>"]`

The new approach's ID is not known before `promote` runs. Name it on the promote entry with `"as"` (`{"cmd": "action promote", "args": ["<action>"], "flags": {"name": "<name of the first PBI>"}, "as": "$split"}`; for promote the name holds the new approach) and write `"approach": "$split"` in the action add entries after it, so one file does the split. Check the file with `--dry-run` first.

## 3. Report

Show `chiken goal ls --milestone <milestone>` (SP against the budget) and `chiken check`. A new approach with one action warns `approach_one_action` until its other PBIs are added. An action in a milestone without SP warns `no_sp`.
