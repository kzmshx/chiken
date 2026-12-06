---
id: G01
kind: improve
origin: self
budget: {2027Q1: 6}
updated: 2026-01-10
---

# No manual DDL at release

## Target state

On any day, table changes can go out without anyone watching.

## Done when

1. A release with a table change goes out with no one watching the database
2. A failed change is rolled back without a hand-run step
