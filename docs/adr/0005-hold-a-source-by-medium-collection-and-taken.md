---
status: accepted
date: 2026-11-30
components:
  - store
  - data
  - domain
---

# Hold a source on three axes: medium, collection and taken

## Context and problem

The sources of insights range widely: event talks, articles, videos, podcasts, books, documents of the organization and notes from one's own research. If medium, collection and author are packed into one "kind", the values grow with every combination, and "a recording of an event talk" or "an article in a series" cannot be expressed.

## Decision

- A source is one readable unit (one talk, one article, one note), described on the following axes
  - **Medium** (`medium`): talk, article, video, podcast, book, paper, doc, note
  - **Collection** (a folder and `_index.md`): event (conferences, meetups and so on; the type is `type`), series, book. Some sources have no collection
  - **Taken** (`taken`): live, watched, read, skimmed
  - **Time** (`date`)
- Notes researched by oneself or by AI have the medium `note` and a type (research, plan, record)
- They are placed in `sources/events/`, `series/`, `books/` and `items/<year>/`
- A source with a link target can have key points (`points`) and a link to its slides (`slides`)

## Options considered

- **Keep adding kinds**: rejected. One value cannot express a combination of medium and collection
- **Group articles and videos as "content"**: rejected. A talk is also a video once recorded, so it is not an axis to group by

## Consequences

- Videos, books and documents of the organization can be added without changing the structure. The export setting "only what one heard, watched or read oneself" (`firsthand`) works the same way for every medium
