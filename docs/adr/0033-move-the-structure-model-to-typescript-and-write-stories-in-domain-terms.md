---
status: accepted
date: 2026-12-02
components:
  - devtools
  - schema
---

# Move the structure model to TypeScript and write stories in the words of the domain model

Amends the part of [ADR-0001](0001-record-decisions-as-adrs-and-tie-them-to-the-structure-model.md) that writes the structure model in CUE.

## Context and problem

The guide for features and screens (when a user looks at which levels to decide what) was written nowhere. [ADR-0031](0031-make-the-screen-four-scenes-plan-now-map-and-library.md) divided the scenes by "what is decided when", but that "what is decided" is scattered over the bodies of ADRs. Written as prose, the words drift from the domain model (Japanese near-synonyms such as the words for "issue" and "task"). The links between concepts and the stories must not drift.

The models were also split across two languages. The domain model was TypeScript (`schema/model.ts`, [ADR-0014](0014-define-the-data-in-one-typescript-schema-and-drop-cue.md)) and the structure model was CUE (`architecture/*.cue`): `tools/arch.ts` collected facts into an intermediate file and applied the rules with the `cue` CLI. Stories use the words of the domain model and point to scenes of the structure, so they span both. Written in CUE, they would need another intermediate step that writes the word list from the TypeScript model into CUE, and that would be a source of drift. ADR-0001 gave no reason for choosing CUE, and ADR-0014 only said "keep it as CUE because it is a development tool".

## Decision

- Write the structure model in TypeScript. The types are in `architecture/model.ts`, and the components and externals in `architecture/chiken.ts`. The IDs of components and externals are a union type of strings, so a misspelled parent, dependency or counterpart is a type error
- The rules of `architecture/check.cue` become a function in `tools/arch.ts` (`violations`). Their content does not change. The shape of the ADR frontmatter (`status`, `date`, `superseded-by`), which the CUE types checked, is checked by the same function. The `cue` CLI, CUE in mise and the intermediate file (`.cache/arch-facts.cue`) are removed
- Stories go in `architecture/stories.ts`. One story is one deciding task, listed in the order of deciding. The fields are
    - `id`, `name` (the deciding task) and `when` (in what situation)
    - `sees` (what is looked at and the links), `groupBy` (how it is grouped), `weighs` (what the judgment weighs) and `avoid` (what is not shown)
    - `needs` (stories done before) and `scene` (the scene that supports it now; null if none)
- Tie the words of stories to the domain model
    - The types of values such as `sees` are built from `ENTITIES` in `schema/model.ts` (things: `Problem`, fields: `Action.sp`). Renaming something in the model makes the story references type errors
    - The type of `scene` is built from the scene values (`SCENES` in `schema/vocab.ts`). The scene values were moved from the screen state (`src/state.tsx`) to `schema`
    - Domain words in prose are embedded in the form `{Problem}` and replaced with the display name of the model when written out. If the name inside `{…}` is not in the model, `pnpm arch` stops
    - A list of near-synonyms (`SYNONYMS`) is kept, and `pnpm arch` stops if one appears in prose
    - Things not referred to by any story are listed in the output of `pnpm arch` and in the docs (without stopping)
- Add `stories` (optional) to the ADR frontmatter. Check that the stories it points to exist, and show the ADR as a decision related to the story table
- `pnpm arch` writes `docs/stories.md`. Do not edit it by hand
- Because the repository is public, stories are written in general terms. Concrete examples stay on the user's side

## Options considered

- **Keep the structure model in CUE and write stories in CUE too** : not taken. It needs an intermediate step that writes the word list from the TypeScript domain model into CUE. The intermediate is generated, so if generation is forgotten, old words pass
- **Write stories as Markdown prose** : not taken. Drifting words cannot be found by a machine
- **Leave the import direction rules to dependency-cruiser** : not taken. The rules are small and not worth one more dependency. Checking against the range of components, ADRs and stories has to be written in-house anyway
- **Write stories in a behavior notation such as Gherkin** : not taken. What we want to check is not the behavior of the screen but the match between deciding tasks and the words of the model, and they are not meant to run as tests

## Consequences

- The models are in one language, TypeScript, and `tsc` and `pnpm arch` check the domain model, the structure model and story references with the same tools
- The declarative way of writing rules (CUE comprehensions) is gone. The rules are gathered in one function in `tools/arch.ts`
- CUE no longer needs to be installed to clone and run
- When adding a story field, change the `Story` type and the table in `docs/stories.md` together
