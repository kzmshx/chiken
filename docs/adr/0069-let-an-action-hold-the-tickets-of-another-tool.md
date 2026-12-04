---
status: accepted
date: 2026-12-05
components:
  - domain
  - markdown-folder
  - cli
  - panels
stories:
  - S05
  - S07
---

# Let an action hold the tickets of another tool

## Context and problem

- An action is one PBI of 1 to 3 SP (ADR-0029), and the work itself is often tracked as a ticket in another tool, such as a PBI in Backlog. The two stand for the same work but did not know of each other
- Planning a quarter against the tickets, an AI tool found three actions that were the same work as three tickets, and tickets carried over from the last quarter that were not on the map. Matching them took the most effort of the planning, even with the whole map in hand (ADR-0067): the AI had to keep the matching in its head
- With no place for the key, the keys were written into the body of actions, where nothing reads them
- chiken is not a task tracker. The user wants information to flow from the tracker to chiken only, not back

## Decision

- An action holds `tickets`, a list of the keys of the tickets it stands for (`[INF-5768]`). A list, since one action may span tickets
- `tickets` in `chiken.yaml` maps the prefix of a key (the part before the first hyphen) to the URL of a ticket, with `{id}` for the whole key. The detail panel shows a key as a link when it has a URL, and as text otherwise
- chiken keeps only the keys, not the status of the tickets. An AI tool reads the status from the tracker (through its MCP server, for example) and matches it against `chiken dump`. chiken needs no credentials of the tracker, and nothing flows back to it
- `action add --tickets` and `action set <action> tickets` write them. `chiken show <key>` lists the actions holding a ticket, the way in from the tracker to the map. `chiken check` warns when two actions hold the same ticket (`ticket_shared`): the same work may be kept in two places
- The format goes up to 12. An older chiken would warn of an unknown field and leave the tickets out of the screen, which would drop them unseen (ADR-0019). Migrating writes only the format

## Options considered

- **Copy the status of the tickets into chiken** : not taken for now. A copy goes stale, and the status is already one call away for an AI tool. If the map screen needs to show it, it is decided then
- **Read the tracker from chiken** : not taken. A public tool would have to handle credentials of each tracker
- **Hold tickets on approaches and problems too** : not taken for now. The matching that hurt was between PBIs and actions. A parent ticket is close to an approach, and can be added when it is needed
- **Write the URL itself** : not taken. A URL is longer than the key, and moving the tracker would mean rewriting every action

## Consequences

- An AI tool can match the map and the tracker by key, find work kept in two places, and find tickets missing from the map
- Data folders move to format 12 with `chiken migrate`
