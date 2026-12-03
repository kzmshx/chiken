---
status: accepted
date: 2026-11-30
components:
  - store
  - domain
  - panels
  - cli
---

# Hold links between sources in the same shape as ActionLink

Ships in 0.2, together with `link --from --to` of the CLI (ADR-0017).

## Context and problem

There is no field that links sources to each other. For example, the note on someone's keynote and the note on reading their article sit side by side in the same event folder, but neither leads to the other. chiken does not read wiki links in the body, and `slides` is a URL to external material that cannot point to another source.

## Decision

- Put the link between sources, `SourceLink` (`from`, `to`, `kind`, `reason`), in the data definition next to ProblemLink and ActionLink
- Start with two kinds
  - `refer` (refers to): a talk introduced an article, an article cites a paper, and so on. It has a direction and is written in the note of the referring side (`from`)
  - `same` (same topic): it has no direction and may be written in either note (handled like `alt` of ActionLink)
- In the note frontmatter, write `refs: [{id: <source ID>, kind: refer|same, reason: …}]`. `reason` is optional (many relations are obvious at a glance)
- On the screen, the source detail panel shows "Sources it refers to", "Sources that refer to it" and "Same topic", in both directions
- The CLI adds and removes them with `link --from <referring side> --to <referred side> --kind refer|same`
- The check stops broken references and duplicate links

## Options considered

- **A field on one side, `related: [ID]` (no direction)**: rejected. Without a direction, which note to write it in is not decided and varies from person to person
- **An intermediate file (`relations.yaml`)**: rejected. Opening a note would not show its relations, and every rename or delete would also need the other file fixed. Revisit if relations come to need many attributes
- **Build them from wiki links in the body**: rejected. Kinds and reasons could not be held as structure, and casually written links would be picked up as relations. Wiki links in the body stay as something for people to read

## Consequences

- The three kinds of links (between problems, between actions, between sources) take the same shape and are handled by the same commands
- Being defined as a directed relation, the side that writes it is decided naturally
- Source notes get one more field, `refs`
