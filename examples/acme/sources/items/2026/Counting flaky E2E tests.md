---
id: e2e-flaky
medium: article
taken: read
title: Counting flaky E2E tests
org: Example Blog
at: 2026-01-10
url: https://example.com/flaky-e2e
sum: Recording flaky tests for a week before quarantining them.
points: [Record the failure rate for a week, The top 5 tests cause 80% of failures]
insights:
  - {n: 1, text: "After recording flaky tests for a week, the top 5 accounted for 80% of the failures.", kind: fact, author: external, to: [{id: P03, reason: Much of the slowness may come from a few flaky tests}, {id: A003, reason: Quarantine can be narrowed to the top few tests}, {id: A004, reason: An example where just recording showed the skew}]}
  - {n: 2, text: Tools that run table changes online avoid locks., kind: fact, author: external, to: [{id: P04, reason: Tools that avoid locks already exist}]}
---

# Counting flaky E2E tests
