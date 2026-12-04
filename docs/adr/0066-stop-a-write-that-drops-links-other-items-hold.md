---
status: accepted
date: 2026-12-04
components:
  - store
  - operations
  - cli
  - edit
stories:
  - S09
---

# Stop a write that drops links other items hold

## Context and problem

- Each link is written on one side only: an insight link in the insight, the order between actions in the later action, a goal link in the problem, and so on. Removing an item has to take the links that other items hold to it out of their files
- `rm` did so without a word. It returned the IDs of the files it touched, not the links or their reasons, and `--dry-run` showed only the changed lines. Removing an approach dropped the four insight links that supported it, and the user noticed only later and restored the files from a backup
- A reason written on a link is the grounds the user wrote, and a data folder may be outside git, so a dropped link may not come back
- `fold`, `promote` and `insight merge` move links to the item that takes over, so they lose nothing; `source rm` takes the insights of the source and the links written in them along with it. Only links that items still there hold to an item that is gone are lost
- Writes already run in one transaction that checks the data folder before and after and rolls back when the write adds errors, keeping them with `--force` (ADR-0009)

## Decision

- The transaction compares the knowledge base before and after every write, whatever the command (`rm`, `apply`, `fold`, edit mode). A link written in an item that is still there, pointing at an item that is gone, is a link dropped as a side effect. The write is rolled back, as when it adds errors, with one `link_dropped` finding per link naming the item that held it, the kind and the reason
- Two cases are not side effects: links written in the removed item go with it, and a command that names a link (`untag`, `link` to remove) drops a link whose ends are both still there. A link that moved is not dropped either: the item that held it holds a link of the same kind to an item it did not point at before
- `--force` drops the listed links. It goes through like a write with warnings, listing what was dropped. `--dry-run` lists them without writing
- `rm --into <ID>` moves the insight links of the removed item to another goal, problem, approach, action or question, reasons and all, as `fold` and `promote` move them. If that item already has a link from the same insight, its own reason is kept, and the moved reason is listed as dropped
- The remove form of edit mode lists the links that go with the item before it is pressed, and can choose where the insight links move. Pressing remove after seeing the list is the `--force` of the CLI
- The guide for AI says not to add `--force` on its own but to show the list to the user

## Options considered

- **Stop only `rm`, inside the operation** : not taken. `apply` and edit mode run the same operations, and a later command could drop links another way. One rule in the transaction covers every write
- **Stop only for insight links, and drop the order between actions and goal links with a list** : not taken. Those links carry reasons too, and dropping them silently is the same problem
- **Restore what was dropped from `.chiken/history`** : not taken as the answer. Being able to restore is good, but the problem was not seeing it before it happened

## Consequences

- Nothing a user wrote on a link disappears without being listed first
- Removing an item that others point at takes one more step (`--force` or `--into`); the tests and the screen pass it after listing
- The transaction reads the data folder once before the write instead of twice, and compares the two knowledge bases it already reads
