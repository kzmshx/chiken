---
id: P04
area: release
origin: ai
before:
  - {id: P06, kind: ease, reason: If each table has an owner, it is easier to agree on when to change it}
updated: 2026-01-20
---

# Changes to large tables cause locks

## Now

- An ALTER TABLE once stopped things for a few minutes
