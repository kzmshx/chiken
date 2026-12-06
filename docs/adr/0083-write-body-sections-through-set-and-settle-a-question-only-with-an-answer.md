---
status: accepted
date: 2026-12-06
components: [cli, operations, domain]
stories: [S14, S09]
---

# Write body sections through set, and settle a question only with an answer

## Context and problem

Tending one goal end to end showed that the texts of a body are where the decisions live, and that the CLI could not reach them. The answer of a settled question decided the end of a goal, which actions it needed and where the work branched, yet `show` did not print it and no command wrote it: the AI edited notes by hand, and one answer sat under a heading with a note after it, so chiken did not read it and the question looked settled with nothing decided. Only "why it is a problem" had a setter (`problem set <ID> why`), a special case. A question could be settled with nothing chosen and no answer, and settled while an action it needed was still to do.

## Decision

- `set` writes every section of the body of a goal, problem, approach, action and question, by its section key (`chiken question set Q02 answer "…"`). The text replaces the whole section; an empty text removes it. The special case for `why` of a problem becomes one case of this
- On a problem with `origin: self`, the sections `now`, `concern` and `own` are the user's words and stop without `--force`, as renaming an owner-named item does
- `show <ID> --text` prints the sections under their headings. A question always prints its criteria and answer
- Setting a question `status settled` stops when nothing is chosen and no answer is written
- The check warns `settled_open_input` when a settled question still needs an action that is to do or a question that is open
- `show <goal> --gaps` counts the actions of a problem bound with also wherever they sit, so such a problem is no longer listed as having no action

## Options considered

- **A command per section (`question answer Q02 …`)**: more commands for the same act, and the apply files of AI tools would need one shape per section. Not taken
- **Edit the notes by hand, and only warn**: what was in place. The warnings came after the fact, and the hand edits drifted from the headings chiken reads. Not taken
- **Block settling while an input is to do**: some decisions are made without waiting for every input. A warning lets the user choose between unlinking the input and opening the question again. Not taken as an error

## Consequences

- Detailing, settling and recording a decision become commands that `apply` can carry, so a whole tending pass can be written and checked with `--dry-run`
- Existing settled questions without an answer stay readable; the check keeps warning `answer_missing` for them
- The end conditions of goals and approaches, and the history of splits and merges, are still prose; they are the next steps
