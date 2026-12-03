---
status: accepted
date: 2026-12-03
components:
  - cli
stories:
  - S11
  - S01
  - S09
---

# Keep how to write each item in one guide for AI

## Context and problem

- AI writes most of the names, body sections, insights and reasons of a data folder that the user did not write themselves (`origin: ai`, `author: ai`, `by: ai`)
- How to write them was decided only in places, inside the guides of the tasks: the name of a goal (`agents/goal.md`), the fields of a source note (`agents/ingest.md`) and reasons (`agents/review.md`). Nothing said how to name a problem, an approach or an action, how to write an insight, or in which register
- In a real data folder, action names held two or three pieces of work, and insights written by AI were longer than those from sources and held undecided matters and proposals, which are not insights

## Decision

- `chiken agents write` (`agents/write.md`) is the one place that says how to write each item: the rules for everything (the language of the data folder, the plain form in Japanese, one thing per item), and the name and body sections of goals, problems, approaches and actions, insights, reasons and source notes
- The other guides point to it instead of holding their own rules. The overview asks AI to read it before writing
- The rules are for what AI writes. Names and sections with `origin: self` and insights with `author: self` stay the user's own words
- The lengths (about 40 characters in Japanese for an action name, about 120 for an insight) are guides for splitting, not limits the check enforces

## Options considered

- **Keep the rules in each task guide.** A rule for insights is needed in ingest, record and review alike, and would be copied three times and drift
- **Warn on long names and insights in `chiken check`.** Left for later, after the rules have been used for a while

## Consequences

- Entry skills need no change: they point to `chiken agents`, which lists the new topic
- Data written before this guide is not rewritten. Fixing it is work on the data folder, done when the user asks
