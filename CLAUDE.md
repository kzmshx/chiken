# chiken Project Guide

A tool that turns insights picked up from event talks, articles, videos and research into a map linked to problems, and exports it. The data lives in a Markdown folder with a fixed structure (the data folder); chiken reads and writes it and exports a single HTML file and a zip to hand out. This repository holds no data (the only example is the fictional `test/fixtures/root`).

## Quick Start

Prerequisites: mise (Node), pnpm.

```bash
mise install && pnpm install
pnpm chiken --folder test/fixtures/root check
pnpm chiken --folder test/fixtures/root build
pnpm lint && pnpm test
```

### Development Workflow

1. Before making changes, write a plan with PDD and get user approval (`.claude/rules/local/pdd.md`. A personal overlay; skip it if absent)
2. When changing a feature, first confirm which story ([docs/stories.md](docs/stories.md), source of truth `architecture/stories.ts`) the change is for, and add one if none fits. Then start from fixing the domain model and refactoring. First rebuild `schema/` (the shape of the map, the shape of the files, the value lists) and the code that reads it around the new model, update the diagrams and JSON Schema with `pnpm diagram`, and only then add the feature. Do not patch the model while adding features
3. `pnpm lint` (types and the boundaries of the code components) and `pnpm test` (tests that run the CLI on a copy of the example data folder. For a single file, `node --import tsx --test test/<area>.test.ts`)
4. For changes that touch the screen, export the example data folder and shoot every page in light and dark at widths 1000, 1280 and 1600 to check it (`pnpm shots`. [.claude/rules/ui.md](.claude/rules/ui.md))
5. Commit with Conventional Commits ([.claude/rules/commits.md](.claude/rules/commits.md))

## Coding Guidelines (Quick Reference)

- [.claude/rules/commits.md](.claude/rules/commits.md) - Commit message format
- [.claude/rules/coding-style.md](.claude/rules/coding-style.md) - How to write TypeScript / React
- [.claude/rules/ui.md](.claude/rules/ui.md) - Screen standards and the self-review before shipping
- [.claude/rules/adr.md](.claude/rules/adr.md) - Decision records (ADRs) and how they connect to the code
- [CONTRIBUTING.md](CONTRIBUTING.md) - What to keep as a public repository (no real data, leak checks)

No emojis in CLAUDE.md or `.claude/` files.

---

## Structure

```txt
node/                 The Node side (CLI, reading and writing the data folder, exports, the edit mode server)
  cli.ts              Entry point of the CLI (pnpm chiken)
  serve.ts            Edit mode server (chiken serve --edit)
  root/               Reading the data folder (read.ts), write transactions (tx.ts), the check (check.ts), write commands (ops.ts), scaffold (init.ts)
  export/             Exports: building the Payload (payload.ts), range and replacements (scope.ts), photos (photos.ts),
                      graph coordinates (flow.ts), injecting into the screen template (app.ts) and building the template (template-build.ts), the export (build.ts),
                      the report (report.ts), the zip (release.ts)
  lib/                Repository locations (paths.ts)
src/                  The screen (React). Built into a single HTML file
  App.tsx state.tsx edit.tsx   Skeleton, screen state, edit mode mechanics
  model/              Reshaping the types into forms the screen can look up easily (map.ts), the vocabulary of sources (source.ts), types of graph coordinates (flow.ts)
  views/              Scenes and pages (home, plan, now, the problem and action pages of the map, the source and insight pages of the library. ADR-0031)
  components/         Parts. panel/ (detail panel), graph/ (the map graph), ui.tsx (shared parts), controls.tsx (the base of the control parts. The only place that reads React Aria. ADR-0040)
schema/               Data definitions (zod). The map (model.ts), the files (files.ts), the value lists (vocab.ts), JSON Schema (json/)
architecture/         The structure model (model.ts, chiken.ts. The code components and the directions they may depend on) and the stories (stories.ts). tools/arch.ts checks them and writes docs/architecture.md and docs/stories.md
tools/                Development tools (arch.ts, bench.ts, diagram.ts, lang.ts, leaks.ts, logo.mjs, package.ts, shots.ts, hooks/)
test/                 Tests per area (<area>.test.ts. Shared helpers in helpers.ts) and the fictional example data folders (fixtures/root, fixtures/legacy in old formats)
docs/                 Documents (listed in docs/README.md)
agents/               Instructions for AI (chiken agents prints them with the version filled in) and the entry skills (skills/. chiken skill install --to claude|agents puts them where the AI tools look). Included in the npm package
templates/ dist/      Made by pnpm package before publishing to npm (the screen template and the bundled CLI. Not committed)
```

## Always-on Assumptions

- **Do not put real data in the repository.** Do not commit your own or your employer's insights, problems, exported HTML or photos. Write examples with fictional names (Acme, Example Conf). `pnpm leaks` and the pre-commit hook stop the words in the local `.leakwords`
- **The structure of the data folder is a contract with its users.** To change it, write an ADR, update [docs/data-layout.md](docs/data-layout.md) and `test/fixtures/root`, and provide migration steps
- **Pin GitHub Actions in `.github/workflows/actions.lock`.** Write version tags in `uses:`, not SHAs. When adding or upgrading an action, run `gh actions-lock` to rewrite the lock. The check fails on drift with `gh actions-lock --verify`
- **Exports handed out are shown to other people.** Exclusion by group, replacements, words to drop and words to stop live in `rules` in `chiken.yaml` and in `node/export/scope.ts` (ADR-0011). When you change how the rules are applied, also update the exclusion checks in `test/export.test.ts`
- **The source and the docs are in English.** Japanese lives only in `schema/i18n/ja.ts` and the `ja` words of `schema/i18n/terms.ts` (ADR-0041); `pnpm lint` stops it elsewhere.

## Local Context

Read [CLAUDE.local.md](CLAUDE.local.md) if it exists.
