---
status: accepted
date: 2026-12-02
components:
  - domain
  - store
  - cli
  - export
---

# Name the data fields with the canonical English words

## Context and problem

ADR-0026 made the words of the CLI English. The direction is that the internal words are canonical in English, and the Japanese on the screen is their translation. But some data field names still clashed when read as English, or did not match the rest.

- `check` of an action (what to verify) was the same word as the command `chiken check`
- `done` of an action (the condition for being done) was the same word as the status `done`
- "Why it may work" had two names: `why` as a field, and `reason` in `sections` of `chiken.yaml`
- Only `taken_at` of a source was snake_case
- `notes` (impressions) of a source were still read, although since 0.2 the check only told the user to move them to impression insights (`kind: impression`, `author: self`)
- Sessions were split into "heard" and "read the slides only", so even sessions read in full (`taken: read`) showed as "read the slides only". `firsthand` of the export counted as firsthand anything taken other than `skimmed`, so there were two ways to split
- The links in `show --json` were `before` and `after` for problems, but `needs` and `enables` for actions

## Decision

Raise the format to 3 and move with `chiken migrate`.

- The action fields become `verify` (what to verify), `until` (done when) and `why` (why it may work). `verify` is the same word as `verify` of an insight (what can be verified). The options of `action add` become `--verify`, `--until` and `--why`
- Split `sections` in `chiken.yaml` into problem (`problem`: `now`, `concern`, `own`, `why`) and action (`action`: `verify`, `until`, `why`, `steps`). Both problems and actions have `why`, so the names would clash in a flat table
- Rename `taken_at` of a source to `takenAt`
- Remove `notes`. `chiken migrate` adds the impressions of a note as impression insights (`author: self`) at the end of its insights
- Split sessions by whether they were taken as something other than `skimmed` (`firsthand`). The screen words are "Heard or read" and "Slides only"
- Make the action links in `show --json` `before` and `after`, the same as problems, and raise the version of the JSON envelope to 2
- The words of the body headings (such as the heading for what to verify) do not change. Only the field names and the setting keys change

Along with this, names in the code were aligned with the nouns of the CLI (`InsightSource` to `Source`, `ProblemArea` to `Area`, the page ID `issues` to `problems`). This changes nothing users see.

## Options considered

- **Keep `check` and `done`, and tell the clashes apart by context**: rejected. AI easily confuses `chiken check` with `--check`, and `status done` with `--done`
- **Keep `sections` flat and name the reason of actions `actionWhy` or similar**: rejected. The headings of problems and actions are separate tables, so splitting them by kind is easier to read
- **Keep reading `notes` until 1.0**: rejected. The format version goes up, so the migration can move them all
- **Split sessions into three or more groups, out of heard live, watched a recording, read, and slides only**: rejected. How a source was taken can be seen in `taken` itself. The grouping of the session list can use the same single line as `firsthand` of the export

## Consequences

- This version of chiken cannot export a format 2 data folder until `chiken migrate` is run. The migration rewrites only `chiken.yaml` and the source notes that have `taken_at` or `notes`
- `action add --check` and `--done`, and `source set … taken_at`, no longer work. Rewrite scripts and notes for AI
- `version` of the `--json` envelope tells the shape of the action links in `show`
- The display name of the author `self` is the Japanese word for "me" (`author.self` of the Japanese catalog). Its English translation is "Me" (the catalog of ADR-0028)
