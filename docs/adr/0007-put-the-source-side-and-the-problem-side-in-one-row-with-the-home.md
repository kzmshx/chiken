---
status: superseded
superseded-by: ADR-0031
date: 2026-11-30
components:
  - shell
  - state
  - library
  - map
  - panels
  - home
---

# Give the screen a source side and a problem side, and put the home and four pages in one row

Replaced by [ADR-0031](0031-make-the-screen-four-scenes-plan-now-map-and-library.md). As the levels grew, what people wanted to see came to divide by what is decided and when, rather than by purpose (presenting insights, explaining problems). So the two sides were dropped for four scenes.

## Context and problem

A map is looked at for two purposes. One is to present insights picked up from something, following their content (a conference report, for example). The other is to explain the problems one faces with the map, so that the study and the grounds can be traced. The first starts from sources, the second from problems.

## Decision

- Pages come in two sets: the source side (sources, insights) and the problem side (problems, actions). Together with the home at the front, they are put in one row on the top bar. `start` of an export puts the set to open first at the front (by default, an export narrowed to sources starts on the source side)
- There is one home, and its content changes with the purpose of the export. Starting from the source side, it is the cover of a collection (title, period, counts, related problems, summary). Starting from the problem side, it is an overview of the problem map
- The search box, filters and view switch of a page are gathered in the toolbar below the top bar
- The detail panel is shown only when something is selected. Clicking a problem opens it in the detail panel without moving to another page
- The view and the selection are stacked in the URL as `#<view>:<ID>`, so the browser's back and forward go back to them
- Screen words are named after the nouns of the content (sources, insights, problems, actions). The data keys stay the English `sources` and `source`. In an export narrowed to one event, sources are called sessions. The home of the source side of an export that does not narrow the range is called "Library"

## Options considered

- **Line up source, insight, problem, action in the order of the flow**: rejected. For explaining, sources are on the side of the grounds, which does not match what one wants to see first
- **Make the two sides tabs, each with its own overview**: rejected. In use, there were three levels (tabs, pages, views), and the two overviews and the whole detail panel overlapped

## Consequences

- A conference report can be read from the cover through the flow of sources, and a personal map lets one trace the grounds from the problems
