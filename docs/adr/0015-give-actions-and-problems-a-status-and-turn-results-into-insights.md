---
status: accepted
date: 2026-11-30
components:
  - store
  - domain
  - panel
  - problems
---

# Give actions and problems a status, and turn the results of trying into insights

> ADR-0029 (format 4) changes the problem status to two values, `open` and `resolved`. `parked` goes away, and a problem that no goal bundles is treated as a concern not being started now.

Ships in 0.2.

## Context and problem

An action has what to verify and the condition for being done, but no place to write whether it was tried, finished or dropped, or what was learned. Insights and the results of verification keep growing. If what was tried and what was learned are not kept, they cannot ground the next decision.

## Decision

- Give actions a `status`: idea (`idea`), in progress (`doing`), done (`done`) and dropped (`dropped`). Without it, idea
- Give problems a `status`: facing it (`open`), resolved (`resolved`) and parked (`parked`). Without it, facing it
- The result of trying is kept as a note source (`medium: note`, `type: record`) with `action: <action ID>`. What was learned becomes insights of that note (author: me, kind: fact), linked to the problems they help with
- On the screen, the action detail shows a Results section (the record of the result and its insights). Done and dropped actions and resolved problems are shown faded and can be filtered out. The action board can also be viewed with a column per status
- The CLI handles it with `chiken action set <ID> status <value>` (`problem set` for problems) and `chiken source add note --type record --action <ID>`

## Options considered

- **Only write a Result heading in the action body**: rejected. The result could not ground other problems or actions
- **Write the result in the action frontmatter**: rejected. Prose would go into YAML, against the direction of ADR-0002 and ADR-0013
- **Have no status and delete actions once done**: rejected. What was tried and what was learned would not be kept

## Consequences

- Insights heard elsewhere and insights checked by the user sit on the same map, and the loop insight → problem → action → insight closes
- A skill that records results (`record`) can be built from CLI commands alone
- There are more values (four action statuses, three problem statuses, `action` of a note)
