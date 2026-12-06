# Action template

The form of an action with details (`actions/A001 name.md`). A "## Steps" section in the body makes it an action with details, and the whole body is shown in the detail panel. For the frontmatter fields see "Actions" in [data-layout.md](data-layout.md). Keep the headings in this order; sections not needed can be removed.

```markdown
---
id: A001
kind: try
origin: self
problem: P01
updated: 2026-01-10
---

# Name of the action

## What to verify

What, once known, moves the decision forward. In one sentence. A change action titles this section "What to change" and writes what it changes instead.

## Done when

What has to be in place for this action to be over.

## Why it may work

From which insights, and why, it looked likely to work.

## Premises

- What is already decided, what is needed

## Steps

1. What to do first
2. What to do next

## Diagram

The setup this action builds (or tries). Can be drawn with mermaid.

## References

- [Title of the source](URL). What was checked (date retrieved)
- [[Another note in the data folder]]

## Result

Written after trying. Numbers, decisions, and what to do next.
```
