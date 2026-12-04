---
status: accepted
date: 2026-12-04
components:
  - export
  - map
  - diagram
stories:
  - S03
  - S04
---

# Drop the zoom levels of the action map

Withdraws the part of [ADR-0062](0062-grow-the-action-diagram-into-a-nested-map-that-changes-with-zoom.md) about zoom, and the empty frames of problems without actions. The approach frames, the lines of "also" and focusing on a goal ([ADR-0063](0063-focus-the-map-scene-on-one-goal-and-draw-that-goal-alone.md)) stay.

## Context and problem

- The coordinates of the action map are decided once, at build time, from the size of the action cards seen near. Zoomed out, only what is drawn inside the boxes changed: the boxes kept their size and place, so the far and middle levels drew the same large map with less in it
- The far level drew the order between problems as curves across the whole map, over the frames. They crossed each other and the frames, and the map read worse than the action map of 0.26.0
- Labels grew as the map was zoomed out (`--zk`), so the titles of frames and the marks at the sides of a focused goal were cut or overlapped
- Map applications can change what they show with zoom because each level has a layout of its own. One layout for every level brings back the problem ADR-0008 solved with two maps
- Problems without actions got an empty frame so that lines could reach them, which added frames with nothing to read

## Decision

- The action map draws the same thing at every zoom: action cards, the order between actions, and the frames of goals or areas, problems and approaches. Labels keep their size
- The order between problems is read on the problem map only, as before 0.27.0
- Lines of "also" stay, dashed, for what is pressed or pointed at
- Problems without actions have no frame on the action map, as before 0.27.0. Lines of "also" to them are not drawn; focused on a goal, a problem of that goal without actions gets no mark at the side
- Narrowing the map is done by laying it out again for what is kept (focusing on a goal now, a milestone next), not by changing what boxes show

## Options considered

- **A layout per zoom level, built at export time** : not taken. It would multiply the layouts the export carries, and the levels would still need to be designed one by one
- **Keep the levels and tune the sizes** : not taken. The size of the boxes, not the labels, is what made the far level unreadable

## Consequences

- The action map reads as in 0.26.0, with approach frames inside problem frames
- What ADR-0062 left for questions on the map is unchanged
