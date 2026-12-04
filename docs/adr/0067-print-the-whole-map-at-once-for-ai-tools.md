---
status: accepted
date: 2026-12-04
components:
  - domain
  - cli
stories:
  - S05
  - S08
  - S14
---

# Print the whole map at once for AI tools

## Context and problem

- An AI tool that plans with a data folder needs the whole map at once: which problems each goal has, which actions are under them with their SP and milestone, what each action waits for, which questions are open and what they wait for
- The CLI showed it only in pieces. `show` gives one item. `<noun> ls --json` gives one kind, with some of its fields (`action ls` has no SP, milestone, approach, needs or option). Nothing gave the links together
- A question is written in three places: its parent in the question, its options in the actions and approaches (`option`), its inputs in the links to it. Gathering them took a script
- So AI tools opened the screen and read it from screenshots, which is drawn for people and loses either the text or the lines, or wrote their own script over the frontmatter. One such script (30 lines to read, 40 to print a tree) held a map of 160 items at once and made a review of six goals possible, but it depends on the files directly and can break whenever the format goes up

## Decision

- `chiken dump` prints every item and every link at once. It reads only, and sits with `show` and `search` as a command across kinds (ADR-0017)
- With `--json`, the data is
    - `items`: goals, problems, approaches, actions and questions, each with the fields of the model under the same names as `show --json`. The main parent, also, option and chosen stay fields of the item
    - `links`: one entry per link, `{type, from, to, kind, reason, main}`, in the direction of `link --from --to` (earlier → later, goal → problem, input → question, insight → what it supports, referring → referred source). A link is written on one side only, and appears once
    - a question also gathers its `parent` (`{type, id}`), its `options` (`{id, state}`) and its `inputs` (`{id, reason}`); an approach has the `status` its actions make
    - `milestones`, `areas` and `contexts` from `chiken.yaml`
- Texts of the body (the state of a goal, the sections of a problem, why, verify, until and the detail of an action, the criteria and answer of a question) come only with `--text`. They are not read to grasp the map, and they more than double the output
- Sources, sessions and insights, with insight links and source links, come only with `--insights`. In the data folder that motivated this, 160 items have 750 insights, which make four fifths of the output (70 KB without them, 620 KB with them)
- Without `--json`, it prints the tree one line per item (`ID [kind,status,origin,sp,milestone,option] name needs=… also=…`), questions under their parent and items with no parent at the end, for a person in the terminal
- The guide for AI tools (`chiken agents`) says to read `chiken dump --json` to grasp the whole map, not the screen or the files one by one

## Options considered

- **Add all fields to `<noun> ls --json`** : not taken. It takes one call per kind, and the links and the gathered questions have no place there. `ls` stays a command for listing a filtered kind
- **Answer questions of shape as well (problems with no goal, goals over budget, actions held back and why, the transitive prerequisites and their depth), and a diff from a point in time** : left for later. With the whole map in hand, an AI tool can count these on the spot; which ones are worth building in will show from use
- **Include texts and insights by default** : not taken. They make the output ten times larger for a use that does not read them

## Consequences

- An AI tool reads the map through a contract that follows the format, instead of a script over the files or a picture of the screen
- The JSON of `dump` is part of the versioned contract of the CLI: renaming a field or turning a link around is a breaking change
