---
status: superseded
superseded-by: ADR-0011
date: 2026-11-30
components:
  - export
---

# Export separately for oneself and for the organization, remove what the organization must not see by rules, and stop the export when a forbidden word remains

Replaced by [ADR-0011](0011-decide-what-to-export-with-groups-and-rules.md). Instead of fixing two kinds, "for oneself" and "for the organization", each export decides with groups and named rules.

## Context and problem

A data folder mixes text from one's own notes, personal policies and talk about tools used personally. It is a problem if these go into a map handed to the team. Checking by eye every time lets things slip through.

## Decision

- Each export sets `audience` (self / org). An export for the organization removes the following
  - Problems, actions and insights with `share: self`
  - Insights of sources taken as "slides or summary only" (when `firsthand: true`, because one can explain only what one heard, watched or read oneself)
  - Text of insights and sessions that contains the word for "me" or a forbidden word
- Replace words with `org.replace` in `chiken.yaml`, and stop the export if a word in `org.forbid` remains in the HTML, the data or the report
- Allow only self or org as values of the sharing range, and stop at the check on a misspelling (so that a misspelled item does not go out to the organization)

## Options considered

- **Make the organization version by hand**: rejected. The data would be doubled and would drift apart with every edit

## Consequences

- Both can be exported from the same data folder. Leaks are stopped by rules, but words not in the rules are not stopped, so forbidden words are added as they come up
