---
id: P07
area: release
origin: self
before:
  - {id: P03, kind: pre, reason: Until tests get faster, we cannot ship every day}
  - {id: P04, kind: ease, reason: If table changes do not stop things, we can ship on any day}
updated: 2026-12-02
goals:
  - id: G01
    reason: Not being able to choose the day is the problem itself
---

# Choose the release day freely

## Now

- Only one bundled release a week
