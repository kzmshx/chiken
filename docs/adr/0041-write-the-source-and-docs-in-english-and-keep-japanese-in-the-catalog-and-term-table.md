---
status: accepted
date: 2026-12-03
components:
  - domain
  - devtools
  - i18n
---

# Write the source and docs in English and keep Japanese in the catalog and the term table

## Context and problem

- chiken is a public repository, but only part of it was in English: the CLI messages, the field names of the data (ADR-0027), the instructions for AI (`agents/`), the README, commits and pull requests. Comments, test names, schema descriptions, docs, ADRs and the example data were in Japanese. A reader without Japanese could not follow the code or the decisions
- ADR-0028 says English is the source and Japanese its translation, but the type of the catalogs (`Catalog`) came from the Japanese catalog, so the keys were defined in Japanese first
- The core terms (problem, insight, source, …) and their Japanese words were written in two places: the hand-written glossary and the nouns of the catalogs
- The example data had no `lang`, so the screen seen while developing (`pnpm shots`, edit mode) was Japanese

## Decision

- Write the source (code, comments, test names, schema descriptions, messages of the tools), the docs (including the ADRs, the glossary, `CLAUDE.md` and `.claude/rules/`) and the example data in English. The PDD overlay (`.local/`, `.claude/rules/local/`), which is not part of the repository, stays in Japanese
- Japanese lives in three places only
    - `schema/i18n/ja.ts`: the Japanese catalog of the screen and the report
    - `schema/i18n/terms.ts`: the term table. Each core term has its English word, its Japanese word, where it lives in the data and the code, and its meaning. `pnpm diagram` writes `docs/glossary.md` from it, and the catalogs take their nouns from it
    - `test/fixtures/legacy/`: data folders in old formats, kept as they were written
- The English catalog (`en.ts`) defines the keys and the type `Catalog`. The Japanese catalog has to match it
- `tools/lang.ts` (in `pnpm lint`) stops Japanese anywhere else. Tests that check the Japanese screen take the words from the catalog instead of writing them
- The example data (`test/fixtures/root`, `examples/acme`) is written in English with `lang: en`. `pnpm shots --lang ja` shoots the Japanese screen from a copy
- The default language of a data folder without `lang` stays Japanese. The display words are not made configurable per data folder beyond what exists (display names in `vocab`, section headings in `sections`)
- Existing ADRs are translated, not rewritten: their decisions, status and links stay

## Options considered

- **Keep the term table in YAML.** Easier to edit outside the code, but it needs a loader in the screen bundle, and missing keys would not be type errors. The catalogs are TypeScript for the same reason
- **Make the default language English.** Natural for a public tool, but data folders without `lang` (all existing ones) would switch their screen and their default section headings. That is a change of the data format and needs a migration, for no gain to current users
- **Translate only new files and leave old ADRs in Japanese.** Less work, but the decisions most often looked up (`pnpm arch why`) are the old ones, and a mixed set keeps the problem for readers without Japanese
- **Let each data folder rename the core terms.** No one has asked for it. Keeping the terms in one table leaves the door open

## Consequences

- A reader without Japanese can follow the code, the decisions and the example data
- Changing a Japanese word of the domain is a change of one line in `terms.ts` (or `ja.ts`) and `pnpm diagram`
- A Japanese word written anywhere else fails `pnpm lint`
- Japanese screens are checked by shooting a copy of the example data with `--lang ja`, and by tests that read the Japanese catalog
