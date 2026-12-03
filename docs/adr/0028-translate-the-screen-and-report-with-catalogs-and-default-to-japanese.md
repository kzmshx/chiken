---
status: accepted
date: 2026-12-02
components:
  - domain
  - store
  - export
  - server
  - cli
  - shell
  - data
  - state
  - problems
  - sources
  - panel
  - blocks
  - edit
  - parts
  - i18n
---

# Put the screen and the report on a translation mechanism, with Japanese as the default

## Context and problem

ADR-0026 made the words of the CLI English, and ADR-0027 named the data fields with the canonical English words. The direction is that the internal words are canonical in English, and Japanese is their translation. But the words people read stayed fixed in Japanese.

- The fixed words of the screen (the exported map and edit mode) were written directly as Japanese strings in the components of `src/`, spread over about 370 lines
- The display names of the value lists (medium, taken, status, origin, author, link kinds and so on) were pairs of keys and Japanese display names in `schema/vocab.ts`, so keys and translations were mixed in one table
- The report of the zip handed out (`report.md` and others), the names on the source side (the Japanese words for "Library" and "Problems of <context>") and the scaffold text of `chiken init` were Japanese only
- The default body headings (such as `sections.problem.now` and `sections.action.verify`) were Japanese only, so a data folder written in English had to rewrite the headings one by one in `sections`
- `index.html` fixed `<html lang="ja">`

To share maps with people who speak English, the screen and the report have to be available in English too. On the other hand, the current users write in Japanese, and changing the default would change the look of existing data folders and exports.

## Decision

Collect the fixed words into a catalog per language. English is the canonical word, Japanese is its translation, and the default is Japanese.

- The catalogs live in `schema/i18n/`. `ja.ts` is the source of the keys, and `en.ts` has the type of `ja.ts` (`Catalog`), so a single missing key is a type error. `index.ts` exports `Lang` (`ja` / `en`) and `catalogOf(lang)`. Sentences with interpolation are functions. They are in `schema/` because both `node/` (the report, the scaffold, the body headings) and `src/` (the screen) read them. They go into the screen bundle, so they do not import zod
- `schema/vocab.ts` keeps only the keys of the value lists (`as const` arrays), and the display names move to the catalogs. The zod enums (`schema/model.ts`) are built from the key arrays. The descriptions in the docs and the JSON Schema are taken from the Japanese catalog
- Add an optional `lang: ja | en` (default `ja`) to `chiken.yaml`. It is the language the data folder is written in, and decides the default body headings and the default language of exports. `sections` still overrides each heading as before
- Add an optional `lang` to each of the `exports`. It changes only the language of the screen and the report of that export, not how body headings are read
- Add `--lang ja|en` (default `ja`) to `chiken init`. It writes `lang` in `chiken.yaml` and writes the scaffold text (the description, the context, the areas, the body of areas.md) in that language. `AGENTS.md` and `CLAUDE.md` are already English and do not change
- `Payload` gets `lang`. The one prebuilt template holds both catalogs, and the screen picks the catalog by the `lang` of the data before drawing and sets `document.documentElement.lang` to match. Exports also rewrite the `lang` attribute of the HTML, and the edit mode server shows its loading text in the language of the data folder
- The display names of the core values of the value lists are looked up again in the language of the export before the rules apply. What users write (titles, names, areas, rules, values added in `vocab` and display names they rewrote) is not translated
- The format version is not raised. `lang` is optional and Japanese without it, so no migration is needed

The English words follow the nouns of the CLI (problem, action, source, insight, collection, area, context, session, export), with only the first letter of a sentence capitalized. The statuses are Idea, In progress, Done and Dropped, and Open, Resolved and Parked. The author `self` is "Me". The session groups are "Heard or read" and "Slides only".

## Options considered

- **Add a translation library such as i18next**: rejected. There are two languages, and counting is simple. It would grow the screen bundle and the dependencies, while stopping missing keys with types works with two hand-written tables too
- **Build a separate screen template per language**: rejected. The templates in the npm package would multiply by the number of languages, and edit mode could not switch templates when the language of the data changes. The catalogs are small, so holding both in one template does not change its weight
- **Put the catalogs in `src/`, and keep the words of the report and the scaffold separately on the Node side**: rejected. Words used on both the screen and the report, such as "Heard or read" and "Slides only", would be duplicated, and fixing only one side would happen. For the same reason that `schema/vocab.ts` has served the screen, the CLI and the report with one table, keep them in one place
- **Make English the default**: rejected. All current data folders are written in Japanese, and changing the default would change the look of exports in which nothing was rewritten. English is only for those who write `lang: en`
- **Let `lang` of an export also change how body headings are read**: rejected. Headings are words written in the files of the data folder. Reading them in a different language per export would make the same note readable in one export and not in another. Headings are decided by `lang` and `sections` of the data folder, and an export changes only the words of the presentation
- **Deliver the words of the screen through a React context**: rejected. One HTML file has one language, and most components use words. Holding one current catalog in `src/model/i18n.ts` and swapping it before drawing avoids adding props and hooks to components

## Consequences

- In a data folder with `lang: en`, `problem add` and `action add` write the body with English headings (`Now`, `What to verify` and so on), and the check and the loading also read English headings
- An export with `lang: en` writes the screen, `report.md` and `README.md` in English. An English screen can also be made from a Japanese data folder. Titles and insights written in Japanese then appear as they are
- To add a fixed word, add its key to `ja.ts`, and also to `en.ts`, or a type error stops it. Do not write Japanese strings directly in components
- An unknown value in `lang` of `chiken.yaml` or of an export is an error in the check
