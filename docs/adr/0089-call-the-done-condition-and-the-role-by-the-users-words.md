---
status: accepted
date: 2026-12-06
components:
  - markdown-folder
  - panels
stories:
  - S01
  - S08
---

# Call the done condition and the role by the user's words

## Context and problem

ADR-0085 named the numbered items of "done when" and the links that say which of them an item moves. Their Japanese words were made from the English ones. Asked how the body of an action should be laid out, the user had already named both: the condition that says an item is done, and the role an action plays. The made-up words read as glosses of the English, and the user pointed out that words should not be translated word for word.

## Decision

- In Japanese, the "done when" section of goals, approaches and actions, and the end conditions in it, take the user's word for a done condition; what an action or approach moves takes the user's word for its role. The English words stay as they are
- Format 18 renames the old default Japanese heading to the new one in goals, approaches and actions of a folder written in Japanese. A heading set in `sections.<kind>.until` of `chiken.yaml` is left alone, and a folder written in English changes only its format
- The old heading word is kept in the catalogs for the migration

## Options considered

- **Keep the words and read both headings**: two words for one thing in the same folder, and the user's own word would stay second. Not taken
- **Let each folder choose its words in `chiken.yaml`**: it can already (ADR-0013, ADR-0027). The default is what most folders see, so the default should be the ordinary word

## Consequences

- The screen, the report and new notes use the user's words; old notes are renamed by `chiken migrate`
- Words are chosen as the ordinary Japanese word for the thing, or the user's own, not as a translation of the English (CLAUDE.md)
