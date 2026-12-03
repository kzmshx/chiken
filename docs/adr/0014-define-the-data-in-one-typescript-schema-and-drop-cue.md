---
status: accepted
date: 2026-11-30
components:
  - schema
  - model
  - data
  - devtools
---

# Define the data once in a TypeScript schema, and drop CUE

Went into 0.1.5. Replaces [ADR-0006](0006-define-the-domain-model-in-cue.md).

## Context and problem

The domain model was written in `schema/model.cue` and `check.cue` and checked with `cue vet`. An environment installed from npm has no CUE, so the checks were skipped and the result of the check differed by environment. In 0.1.3 the rules for values and shapes were also written in `node/root/check.ts` to make the results match, but the same rules now live in two places and will drift apart. The types (`src/types.ts`) are also kept in line by hand separately.

## Decision

- Write the definition of the data (the fields of each file in the data folder, the built map, `chiken.yaml`) in one place with a TypeScript schema library (zod or valibot, decided during the 0.2 work)
- Make the following from the one definition
  - Run-time checks (the same result in every environment)
  - TypeScript types
  - JSON Schema (frontmatter completion and warnings in editors, a form other tools and skills read)
  - The domain model diagram and the term table (the Japanese names are held as schema descriptions)
- Rules that span files (broken references, cycles of order) go in `check.ts`
- Remove `schema/*.cue`. The structure model (`architecture/*.cue`, `pnpm arch`) is a development tool, so it stays in CUE, and CUE in mise stays for it
- Split the definition into `schema/model.ts` (the map), `schema/files.ts` (the fields of each file in the data folder) and `schema/vocab.ts` (the lists of fixed values; the screen uses it too, so it does not import zod). JSON Schema is written to `schema/json/` and included in the npm package

## Options considered

- **Make `check.ts` the source of truth and keep CUE only for the diagram**: rejected. The same rules would stay written in two places
- **Bundle CUE as wasm**: rejected. The package becomes large and slow, and types and JSON Schema would still have to be prepared separately

## Consequences

- Checks, types, JSON Schema and the diagram come from one definition, so they do not drift apart
- `schema/model.cue`, `check.cue` and the tool that makes the diagram (`tools/diagram.ts`) need to be rebuilt
- `model.cue`, which was put in the zip, was replaced with JSON Schema (`data/schema.json`)
- The check's messages about values and shapes are made from the Japanese names and descriptions in the definition (for example, a message that the taken of source conf/talk1 has a wrong value, liev, listing live / watched / read / skimmed)
