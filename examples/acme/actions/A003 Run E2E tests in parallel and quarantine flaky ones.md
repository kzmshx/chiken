---
id: A003
kind: change
origin: ai
problem: P03
also: [P07]
needs:
  - {id: A004, kind: pre, reason: We first need the list of flaky tests}
updated: 2026-01-20
---

# Run E2E tests in parallel and quarantine flaky ones

## What to change

Whether CI time is cut in half

## Done when

CI takes less than 20 minutes

## Why it may work

There is an example where parallel runs and quarantine lowered both the time and the failure rate
