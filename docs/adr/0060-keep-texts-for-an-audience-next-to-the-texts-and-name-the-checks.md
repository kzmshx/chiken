---
status: accepted
date: 2026-12-04
components:
  - export
  - store
  - domain
---

# Keep texts for an audience next to the texts, and name the checks

Changes the part of [ADR-0011](0011-decide-what-to-export-with-groups-and-rules.md) that keeps replacements of texts, such as the home description, in the named rules. Groups, `include`, `exclude` and the checks themselves stay as they were.

## Context and problem

- A named set in `rules` of `chiken.yaml` held two different things: texts shown to whom an export is for (`lead`, `areaSum`, `priorityText`), and checks that keep personal words from going out (`replace`, `drop`, `forbid`)
- The texts are close to the body of notes: AI usually writes them, and they run to several lines. Kept in the settings file a person edits, they made `chiken.yaml` hard to read
- The checks are settings, but the name `rules` did not say what they do, so what `replace`, `drop` and `forbid` were for had to be looked up
- A text for an audience sat far from the text it stood in for (the description of an area in `areas.md`, the view of where to start in `priority.md`), so changing one left the other behind

## Decision

- What is split is what a field does, not who wrote it. chiken cannot tell who wrote a file, since people and AI call the same CLI; who wrote an item stays in the marks of the data (`origin`, `author`, `by: ai`)
- `chiken.yaml` holds settings only. The named sets are renamed `checks`, and an export points to one with `checks: <name>`. A set holds `replace`, `drop` and `forbid`, the last stop against letting personal words out of an export handed to others. Running them is chiken's job, since it writes the export: left to another tool, every export would need another step
- The name of a set of checks is also the name of whom the export is for. A text written for them is kept next to the text it stands in for, under that name
    - The description on the home: `lead` of the export, next to its `title` and `subtitle`
    - The description of an area: `sumFor: {<name>: …}` of the area in `areas.md`, next to `sum`
    - The view of where to start: `for: {<name>: [...]}` in the frontmatter of `priority.md`, next to `text`
- Format 11. `chiken migrate` renames `rules` to `checks` in place and moves each text next to the one it stands in for, so the exports look the same

## Options considered

- **One file for people and one for AI** : not taken. chiken cannot tell who wrote what, so the split would be only a promise, and a person fixing a text the AI wrote would put their words in the file for AI
- **A note per audience (`audiences/team.md`) holding its texts and its checks** : not taken. The texts and checks of one audience would sit together, but each text would sit far from the one it stands in for, and one would be left behind when the other changes. It also adds a folder
- **Keep the shape and only rename and describe the fields** : not taken. No migration would be needed, but texts the AI writes would stay in the settings a person edits

## Consequences

- `chiken.yaml` holds only settings, and its schema describes the three checks with examples
- A text for an audience is changed where the usual text is, and both are seen at once
- Data folders of format 10 are moved with `chiken migrate`
