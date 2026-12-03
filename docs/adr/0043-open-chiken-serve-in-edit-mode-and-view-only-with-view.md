---
status: accepted
date: 2026-12-03
components:
  - server
  - cli
  - devtools
---

# Open chiken serve in edit mode and view only with --view

## Context and problem

- `chiken serve` opened the screen for viewing only, and `--edit` turned on edit mode (ADR-0009). Since then, most work on the screen is editing: links with reasons (ADR-0034, ADR-0038), goals drawn on the goal page (ADR-0037) and changes in the detail panel (ADR-0039)
- Opening the screen and then finding it cannot be changed meant starting the server again with `--edit`
- `pnpm shots` already treated edit mode as the default and took `--view` for viewing only, so the two commands disagreed

## Decision

- `chiken serve` opens edit mode. `--view` opens the screen for viewing only, and the server refuses writes (403)
- `--edit` is removed. It fails as an unknown option, with no special message
- Instructions that only show a map to someone (`agents/share.md`) use `--view`, so that nothing is changed by mistake
- How editing works (ADR-0009) does not change

## Options considered

- **Keep the default and `--edit`.** No change for people used to it, but it keeps the extra restart for the common case
- **Keep `--edit` as an accepted option that does nothing, or stop with a message.** Kinder to old habits, but two names for one meaning stay in the CLI. chiken is before 1.0 and few people use it, so backward compatibility is not kept

## Consequences

- Opening the map to work on it is one command with no option
- A data folder can be changed from a screen opened without thinking about it. The writes go through the same transaction and check as the CLI (ADR-0009), and `--view` is there for showing a map
- Scripts and notes that call `chiken serve --edit` stop with an unknown option and need the option removed
