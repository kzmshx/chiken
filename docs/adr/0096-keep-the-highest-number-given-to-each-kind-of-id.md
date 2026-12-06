---
status: accepted
date: 2026-12-07
components:
  - markdown-folder
  - store
  - operations
---

# Keep the highest number given to each kind of ID

## Context and problem

- data-layout promises that removed IDs are not reused, but a new item took the highest number in use plus one. Removing the newest action and adding another gave the removed number again
- An ID is how people point at an item from outside the data folder: a daily note, a ticket, a chat. A number given twice makes an old mention point at a different item without anyone noticing

## Decision

- `chiken.yaml` gains `lastIds`, one line holding the highest number given so far to each kind of numbered ID (goal, problem, approach, action, question)
- A new item takes the number after the highest of `lastIds` and the numbers in use. The store writes `lastIds` when it creates a note, and when it removes one, so that a note written by hand and removed by chiken is kept too
- Format 19. The migration from 18 writes `lastIds` from the notes there now. An older chiken would add items without writing `lastIds`; the format stops it from writing to the folder
- Insight numbers are not kept: an insight is pointed to through its source (`<source>#<n>`), numbers only live inside a note, and a number comes back only when the last insight of a note is removed

## Options considered

- **Keep the numbers in the history** : not taken. The history is pruned after 30 days, and a folder copied without it would forget
- **A file of its own** : not taken. chiken.yaml already holds what belongs to the whole folder (format, milestones), and one more file is one more thing to copy and sync
- **Leave removed notes in place, marked removed** : not taken. Removing would then have to be filtered out of every list, and a removed note is still a note people find and open

## Consequences

- An ID, once given, always means the same item
- Adding or removing an item also rewrites one line of chiken.yaml, so two people adding items at once may meet in that line when syncing. The numbers themselves can still collide in that case, as before
- Numbers removed before the migration may be given once more
