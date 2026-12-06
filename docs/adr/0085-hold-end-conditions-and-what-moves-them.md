---
status: accepted
date: 2026-12-06
components: [domain, operations, markdown-folder, cli, export]
stories: [S01, S08]
---

# Hold end conditions, and what moves them

## Context and problem

Tending one goal end to end showed that nothing measured whether an action helped its goal. The target state of a goal was one sentence; the actions under its problems were counted under it whether or not they moved that state, so there were no grounds to take any out. An approach had no end either, and an action named like the approach grew to carry the end of the whole approach (an umbrella action). Asked how the body of an action should be laid out, the user named four things to read from it: its grounds, its role, its content and its done condition. The role, what the action is for in the goal, had no place: it leaked into "what to verify" and "why it may work", together with the history of splits.

## Decision

- Goals and approaches get a "done when" section (`until`). Its numbered items (`1. …`) are the end conditions, pointed to as `G04#1` and `AP08#2`. The number is read as written, so reordering the list renumbers nothing
- Actions and approaches hold `serves`: the end conditions they move, alone or with a reason. This is the role of an action. `chiken link --from <action or approach> --to <goal or approach>#<n> [--reason …]` writes it; unlink removes it
- The check stops a `serves` to a condition that is gone (`missing_end`), tells one outside the goal or approach the item is under (`serves_outside`), and, for an open goal with end conditions, counts the actions to do under it that move none, directly or through their approach (`no_end_moved`)
- `show` lists each condition with what moves it, `show <goal> --gaps` lists the conditions nothing moves, `dump` gives `serve` links
- Removing a goal or an approach drops what moved its conditions; folding an action moves what it moved to the target
- Format 17. For this decision only the version is rewritten; the same format renames the content heading of change actions ([ADR-0086](0086-title-the-content-of-an-action-by-its-kind.md))

## Options considered

- **Conditions in the frontmatter with numbers (`ends: [{n, text}]`)**: the text is prose and belongs in the body, where the user reads and edits it. Not taken
- **Number the conditions by their position in the list**: reordering or inserting one would silently point every link at another condition. Not taken
- **A body section for the role of an action**: prose that the tools cannot check, and the role is already a relation to something above. Not taken; the reason on the link holds the prose
- **Warn about every action under any goal**: noisy for goals that have not been given conditions yet. The warning starts when a goal has them

## Consequences

- A goal can be tended against its conditions: actions that move none are named, and conditions nothing moves show up as gaps
- The prose of existing goals is not changed; conditions are written when a goal is tended
- The screen does not show conditions or what moves them yet; they are read with `show` and `dump`
