---
status: accepted
date: 2026-11-30
components:
  - export
  - cli
  - devtools
---

# Prebuild the screen as templates and distribute it on npm

## Context and problem

Until now, each export built the screen with Vite and embedded the data in the screen code. To use chiken, one had to clone the repository and set up Vite, React and CUE locally. As a tool that holds no data, it should be usable by other people with their own data folders.

## Decision

- Distribute it on npm as `@kzmshx/chiken`, usable with `npx @kzmshx/chiken`
- The screen is built in advance as templates without data. There are three templates (plain, with Mermaid diagrams, and edit mode), made in `templates/` before `npm pack` (`tools/package.ts`)
- At export time, `<!--chiken-data-->` in the template is replaced with `<script id="chiken-data" type="application/json">` holding the data. The screen reads it from there
- The CLI is bundled with esbuild into one file, `dist/cli.mjs`. Only the dependencies needed at run time (yaml, elkjs, sharp, exifr) are in dependencies, and the screen's dependencies move to devDependencies
- When run from a clone of the source, the templates are built on the spot with Vite as before
- Where CUE is not installed, the schema check (`cue vet`) is skipped. The check of `chiken check` works without CUE
- Add `chiken init`, which creates the scaffold of a new data folder
- The zip is placed in the same folder as the exported HTML (until now, `dist/` of the repository)

## Options considered

- **Keep building with Vite at each export and distribute Vite with it**: rejected. Large dependencies end up on the user's machine, and exports are slow
- **Bundle it into an executable**: rejected (for the same reason as ADR-0010). It takes the work of building for each OS, while npm installs the same way on any OS

## Consequences

- It can be used without cloning. Exports are fast because they only insert data into a template
- Removing the data slot of a template makes exporting impossible. Without the slot the export stops, and the `package` job of CI installs the package and runs through to an export
- After changing the screen, the templates have to be rebuilt and released again
