---
status: accepted
date: 2026-12-03
components:
  - domain
  - operations
  - store
  - export
  - cli
  - server
  - runtime
  - devtools
---

# Lay out the code by layer and match components to directories

## Context and problem

- The code lived in `node/` (the Node side), `schema/` (data definitions) and `src/` (the screen). The names said where the code runs, not what it is for
- `schema/` held both the mental model of the user (the domain model, the fixed values, the glossary) and the shape of the files in a data folder, and the stories lived apart in `architecture/`. What the user thinks in and how it is stored were in one place, and the source of the mental model was split across two
- Names did not tell roles: `node/root/` (the data folder after the old word), `ops.ts`, `tx.ts`, `md.ts`, `lib/`
- The structure model listed files one by one, so a component and a directory did not match, and a new file needed a new line in it
- `tools/` mixed checks, generators and development scripts

## Decision

- `src/` holds all the code, one directory per layer:
    - `domain/`: the mental model of the user. The glossary, the domain model, the fixed values, the types, the stories, what is worked out from the links, and the rules of a knowledge base. It knows nothing of files
    - `operations/`: the edits of a knowledge base
    - `store/`: keeping a knowledge base. Only `store/markdown-folder/` knows files: the shape of the files, reading, rewriting frontmatter, the transaction, the check, formats and migration, the scaffold
    - `export/`, `cli/`, `server/`, `i18n/`, `runtime/`
    - `screen/`: the screen, with `screen/payload.ts` as the shape of the data it receives
- The direction of dependency is `cli` and `server` → `operations`, `store`, `export` → `domain`. `domain` does not import `store`, `export`, `cli` or `server`, and code outside `screen/` imports only `screen/payload.ts` from the screen
- The id of a container in `architecture/components.ts` is the name of its directory (`src/<id>/`), and its range is the whole directory. Inside the screen, components still list their files until the screen is split into directories
- Files are named by role in the words of the glossary, without abbreviations: `operations.ts`, `transaction.ts`, `frontmatter.ts`, `scaffold.ts`, `fixed-values.ts`, `levels.ts`, `insight-links.ts`
- `tools/` is split into `check/`, `generate/`, `dev/` and `hooks/`
- The move changes no behavior. Splitting the large files (`operations.ts`, `check.ts`), removing the leftover imports from `domain` to `i18n` and `screen/payload.ts`, splitting the screen into directories, and generating parts of `docs/data-layout.md` follow as separate changes

## Options considered

- **Keep `node/`, `schema/` and `src/` and only split inside.** Smaller diff, but the domain model and the file layout stay together under `schema/`, and the names still say where code runs
- **Name the layer after the data folder (`data-folder/`).** Matches the word users meet, but ties the domain to files and directories. The folder shows up where it is real, in `store/markdown-folder/`
- **Put the stories in `architecture/`.** They are about what the user looks at and decides, which is the domain, not the structure of the code

## Consequences

- Where a file belongs, and what it may import, can be read from its path
- A new file inside a container needs no change to the structure model
- Paths in comments, rules and docs moved with the code. Old ADRs keep the paths of their time
- `domain` still imports `i18n` (the English names of fixed values) and the type of the diagram coordinates from `screen/payload.ts`. The structure model allows both for now, and the next change removes them
