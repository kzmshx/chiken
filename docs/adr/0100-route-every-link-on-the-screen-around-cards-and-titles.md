---
status: accepted
date: 2026-12-07
components:
  - data
  - diagram
  - export
  - state
---

# Route every link on the screen around cards and titles

## Context and problem

- The map diagrams drew links in two ways. Links inside one frame were the polylines ELK routed at build time; links across frames (between approaches, problems or goals) were curves the screen drew from the side of one card to the side of the other
- A curve knows nothing of what lies between its ends. A link from a goal above to a card below came down the left side of the card it entered, and crossed the titles of the goal and problem frames on its way; it went under the cards but over the titles
- Focusing on goals moves the frames on the screen after the build ([ADR-0063](0063-focus-the-map-scene-on-one-goal-and-draw-that-goal-alone.md), [ADR-0075](0075-place-focused-goal-frames-to-fit-the-screen-at-a-readable-zoom.md)), so a route decided at build time can only cover a link that stays inside one frame
- The links leaving the focused goals ended at their marks in a third way, a curve of their own

## Decision

- ELK only places. Every line of a diagram, inside a frame or across frames, and from a card to the mark of an item outside the focused goals, is routed by one router on the screen over the final layout (`src/screen/data/route.ts`). The build no longer keeps ELK's routes
- A line is orthogonal, with rounded corners. It leaves a card from the side facing the other end, on a short stub, and goes around the cards (with 4px kept free) and the title rows of the frames. The title rows of the outermost frames reach 12px beyond the frame, so lines between frames run in the gap and not on a border
- The route is the cheapest path on a sparse grid made of the edges of the obstacles near the two ends and the middle of each gap between them: its length, more for running along an edge than down the middle of a gap, and a cost for each bend. A side whose stub would end in an obstacle gives way to the next side toward the other end
- Lines on one side of a card are spread along it in the order of their other ends. Parts of lines that run along the same grid line over the same stretch are spread apart a few pixels
- Lines go under the cards. A line never crosses a card or a title, so the highlighted path no longer goes above the cards; it is drawn last, outlined where it crosses other lines. Links across frames stay a little stronger than links inside one
- Routing runs again only when the layout, the links or the marks change, not on hover

## Options considered

- **Keep ELK's routes inside frames and route only the links across frames** : not taken. Two ways of drawing for one kind of line, and the routes inside frames would be computed at build time for every milestone while the rest is computed on the screen
- **Let ELK route the links across frames (hierarchical layout)** : not taken. It broke the layout of the frames before, and the screen moves the frames afterwards anyway
- **libavoid-js** : not taken. About 1 MB of WebAssembly in every export, under LGPL, for what a small grid search does at the size of these maps
- **Choose the sides of the curves better** : not taken. It keeps a line off the side of the card it enters, but not off the titles and cards between its ends

## Consequences

- No line crosses a card or a frame title. A link between goals far apart runs around the frames, and is longer than the curve was
- The export is a little smaller (no routes for every milestone). Routing the lines of a whole diagram of about 70 links takes 10 to 300 ms in a browser, once per layout
- The look of lines inside frames changes from ELK's: they are routed by the same rules as the rest
