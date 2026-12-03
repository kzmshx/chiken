---
id: conf/talk3
medium: talk
taken: skimmed
title: Make E2E tests faster
org: Demo
who: Jiro Demo
at: 2026-01-16T11:00+09:00
sum: Running E2E tests in parallel and quarantining the flaky ones.
points: [Parallel runs cut 40 minutes to 15, Flaky tests are quarantined in a separate lane]
insights:
  - {n: 1, text: "They ran E2E tests 8 in parallel and quarantined flaky tests in a separate lane, and 40 minutes became 15.", kind: fact, author: external, to: [{id: P03, reason: An example of cutting test time to less than half with parallel runs and quarantine}, {id: P07, reason: Faster tests make it easier to choose the release day}, {id: A003, reason: We can try 8 parallel runs with quarantine as is}]}
refs:
  - {id: e2e-flaky, kind: refer, reason: The talk introduced an article that counted flaky tests}
---

# D2-1100 Make E2E tests faster
