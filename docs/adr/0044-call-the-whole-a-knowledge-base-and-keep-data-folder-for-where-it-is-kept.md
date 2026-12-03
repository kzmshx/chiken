---
status: accepted
date: 2026-12-03
components:
  - domain
  - cli
  - store
---

# Call the whole a knowledge base and keep data folder for where it is kept

## Context and problem

- The whole that chiken works on (sources, insights, problems, goals, approaches and actions, and the links between them) had four names: "data folder" in the docs, `Root` and `MapData` in the code, and "knowledge map" in the descriptions of the entry skills. The CLI took it as `--root` and `CHIKEN_ROOT`
- "Map" was also the name of a scene of the screen, so `MapData` read as the data of one scene
- Naming the whole after the folder (`Root`, "data folder") tied the concept to files and directories, although the domain code should not depend on how the data is stored
- The meaning of each entity was written twice, in the term table (`means`) and in the domain model (`description`), with different text, and `docs/domain-model.md` had its own table of terms

## Decision

- **Knowledge base** is the whole: the sources, insights, problems, goals, approaches and actions, and their links. The type is `KnowledgeBase` (was `MapData`)
- **Data folder** is where a knowledge base is kept as Markdown (ADR-0002). The Markdown folder is a promise of the product, so the word stays in the docs for users. The type that holds a read folder is `DataFolder` (was `Root`), and the CLI takes `--folder` and `CHIKEN_FOLDER` (was `--root` and `CHIKEN_ROOT`)
- **Map** is the scene of the screen only, and **export** is the HTML file that shows a knowledge base
- The view of the map scene that draws the order with lines is a **diagram** (was "map", with list and board), and the docs call the HTML an export (or "the HTML"), not a map
- The term table (`schema/i18n/terms.ts`) is the one place for the meaning of a term. The domain model takes the names and the meanings of its entities from it, and `docs/domain-model.md` points to the glossary instead of listing terms
- `--root` and `CHIKEN_ROOT` are removed without an alias (chiken is before 1.0)
- The file names of outputs (`data/map.json` in a zip, `map.schema.json`) stay, since they are formats others read

## Options considered

- **Vault.** Short and familiar from Obsidian, but it is Obsidian's word, an Obsidian vault can hold a data folder inside it, and to infrastructure engineers it suggests a secret store (HashiCorp Vault)
- **Map for the whole.** Already in `MapData`, but the scene is also called map, and the word was chosen to avoid a plain general word rather than because it fits
- **Graph.** Fits the links, but clashes with the diagram parts of the screen
- **Keep `--root` as an alias.** Kinder to scripts, but it leaves two names for one thing

## Consequences

- Each of knowledge base, data folder, map and export means one thing in the code, the CLI and the glossary
- The domain code can be named without files and folders, and the folder stays visible where users meet it
- Scripts and notes that pass `--root` or set `CHIKEN_ROOT` stop with an unknown option or find no data folder, and need the new names
- Local variables named `root` and the English names of fixed values that the domain model still reads from the catalog are renamed when the code is moved (see the layered structure that follows this decision)
