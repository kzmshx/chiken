---
status: accepted
date: 2026-11-30
components:
  - store
  - domain
  - data
---

# Keep the data in a Markdown folder with a fixed structure, and keep no data in chiken

## Context and problem

Insights, problems, actions and the links between them are added to and used over a long time. If they are held in one large JSON, people cannot edit it, and there is no set way to add a source. If the tool holds the data, other people cannot use it with their own data.

## Decision

- Keep the data in a Markdown folder with a fixed structure (the data folder). Fields (ID, kind, links) go in the frontmatter, and text goes in the body. The structure is in [data-layout.md](../data-layout.md)
- What is edited over a long time (problems, actions, source notes) is one file per item. Insights come from a source and are read again together with it, so they are listed in the frontmatter of the source note
- A link is written on one side only (between problems on the later problem, between actions on the later action, between an insight and a problem on the insight). chiken builds the reverse direction
- The contexts (organizations, projects) problems belong to are kept in `contexts` of `areas.md`, and each area says which context it belongs to. One data folder can hold several contexts, and insights can be used across contexts
- The chiken repository holds no data. For CI and examples, it holds only a small fictional data folder (`test/fixtures/root`)
- The data folder does not depend on a particular editor. The base of wiki links is set by `linkBase` in `chiken.yaml`

## Options considered

- **Put everything in one JSON**: rejected. People cannot edit it, and diffs are hard to read
- **Make each insight one file too**: rejected. It becomes hundreds of small files, and they cannot be read together with the source
- **Write links on both sides**: rejected. Editing only one side makes them disagree

## Consequences

- The data can be edited in any editor and shared with sync tools (git, cloud storage and so on)
- The structure becomes a promise to users, so changing it needs a migration procedure
