---
status: accepted
date: 2026-12-03
components:
  - domain
  - i18n
  - data
  - export
---

# Keep the English names of values in the domain so that it depends on nothing

## Context and problem

- ADR-0045 put the mental model of the user in `src/domain/` and said it should depend on nothing. Two dependencies were left
- The domain model read the English catalog (`src/i18n/en.ts`) for the English names of the fixed values and the default English section headings, to write them into the descriptions of the docs and the JSON Schema, and read the list of languages from `src/i18n/`. ADR-0028 had moved the display names out of the value lists into the catalogs
- The types of the domain held the data handed to the screen (`Payload`), and the knowledge base had a field for the coordinates of the diagrams (`flow`), which the export adds for the screen

## Decision

- The English names of the fixed values (`VALUE_NAMES`), the default English section headings (`DEFAULT_HEADINGS_EN`) and the languages (`LANGS`) live in `src/domain/fixed-values.ts`, next to the values and the section keys. The English catalog takes them from there, so it still defines every key and the Japanese catalog still translates them. This replaces the part of ADR-0028 that kept only the keys in the value lists
- `Payload` and the types that only the screen reads (`Front`, `EditInfo`, `CollectionInfo`) move to `src/screen/payload.ts`. The knowledge base has no `flow`; the screen receives `LaidOutKnowledgeBase`, a knowledge base with the coordinates of its diagrams
- `domain` has no allowed dependencies in the structure model

## Options considered

- **Move the Japanese names into the domain too, next to the English ones.** One place for both words, like the glossary, but it moves most of the Japanese catalog and changes how the screen looks words up, for no gain in the domain
- **Write only the keys in the descriptions of the docs and the JSON Schema.** The domain would need no names, but the docs and the schema would lose the words users see

## Consequences

- The docs, the JSON Schema and the screen are unchanged
- A new fixed value gets its English name in `fixed-values.ts` and its Japanese name in `ja.ts`; a missing one is a type error as before
- Code that builds or reads what the screen receives imports it from `src/screen/payload.ts`
