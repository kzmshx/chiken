---
status: accepted
date: 2026-12-01
components:
  - panels
  - store
  - domain
  - export
---

# Make the body the main part of the source detail, and switch to the insights with tabs

For sources with a body, revise the shape of the detail panel of [ADR-0020](0020-split-the-source-detail-into-summary-takeaway-and-insights.md). The shape for sources without a body, folding impressions into insights, and the role of the takeaway stay as in ADR-0020.

## Context and problem

chiken did not read the body of source notes, and the detail panel showed only the summary (`sum`, `points`) and the insights. That caused these problems.

- Research notes have no URL. The body (comparison tables, links to sources) is the whole of the source, yet it could not be read from the map. An insight that said only "AI research" could not be followed to its grounds
- The bodies of sessions also hold the flow of the talk, numbers and sources. The screen showed only the points taken from them
- ADR-0020 made insights the main part of the detail panel to fix "insights are far away". But insights have other views, the insight list and the problem detail. The only place to read the source itself is the source detail

## Decision

- chiken reads the body of a source and puts it in the map, without the title line (`# …`) and HTML comments. A body of only a URL (a note just made for an article) is treated as no body
- The detail of a source with a body has "Note" and "Insights" tabs under the title
    - The note tab shows the takeaway and the body. The body gets no heading of its own. `##` in the body is shown with the same weight as the section headings of the detail panel (16px with a line above)
    - The insights tab shows the insight list and "Filter by problem"
    - The summary (`sum`, `points`) is not shown in the detail panel, since it overlaps with the opening or the points section of the body. `sum` is used in lists and exports
    - Impressions, venue photos and linked sources go after the note tab as collapsed sections
- The first tab depends on where the detail was opened from. Opened from a list, it shows the note tab. Opened from an insight, it shows the insights tab and highlights that insight
- Sources without a body keep the shape of ADR-0020 (the summary, takeaway and insights sections)
- Wiki links in the body that point to another source note are resolved to the source ID when read, and become links that open that source in the map. Paths written from outside the data folder (from the folder that holds the data folder) are resolved too if their end matches. Other wiki links show only the name
- Strikethrough is only for text wrapped in `~~`. In GFM a single `~` also makes strikethrough, which erases the contents of text written like `~A, B~`
- Each export decides with `body` (shown by default) whether to show bodies. `body: false` hides them. In exports with rules, the replacements apply to the body, and lines containing dropped or forbidden words are removed (the same as the action detail). The check reports exports that filter by groups and do not write `body` (the body may still hold what the left-out insights said)

## Options considered

- **Put the body after the insights in a closed section (showing only its list of headings)**: rejected. It keeps the order of ADR-0020, but the main part of the source becomes reference material. The body would also need a heading named Body
- **Put the body after the insights, open**: rejected. In long notes, thousands of px of body follow the insights and bury sections such as linked sources
- **Make one flow (takeaway → body → insights)**: rejected. In long notes the insights end up about 7,000px down, and "Filter by problem" moves far away too. The body is read from the top, while insights are skimmed after filtering by problem; they are read in different ways
- **Do not read the body, and add the points of notes to `points`**: rejected. Tables and links to sources would move into frontmatter strings, and the same content would be held in two places
- **Build links between sources from wiki links in the body**: rejected. As in [ADR-0018](0018-hold-links-between-sources-in-the-same-shape-as-actionlink.md), links are held in `refs`. Links in the body are only made followable when reading

## Consequences

- Research notes can be read in the map. Opening from an insight opens the insights tab, so one can look at the grounding insight and then read the original text on the note tab
- The map HTML grows by the size of the bodies
- Where bodies quote the user's own notes, exports handed to others write `body: false`, or the bodies are put into a shape that can be handed out
- The ingest skill is written assuming the body is the main part of the source detail (the heading line and the opening paragraph do not repeat the title, the date and time or the speakers)
