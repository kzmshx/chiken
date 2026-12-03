---
status: accepted
date: 2026-12-02
components:
  - domain
  - store
  - export
  - cli
  - problems
  - panel
  - blocks
  - edit
stories:
  - S09
---

# Represent the review of a problem with insight links that have a reason, and mark reasons written by AI

## Context and problem

The detail panel of a problem listed all linked insights with the same weight. The reasons of insight links ([ADR-0034](0034-make-insight-links-one-shape-that-links-any-model-with-a-reason.md)) and the premises were only shown if written. In a data folder with continued ingesting, one problem has tens to over a hundred insights linked, and links with a reason are a small part of them.

- The list does not tell which insights are the real grounds for this problem
- Reasons cannot be written on the screen. Even in edit mode, insight links could only be removed (reasons only through `tag --reason` in the CLI)
- The list does not tell which problems have been checked and which are untouched
- There were no instructions for having AI propose reasons, and even if it did, reasons written by AI could not be told apart from reasons written by the user

## Decision

- No new mark is added. If an insight link has a reason, the insight is read as checked **grounds** for that item; if not, as not checked yet. A review becomes the task of "picking grounds, writing reasons and removing the loosely related ones"
- The review inputs are worked out from the links for each problem by `reviewProblems` in `schema/review.ts` (bundling goals, whether the problem has a reason it was seen as a problem, strategy insights, grounds, insights without a reason). The CLI and the screen use the same thing
- A reason written by AI gets `by: ai` on the entry in `to` of the insight (`{id, reason, by: ai}`). Only `tag … --reason … --by ai` writes it, and `--by` stops unless a reason is given with it. Rewriting the reason without `--by` removes the mark, and linking again without a reason keeps both the reason and the mark. When an export handed to others removes a reason, the mark goes too. The data folder format is raised to 7 (without rewriting content)
- The detail panel of a problem
    - Below the priority inputs, put a "Review" summary. It lists whether the problem is bundled into a goal, whether it has a reason it was seen as a problem, and the number of grounds with a reason (out of all, and how many of those have AI reasons), and leads to the insights section. Goals and reasons themselves are shown above, so the summary shows only presence and counts
    - The insights section lists grounds first (the user's reasons, then AI's reasons) and folds insights without a reason under "N insights without a reason". If the selected insight is in the folded part, it is opened. The details of goals, approaches and actions also list grounds first, but do not fold, as there are few
    - Reasons by AI show the AI mark
    - In edit mode, cards of insights without a reason show "Write a reason". Pressing the line of a written reason turns it into a field for rewriting at the same position and the same text size. There are no edit, write or cancel buttons: Enter writes, Esc cancels, and moving out of the field writes. Both run `tag <insight> <target> --reason …`. A reason by AI becomes the user's reason when written as is, without rewriting
- Add a "grounds" column to the problem list of the map scene (grounds with a reason / insights linked). Pressing the heading sorts by the most insights without a reason
- CLI: a `grounds` column and `--sort unreasoned` in `problem ls`, `insight ls --to <target> --unreasoned`, and `by` in the insight links of `show`
- Instructions for AI `chiken agents review`: pick one problem, read its insights, show in a table the proposed grounds and reasons, proposed removals and those to keep without a reason, and write with `--by ai` only what the user takes

## Options considered

- **Hold whether something is grounds with a mark separate from the reason (`ground: true` or the like)** : not taken. Grounds without a reason cannot be checked by a later reader, so calling them grounds means little. A state where the mark and the reason disagree would also appear
- **Do not tell AI reasons apart from the user's reasons** : not taken. Reasons the user has not checked would be counted as checked grounds
- **Write AI reasons in a separate field (`ai_reason`)** : not taken. Moving the field once the user takes it is extra work, and one would need to decide how to read two reasons for one target. With one author mark, rewriting only removes it
- **Make a new page for review** : not taken. Adding a column to the problem list is enough to find untouched problems. The review is done in the detail panel while reading insights
- **Do not fold insights without a reason, show them faded** : not taken. With tens to over a hundred insights listed, the grounds get buried

## Consequences

- Opening a problem, only the checked grounds are read first, and how many remain untouched is clear
- Reasons can be written on the screen too, and an insight with one becomes grounds on the spot
- Reason proposals from AI remain with a mark, and become the user's reasons when the user rewrites them
- A migration to format 7 is needed (`chiken migrate`; content does not change)
