---
status: accepted
date: 2026-11-30
components:
  - devtools
---

# Record decisions as ADRs and tie them to the structure model

[ADR-0033](0033-move-the-structure-model-to-typescript-and-write-stories-in-domain-terms.md) changed the part that writes the structure model in CUE to TypeScript (`architecture/chiken.ts`).

## Context and problem

chiken was rebuilt many times in a short period. When asked later "why is it in this shape", the answer could only be found by tracing the code and the conversation logs. It was also not clear which code a decision concerns.

## Decision

- Record decisions in `docs/adr/NNNN-<title>.md`, one decision per file. The frontmatter has `status`, `date` and `components` (the components it concerns), and the body has "Context and problem", "Decision", "Options considered" and "Consequences"
- Write the components of the code (containers and components) and the directions in which components may depend on each other in `architecture/chiken.cue`. `tools/arch.ts` (`pnpm arch`) checks that each file belongs to a component, that imports follow the allowed directions, and that ADRs point to existing components, and writes `docs/architecture.md` and `docs/adr/README.md`
- `pnpm arch why <file>` looks up the ADRs that concern a file

## Options considered

- **Keep decisions only in code comments**: rejected. The options not taken and their reasons are lost, and there is no place for a decision that spans several files

## Consequences

- The match between decisions and code is kept by the checks. Each time a file is added, it has to be decided which component it belongs to
