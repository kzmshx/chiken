---
status: accepted
date: 2026-12-03
components:
  - domain
  - i18n
  - markdown-folder
---

# Call a goal a target in Japanese and rename the goal headings with format 8

## Context and problem

- In the Japanese screen and report, the three words of the top levels did not match. The strategy role of a source and a problem had Japanese words of the same kind, and only a goal kept the English word ("Goal"). No record says why it was left in English
- The default headings of the goal body did not read well next to each other. In Japanese, the first one named a picture ("the figure to aim for") where the goal is a state ([ADR-0029](0029-use-the-levels-goal-to-step-and-make-a-pbi-the-unit-to-start.md)), and the second one was a long phrase. In English, "Still unknown" was a phrase, not a name of a section
- The headings are written in the body of each goal note. chiken reads only the headings it knows (the defaults of the `lang` of the data folder, or `sections.goal` in `chiken.yaml`), so changing a default makes the headings already written unread

## Decision

- The Japanese word of a goal in the glossary (`goal.ja`) and the catalog becomes a Japanese noun of the same kind as those of the strategy role and a problem. Only the word on the screen and in the report changes: the IDs (`G01`) and the folder (`goals/`) stay
- The default goal headings change: the Japanese `state` and `unknown` become a state-like noun and a noun for uncertain points, and the English `unknown` becomes "Uncertainties" ("Target state" stays). The words in prose that named the goal as a picture use the same word as the heading
- Raise the format of the data folder from 7 to 8. `chiken migrate` rewrites the goal headings that use the old default words of the data folder's `lang` (no `lang` is Japanese) to the new ones
    - Only `## <old word>` lines are rewritten. The rest of the body stays
    - A heading whose word is set in `sections.goal` of `chiken.yaml` is left as it is, since the user chose that word
    - The old default words stay in the catalog (`goalSectionsBefore8`) for the migration, since the source holds no Japanese outside the catalogs ([ADR-0041](0041-write-the-source-and-docs-in-english-and-keep-japanese-in-the-catalog-and-term-table.md))

## Options considered

- **Read both the old and the new words, and do not migrate** : not taken. The words read and the words written by `goal add` would differ, and the check of unread headings would have two words for one section
- **Have the migration write the old words to `sections.goal` and leave the bodies** : not taken. The headings already written keep the old words, which is what the change is meant to remove
- **Leave the goal in English and only rename the headings** : not taken. The three top levels would still use words of different kinds

## Consequences

- Data folders in format 7 must run `chiken migrate` before other commands, as with every format change. A folder with no goal notes only has its version rewritten
- Exports built after the change show the new words. Exports already handed out keep the old ones
