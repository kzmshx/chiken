---
id: conf
kind: event
type: conference
name: Example Conf
dates: [2026-01-15, 2026-01-16]
summary:
  title: What we learned at Example Conf
  lead: "Three themes came up often: move in small steps, keep records, and make tests faster."
  themes:
    - name: Move in small steps
      sum: Move screens and services one at a time so they can be switched back quickly.
      items:
        - {name: Move screen by screen, sum: The switch is one line of routing., sessions: [conf/talk1]}
    - name: Make tests faster
      sum: Parallel runs and quarantining flaky tests.
      items:
        - {name: Run E2E tests in parallel, sum: 40 minutes became 15., sessions: [conf/talk3]}
---

# Example Conf
