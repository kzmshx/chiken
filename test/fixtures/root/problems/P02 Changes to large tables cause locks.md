---
id: P02
area: db
origin: ai
goals:
  - {id: G01, reason: Someone has to watch on release day because every change causes locks}
before:
  - {id: P01, kind: ease, reason: Splitting the API makes it easier to decide who owns each table}
updated: 2026-01-10
---

# Changes to large tables cause locks

## Now

- Every change causes locks
