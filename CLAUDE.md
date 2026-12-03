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
2. When changing a feature, first confirm which story ([docs/stories.md](docs/stories.md), source of truth `src/domain/stories.ts`) the change is for, and add one if none fits. Then start from fixing the domain model and refactoring. First rebuild `src/domain/` (the domain model, the fixed values) and `src/store/markdown-folder/layout.ts` (the shape of the files) and the code that reads it around the new model, update the diagrams and JSON Schema with `pnpm diagram`, and only then add the feature. Do not patch the model while adding features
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
src/
  domain/             The mental model of the user. Knows nothing of files. The glossary (glossary.ts), the domain model (model.ts, zod),
                      the fixed values (fixed-values.ts), the types (types.ts), the stories (stories.ts), the levels and links worked out from the data,
                      the inputs of the stories, and the rules of a knowledge base (rules.ts)
  operations/         The edits of a knowledge base, one file per kind (links, items, levels, insights, sources, milestones). They edit through the promise of the store and know nothing of files
  store/              Keeping a knowledge base. store.ts is the promise (what an edit sees and the writes it can make). markdown-folder/ keeps it as a data folder:
                      the shape of the files (layout.ts), reading (read.ts), the edit (folder-edit.ts), rewriting frontmatter (frontmatter.ts),
                      write transactions (transaction.ts), the file-side check (file-check.ts), formats and migration, the scaffold
  export/             Exports: building the Payload (payload.ts), range and replacements (scope.ts), photos (photos.ts), diagram coordinates (flow.ts),
                      the screen template (template-build.ts, app.ts), the export (build.ts), the report (report.ts), the zip (release.ts)
  cli/                The CLI: entry (bin.ts), the command table (commands/), the guides for AI (agents.ts), feedback
  server/             Edit mode server (chiken serve)
  i18n/               The catalogs of the screen and the report (en.ts, ja.ts)
  runtime/            Where the package and the work folder are (paths.ts), errors and exit codes (errors.ts)
  screen/             The screen (React). Built into a single HTML file
    App.tsx state.tsx edit.tsx   Skeleton, screen state, edit mode mechanics
    payload.ts        The shape of the data the screen receives and the diagram coordinates
    data/             Reshaping the data into forms the screen can look up easily (map.ts), the vocabulary of sources (source.ts)
    views/            Scenes and pages (home, plan, now, the problem and action pages of the map, the source and insight pages of the library. ADR-0031)
    components/       Parts. panel/ (detail panel), graph/ (the diagrams), ui.tsx (shared parts), controls.tsx (the base of the control parts. The only place that reads React Aria. ADR-0040)
architecture/         The structure model (components.ts: the code components and the directions they may depend on; types.ts). tools/check/architecture.ts checks it and writes docs/architecture.md, docs/stories.md and the ADR index
tools/                Development tools. check/ (architecture, lang, tips, leaks), generate/ (docs and JSON Schema), dev/ (shots, bench, package, logo), hooks/
schema/json/          JSON Schema written from the domain model and the file layout by pnpm diagram
test/                 Tests per area (<area>.test.ts. Shared helpers in helpers.ts) and the fictional example data folders (fixtures/root, fixtures/legacy in old formats)
docs/                 Documents (listed in docs/README.md)
agents/               Instructions for AI (chiken agents prints them with the version filled in) and the entry skills (skills/. chiken skill install --to claude|agents puts them where the AI tools look). Included in the npm package
templates/ dist/      Made by pnpm package before publishing to npm (the screen template and the bundled CLI. Not committed)
```

## Always-on Assumptions

- **Do not put real data in the repository.** Do not commit your own or your employer's insights, problems, exported HTML or photos. Write examples with fictional names (Acme, Example Conf). `pnpm leaks` and the pre-commit hook stop the words in the local `.leakwords`
- **The structure of the data folder is a contract with its users.** To change it, write an ADR, update [docs/data-layout.md](docs/data-layout.md) and `test/fixtures/root`, and provide migration steps
- **Pin GitHub Actions in `.github/workflows/actions.lock`.** Write version tags in `uses:`, not SHAs. When adding or upgrading an action, run `gh actions-lock` to rewrite the lock. The check fails on drift with `gh actions-lock --verify`
- **Exports handed out are shown to other people.** Exclusion by group, replacements, words to drop and words to stop live in `rules` in `chiken.yaml` and in `src/export/scope.ts` (ADR-0011). When you change how the rules are applied, also update the exclusion checks in `test/export.test.ts`
- **The source and the docs are in English.** Japanese lives only in `src/i18n/ja.ts` and the `ja` words of `src/domain/glossary.ts` (ADR-0041); `pnpm lint` stops it elsewhere.

## Local Context

Read [CLAUDE.local.md](CLAUDE.local.md) if it exists.
