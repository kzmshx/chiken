---
status: accepted
date: 2026-12-02
components:
  - cli
  - server
  - edit
---

# Use one command table, and write the words of the CLI in English

## Context and problem

There were three entries for writes, and each handled arguments on its own.

- **CLI**: one file (`node/cli.ts`, about 800 lines) held the argument parsing, every command and the output. The commands read global arguments
- **apply**: it swapped the global arguments and called the CLI commands again
- **Edit mode**: the screen sent the name of a write function and raw arguments, and the server called it without the validation of the CLI

Every new command added missed validation and duplicate implementation.

Also, the CLI is read mainly by AI and by users who do not read Japanese. The commands, options and JSON field names were English, but only the messages and the help were Japanese.

## Decision

- Use one command table (`node/cli/commands/`). A writing command only validates its arguments and returns the write (`op`). Running it through a transaction is the job of the caller
- The CLI, apply and the edit mode screen plan the same argument list (`["problem", "set", "P01", "status", "parked"]`) with the same table and run it with the same function. The edit mode server receives the run function from the CLI and holds no command table of its own
- `--dry-run` really runs on a copy of the data folder (Markdown and settings) and compares it with the original. The dry-run mechanism of the transaction goes away
- The messages, the help and the check wording of the CLI are in English. The screen and the exported map go on a translation mechanism with Japanese as the default (done separately)

## Options considered

- **Keep edit mode calling write functions by name, and add validation**: rejected. Validation would stay split between the CLI and edit mode
- **Keep dry-run as collecting writes inside the transaction without writing**: rejected. Later commands could not read what earlier commands added, and apply needed a separate mechanism that ran on a copy. Make the two one
- **Put the messages of the CLI on the translation mechanism too**: rejected. English is enough for the AI and users who read the CLI, and extending the translation table to the CLI is not worth the effort

## Consequences

- To add a command, add one entry to the table, and it can be used with the same validation from the CLI, apply and edit mode
- dry-run gets slower by making the copy, but it tells whether the check would roll the write back
- Scripts and notes written against the Japanese messages need to be adjusted to the English wording
