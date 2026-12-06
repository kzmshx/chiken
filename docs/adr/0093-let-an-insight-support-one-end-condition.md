---
status: accepted
date: 2026-12-06
components:
  - domain
  - markdown-folder
  - operations
  - cli
  - export
  - panels
  - blocks
stories:
  - S11
  - S08
---

# Let an insight support one end condition

## Context and problem

- A goal or approach holds numbered end conditions, and actions and approaches say which one they move with serves ([ADR-0085](0085-hold-end-conditions-and-what-moves-them.md)). `link` and `serves` take `G04#3`
- An insight could only point at the whole goal. Writing research, the natural thing to say is often narrower: "this case shows why condition 3 needs a detour". `to: [G04#3]` was an error (missing goal), and the condition had to be named in the reason, where nothing could find it

## Decision

- The `to` of an insight takes `<goal or approach>#<n>`, as serves does. The file format does not change: `to` already holds IDs, and only accepts one more form, so the format number stays
- It is read as a link to the goal or approach (`to` the owner, `toEntity` its model) with the number of the condition (`end`). So everything that reads the grounds of an item counts it there: it is grounds of the goal or approach as well, and needs no second link to the goal
- Where links are shown or written, they use the written form `G04#3`: `insight ls`, `show`'s end conditions (with the insights behind each), `dump --insights`, the report, the dropped-links guard, and `untag`. `insight ls --to G04` lists the insights of its conditions too; `--to G04#3` only those of the condition
- `tag` and `insight add --to` stop on a condition the goal or approach does not have. A condition removed from the list by hand afterwards is an error of the check (`missing_end`), as for serves
- Removing the goal or approach drops these links with the others (the guard lists them); `rm --into` moves them to the other item as a whole, since the other item has its own conditions
- On the screen, the "done when" fold lists the insights behind each condition under what moves it, and an insight lists the condition with its text among what it supports

## Options considered

- **Hold `G04#3` itself as the target** : not taken. Every place that reads the insights of an item by its ID (grounds, gaps, the export's range, the goal page) would have to learn a second form, and an insight behind a condition would not count as grounds of the goal it belongs to
- **Only explain in the error to write the condition in the reason** : not taken. The reason is for people; the condition could not be listed on it or counted
- **A separate field (`ends:`) on the insight** : not taken. It would split what an insight supports into two lists that tag, untag and the guard would all have to keep together

## Consequences

- An insight linked to both `G04` and `G04#3` counts once among the grounds of G04
- The edit screen still adds goals and problems from the insight; a condition is linked with the CLI for now
