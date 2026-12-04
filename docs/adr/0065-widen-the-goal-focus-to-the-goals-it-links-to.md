---
status: accepted
date: 2026-12-04
components:
  - map
  - state
  - diagram
stories:
  - S08
  - S03
  - S04
---

# Widen the goal focus to the goals it links to

Adds to [ADR-0063](0063-focus-the-map-scene-on-one-goal-and-draw-that-goal-alone.md), where the map scene is focused on one goal.

## Context and problem

- Focused on one goal, a link to an item in another goal ends in a mark at the side of the frame. Pressing the mark selected the item, but the map did not show its goal
- Seeing how two goals depend on each other meant leaving the focus and going back to the whole map, where every other goal shows too
- The coordinates inside a goal frame depend only on what is in it, so frames can be put side by side without laying anything out again

## Decision

- The map scene is focused on a list of goals instead of one. Their frames are drawn in a row from the left, in the order they were added, apart enough for the marks at their sides
- Pressing a mark adds the goal of the other item to the right and selects the item. A problem bundled into no goal adds the frame of no goal
- Links between the goals shown are drawn as lines between their frames, as on the whole map. Only links to goals not shown end in marks
- With several goals shown, × on the title of a frame takes that goal off. The chip in the toolbar names every goal shown, and its × shows every goal
- The entries of ADR-0063 (the detail panel of a goal, the title of a frame, the goal field of the filters) still focus on that goal alone
- The URL lists the goals after `@`, joined by commas, in order (`#adiagram@G01,G03`). A URL with one goal reads as before
- Lists and boards show the groups of the goals shown, in order, then the problems bound to one of them whose main goal is not shown

## Options considered

- **Pressing a mark focuses on the goal of the other item alone** : not taken. The goal it was pressed from disappears, so the link between the two cannot be seen
- **Laying out the goals shown again** : not taken. The coordinates inside each frame are already there, and laying out on the screen would add about 1.5 MB of ELK to the export

## Consequences

- Two or more goals that depend on each other can be seen together, without the rest, and shared as a link
- Frames in a row grow wide; with many goals added, the map is zoomed out to fit, as the whole map is
