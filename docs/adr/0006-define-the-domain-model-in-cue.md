---
status: superseded
superseded-by: ADR-0014
date: 2026-11-30
components:
  - schema
  - model
  - devtools
---

# Define the domain model in CUE, and make the diagram and the data checks from it

Replaced by [ADR-0014](0014-define-the-data-in-one-typescript-schema-and-drop-cue.md) (0.1.5).

## Context and problem

If the shape of the map built from a data folder (MapData) and its reference rules are held only as TypeScript types, broken references (such as an insight pointing to a problem that does not exist) cannot be checked, and the diagram has to be drawn by hand.

## Decision

- Write the domain model in `schema/model.cue`, and the rules that stop broken references in `schema/check.cue`
- The check (`chiken check`) and the export check the built map with cue vet
- `pnpm diagram` writes the diagram and the term table of `docs/domain-model.md` from model.cue

## Options considered

- **JSON Schema**: rejected. Reference rules (one of the IDs in a list) are hard to write

## Consequences

- cue is needed (installed with mise). The types (`src/types.ts`) and model.cue are kept in line by hand
