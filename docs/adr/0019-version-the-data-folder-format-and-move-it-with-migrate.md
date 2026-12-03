---
status: accepted
date: 2026-11-30
components:
  - store
  - cli
---

# Version the data folder format and move it with migrate

## Context and problem

0.2 changes the shape of the data folder (ADR-0013, 0015, 0016 and 0018). When the shape changed before (`share` to `groups`, `org` to `rules`), the check only found the old fields and described the fix in a sentence, and moving was done by hand. Only the fields that had been remembered could be found, and moves were missed in other people's data folders.

## Decision

- Write the version of the data folder format in `format` of `chiken.yaml`. Without it, the version is 0 (the shape before versions). The current version is 1
- `chiken migrate [--dry-run]` runs the steps one version at a time, from the version of the data folder up to that of chiken. The writes go through the same transaction as other commands (backup, check, roll back if errors increased)
- `--dry-run` only shows the files and lines that would change and does not write. Other writing commands also accept `--dry-run`
- The check reports an old version. A data folder with a newer version than chiken is not read, and chiken stops
- `chiken init` writes the current version
- Steps from 0 to 1: write the version, move `share: self` to `groups: [private]`, move `org` to `rules.team` (adding a `drop` that removes sentences containing the Japanese word for "myself", as the old export for organizations did), and move `audience` of exports to `exclude: [private]` and `rules: team`

## Options considered

- **Keep the check describing the fix**: rejected. Moves get missed, and every change of shape adds work for people
- **Have no version and detect old shapes to move them**: rejected. Some changes cannot be detected (fields whose meaning changed)

## Consequences

- Each release of chiken that changes the shape adds one migration step
- A migration may tidy how note frontmatter is written (such as lists on one line) into the style chiken writes
