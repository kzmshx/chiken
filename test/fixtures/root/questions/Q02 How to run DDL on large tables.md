---
id: Q02
origin: ai
status: settled
problem: P02
chosen: [AP01]
updated: 2026-01-12
---

# How to run DDL on large tables?

## Criteria

- Runs without anyone watching on release day
- Needs no new tool to operate

## Answer

Short waits and retries, because they need no new tool. Online schema changes stay as the next option if the retries fail.
