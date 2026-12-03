---
status: accepted
date: 2026-11-30
components:
  - cli
  - server
---

# Shape the CLI as "noun verb" and make the JSON a versioned contract

Ships in 0.2. The current forms keep working as aliases during 0.x and are removed in 1.0.

> The aliases were removed in 0.6.0 without waiting for 1.0. Only the author and one environment used them, and the calls in that environment had been rewritten to the new forms by the migrations of 0.4.0 and 0.5.0. Keeping them would have doubled the entry to the CLI by the rewriting of commands and the guidance.

## Context and problem

The main user of the CLI is AI (Claude Code skills). The current CLI is easy to get wrong, easy to break things with, and its results cannot be read reliably, for these reasons.

- The command forms are mixed (`new problem` and `source add`, `ls problems` and `insight set`)
- The argument order of `link <later> <earlier>` is the reverse of the arrow on the screen (earlier → later)
- The shape of `--json` differs per command, errors come back only as Japanese sentences, and `build --json` returns plain text
- There are only two exit codes, success and failure
- Problem links use `up` and `down` and action links use `from` and `to`; the same thing has different names
- There is no way to try a write (dry-run) and no way to run several writes together

## Decision

Grammar:

- Commands for each kind take the form "noun verb": `problem add|ls|set|rename|rm`, `action add|ls|set|rename|rm`, `source add|ls|set|rm|mv`, `insight add|ls|set|merge|rm`, `collection add|ls`, `area add|ls`
- `problem add` and `action add` require `--origin` (`self` or `ai`), so that something AI added is not mistaken for the user's own (`new` in 0.1 defaulted to `ai`)
- Commands that span kinds take no noun: `show`, `search`, `link`, `unlink`, `tag`, `untag`, `check`, `build`, `release`, `serve`, `init`, `migrate`, `apply`
- Links are given by name: `link --from <earlier> --to <later>` (writing them in the current order gives an error instead of a silently reversed link)
- The current forms keep working as aliases during 0.x, and using one points to the new form

JSON:

- `--json` returns the same envelope for every command: `{version, ok, data, error: {code, message, id, file}, check: {rolledBack, findings: [{code, level, id, file, message}]}}`
- Errors and check findings carry stable English codes. The sentence (`message`) is for people to read and may change
- Exit codes: 0 success, 1 usage error, 2 not found, 3 stopped and rolled back by the check, 4 conflicted with another write
- Link names are unified as `from` (earlier) and `to` (later)
- The README and docs state that the shape does not break as long as `version` of the envelope does not change

Features for AI to use it safely:

- Every writing command accepts `--dry-run`, which shows the files that would change and their contents without writing
- `apply <file>` (JSON or NDJSON) runs several writes in one transaction (one lock and one check). If one fails midway, all are rolled back
- Repeating the same command is safe. If nothing changes, it returns `changed: false`
- The help of each command (`chiken problem add --help`) includes usage examples

## Options considered

- **Keep the current "verb noun" and keep adding**: rejected. The forms are already mixed, and the more commands there are, the harder they are to remember
- **Do not make the JSON a contract**: rejected. Skills read the output, so a change of shape would silently break them
- **Only swap the order of the positional arguments of `link`**: rejected. Commands written in the current order would silently create reversed links

## Consequences

- Skills can decide by codes, not sentences, and run large ingests safely with `--dry-run` and `apply`
- The aliases stay during 0.x, so current skills and procedures do not break right away
- The CLI section of `docs/data-layout.md` and the plugin skills need rewriting
