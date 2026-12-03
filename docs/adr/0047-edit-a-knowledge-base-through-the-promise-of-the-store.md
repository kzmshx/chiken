---
status: accepted
date: 2026-12-03
components:
  - operations
  - store
  - markdown-folder
  - cli
---

# Edit a knowledge base through the promise of the store

## Context and problem

- The edits (`node/root/ops.ts`, then `src/operations/operations.ts`, 602 lines) held both the rules of each command and the handling of files: paths and file names, checking that a file exists, repointing wiki links, and rewriting `chiken.yaml` and `areas.md` as YAML documents. They were called as `ops.x(tx, v, …)` with the transaction and the read data folder
- ADR-0045 put the user's mental model in `src/domain/` and the storage in `src/store/`, but an edit could not be read or changed without knowing how the data folder is laid out
- The CLI, `apply` and edit mode run several edits in one transaction, and a later step reads what an earlier one wrote (for example, an item just added gets insights tagged to it)

## Decision

- `src/store/store.ts` is the promise of keeping a knowledge base. An edit (`Edit`) reads what it sees (`Snapshot`: the knowledge base, the source IDs, the collections, the section headings and the language) and writes item by item: change the fields (and body) of an item by ID, create a goal, problem, approach, action, source or collection, rename or move an item and repoint the links to it, remove it, and add or change milestones and areas. It also gives the rules of settable fields (`FieldRules`)
- `src/store/markdown-folder/folder-edit.ts` keeps the promise for a data folder on top of the transaction. Where notes live, how files are named, wiki links and the YAML of `chiken.yaml` and `areas.md` are there
- `src/operations/` holds the rules of the edits, one file per kind (links, items, levels, insights, sources, milestones), and writes only through the promise. The structure model makes `markdown-folder` its own component, so `pnpm arch` stops `operations` from importing it
- The edits are called in the same order as before, so the files they write and the messages they give do not change. A command that works on the files themselves (`migrate`) takes the transaction from the edit
- Reading commands, `init`, `check` and the field help of the CLI still read the data folder directly. Moving them behind the promise is left for later

## Options considered

- **The operations return a list of changes and the store applies them.** The edits would not touch the store at all and would be easy to test, but a later step reading what an earlier one wrote would have to be rebuilt in memory. It fits better with typed commands between the screen and the server, which are left for later
- **Keep the edits as they were and only split the file.** Smaller, but the rules and the files stay mixed

## Consequences

- An edit can be read as its rules, without the layout of a data folder
- Another way of keeping a knowledge base would implement `Edit` and the reading side
- The Markdown body of a note (headings and sections) is still edited as text inside some operations (rename, promote, fold)
