---
id: AP01
origin: ai
problem: P02
option: Q02
updated: 2026-01-10
---

# Run DDL with short waits and retries

## Why it may work

Most locks come from long waits, so cutting waits short and repeating lets a change run without stopping.
