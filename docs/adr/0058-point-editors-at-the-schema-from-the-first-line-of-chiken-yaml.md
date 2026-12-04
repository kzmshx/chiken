---
status: accepted
date: 2026-12-04
components:
  - store
  - markdown-folder
  - devtools
---

# Point editors at the schema from the first line of chiken.yaml

Widens [ADR-0014](0014-define-the-data-in-one-typescript-schema-and-drop-cue.md), which writes the JSON Schema of the data folder into the npm package for editors and other tools.

## Context and problem

- The JSON Schema is in `dist/json-schema/` of the npm package, but nothing in a data folder points at it, so an editor opening `chiken.yaml` gives no completion and no warnings
- Editors with the YAML language server (the YAML extension of VS Code and others) apply a schema to a YAML file from a comment on its first line, or from their own settings. They do not apply one to the frontmatter of Markdown files ([redhat-developer/vscode-yaml#207](https://github.com/redhat-developer/vscode-yaml/issues/207) is open, and the language server closed it as out of scope). Every note of a data folder is Markdown; `chiken.yaml` is the only YAML file
- The schema was written in draft 2020-12, and not every editor reads all of it

## Decision

- The first line of `chiken.yaml` is `# yaml-language-server: $schema=https://cdn.jsdelivr.net/npm/@kzmshx/chiken@<version>/dist/json-schema/chiken.yaml.schema.json`, with the version of the chiken that last wrote it. The CDN serves the files of each published version of the package, so the schema matches that version
- `chiken init` writes it. `chiken migrate` rewrites it to its own version, also when the format is current, so moving a data folder to a new chiken is one command. A line that points elsewhere (`$schema=none` turns it off) is left as written
- `chiken check` warns when the line points at an older chiken (`schema_outdated`), and says nothing without the line
- The JSON Schema is written in draft 7, which every editor with the YAML language server reads
- The frontmatter of notes stays out of editors: `chiken check` checks it, and the CLI and edit mode change its fields ([ADR-0057](0057-edit-what-a-detail-panel-shows-where-it-shows-it.md))

## Options considered

- **Explain how to set `yaml.schemas` in the editor settings** : not taken. Each person and each editor has to set it, and the URL has to be rewritten by hand after each upgrade; a line in the data folder is kept up to date by `chiken migrate`
- **Write the schema into the data folder and point at it with a relative path** : not taken. It adds generated files to the data folder that have to be rewritten after each upgrade. It would work offline, but editors keep the schema they fetched
- **Check the frontmatter in the editor with remark-lint (remark-lint-frontmatter-schema)** : not taken. It needs Node tools and another editor extension next to the data folder, and checks the same things as `chiken check` a second time

## Consequences

- `chiken.yaml` is completed and checked in the editor as it is typed
- `chiken migrate` writes the first line of `chiken.yaml` after each upgrade, even without a format change, and the check reminds to run it
- The schema is fetched from a CDN, so the first completion needs a network
