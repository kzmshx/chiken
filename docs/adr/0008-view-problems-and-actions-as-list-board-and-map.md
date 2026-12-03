---
status: superseded
superseded-by: ADR-0051
date: 2026-11-30
components:
  - map
  - export
  - diagram
---

# View problems and actions in three views: list, board and map

Superseded by [ADR-0051](0051-group-the-map-scene-by-goal-show-approaches-and-sp-and-drop-the-problem-board.md): the map scene is grouped by goal, and the problem page has only the list and the map.

## Context and problem

For problems and actions, there are times to list and compare them, times to survey them together, and times to follow the links before and after.

## Decision

- The problem page and the action page both have three views with the same names: list (a table with one row each), board (cards in columns by area or by problem) and map (a diagram of the links)
- The map places problems inside the frame of their area (for actions, actions inside the frame of their problem), with earlier ones further to the left. The coordinates are decided with ELK at export time and put in the HTML. Whether to group by area frames can be switched
- Clicking or hovering highlights the earlier and later items, including indirect ones

## Options considered

- **Put problems and actions in one diagram**: rejected. The two kinds of links mean different things, and lines for both in one diagram cannot be told apart

## Consequences

- When moving between pages, the same view can be picked in the same position. On the map, text is unreadable when the whole is zoomed out, so one zooms in to read
