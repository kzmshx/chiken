---
status: accepted
date: 2026-12-04
components:
  - domain
  - markdown-folder
  - store
  - export
  - server
  - cli
---

# Split the language of the data from the language of the screen

Changes the part of [ADR-0028](0028-translate-the-screen-and-report-with-catalogs-and-default-to-japanese.md) that gave `lang` of `chiken.yaml` two meanings. The catalogs and `lang` of exports stay as they were.

## Context and problem

- `lang` of `chiken.yaml` decided two things at once: the language the data folder is written in (the default words of the body headings, the text chiken writes into notes, the scaffold), and the default language of the screen and the report
- `lang` of an export decides only the language of the screen and the report. The same word meant the language of the data at the top and the language of the screen in an export
- A person who wanted the screen in English set `lang: en` at the top. The headings were then looked for in English, and the notes written with Japanese headings could no longer be read (36 errors of the check, and a migration that missed what it should have moved)
- With only the export `lang`, an English screen meant writing `lang` on every export and opening edit mode with `--export`, which also narrows what it shows

## Decision

- `lang` means the language of the screen and the report everywhere. At the top it is the default for every export and for edit mode; on an export it changes only that export
- Add `writtenIn: ja | en` to `chiken.yaml`: the language the data folder is written in. It sets the default words of the body headings (still changed per heading with `sections`), the text chiken writes into notes and the scaffold. The default is `ja`
- Without `lang`, the screen follows `writtenIn`, so a folder written in English shows English with no setting. The order is: `lang` of the export, `lang` of `chiken.yaml`, `writtenIn`, then Japanese. One function decides it for exports and for edit mode
- `chiken init --written-in ja|en` writes `writtenIn` and the scaffold in that language. `--lang` is gone
- Format 10 renames `lang` at the top of `chiken.yaml` to `writtenIn`, in place. The screen then follows `writtenIn`, so nothing looks different after the migration. The steps up to format 9 still read the old `lang` as the language of the data
- A wrong value of `writtenIn` is an error of the check, as for `lang`

## Options considered

- **Keep `lang` as the language of the data and add a key for the screen** : not taken. It needs no new format, but setting `lang` would still change the headings, which is how the headings were lost, and `lang` would keep meaning different things at the top and on an export
- **Read the headings in both languages** : not taken. chiken still needs one language to write headings and text into notes, and a folder would slowly mix the two
- **A command that moves a folder to another language (rewriting the headings)** : not taken for now. It changes the notes people read in their editor, and the guides for AI write in the language of the data, so the text written later would change language too. Only the screen was meant to change

## Consequences

- The screen and the report can be English while the notes stay Japanese, and the other way round, by setting `lang` alone
- A folder that set `lang` for its notes keeps working after `chiken migrate`; one without `lang` changes only its format
- Data folders of format 10 cannot be read by chiken 0.23.0 or older
