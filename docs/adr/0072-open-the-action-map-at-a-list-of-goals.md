---
status: accepted
date: 2026-12-05
components:
  - map
  - state
stories:
  - S08
  - S03
  - S04
---

# Open the action map at a list of goals

Changes [ADR-0063](0063-focus-the-map-scene-on-one-goal-and-draw-that-goal-alone.md) and [ADR-0065](0065-widen-the-goal-focus-to-the-goals-it-links-to.md), where the whole map was what the action map showed until a goal was chosen.

## Context and problem

- With no goal chosen, the action map drew every goal frame side by side and fitted their width to the screen. On a data folder of 11 goals and 130 actions that is 21 to 34 percent, where no card can be read and the lines between frames cannot be followed
- Reading a goal already meant focusing on it (ADR-0063) and adding the goals it links to (ADR-0065). The whole map was the first thing shown but not where the reading happened
- ADR-0064 dropped drawing more detail as one zooms in. Making the whole map readable would mean laying the frames out again, not zooming

## Decision

- Grouped by goal with no goal chosen, the action map shows a list of the goals instead of the diagram: for each goal, its name, its kind and status, and the number of problems, actions and SP under it that the filters keep (with a milestone filter, those in the milestone). The problems bundled into no goal come last
- Pressing a goal focuses the map on it (ADR-0063); the goals it links to are added from there as before (ADR-0065)
- "Draw all goals" focuses on every goal in the order of the list, which draws what the whole map drew
- Grouped by area, the action map draws every area frame as before: areas are few, and there is no focus on an area
- The problem map is not changed: it is read without frames by default, where its cards are readable

## Options considered

- **Lay the goal frames out in rows and open at a readable zoom** : not taken. It changes how coordinates are decided at build time, and a zoom that can be read shows only a corner of the map
- **Keep the whole map as the entry** : not taken. The first thing shown cannot be read
- **Focus on areas too** : left out. Areas are few enough to draw at once

## Consequences

- The action map opens at something that can be read and pressed, and every diagram drawn is of goals chosen
- The URL of the list is the URL of the map with no goals (`#adiagram`), as before
