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

# Focus the map scene on one goal and draw that goal alone

Widened to several goals side by side by [ADR-0065](0065-widen-the-goal-focus-to-the-goals-it-links-to.md).

Adds to [ADR-0051](0051-group-the-map-scene-by-goal-show-approaches-and-sp-and-drop-the-problem-board.md) and [ADR-0062](0062-grow-the-action-diagram-into-a-nested-map-that-changes-with-zoom.md), where filters only dim and never move what they leave out.

## Context and problem

- The detail panel of a {Goal} lists the {Problem} bundled into it, but not their {Approach} and {Action}, nor the order between them. No screen served S08 (see the progress of a goal)
- The map scene always drew the whole. Looking at one goal meant zooming into its frame among the others, and filtering dimmed the rest in place, so the map stayed an overview after narrowing it
- The coordinates inside a goal frame on the diagrams grouped by goal depend only on what is in that frame (`src/export/flow.ts`)

## Decision

- The map scene can be focused on one goal, or on the problems bundled into no goal. Focused, the problem map and the nested map draw the frame of that goal alone, at the top left, from the coordinates decided at build time. Nothing is laid out again on the screen
- Focus is entered from the detail panel of the goal ("Show on the map", which opens the action map from another scene), from the title of a goal frame on a diagram, and from the goal field of the filters. It is left with the chip in the toolbar or by choosing all goals
- Focus groups by goal. Grouping by area lets go of it, since area frames are not split by goal. The switches for ungrouped problems and for bundling links between frames are hidden while focused, as there is one frame
- Focusing selects the goal, so its detail panel shows the problems bound to it from other goals
- The focused goal goes into the URL after `@` on the map scene (`#adiagram@G01`, `@-` for no goal). It changes what the view is, not what is dimmed, and a link can open the map of one goal. The milestone filter and the other filters still only dim, inside the focused goal
- Links to items in other goals end at the side of the goal frame, left for links coming in and right for links going out, with a mark holding the ID of the other item. Pressing the mark selects that item. On the action map these are the order between actions, and lines of "also" when pressed (zoom levels withdrawn by [ADR-0064](0064-drop-the-zoom-levels-of-the-action-map.md))
- Narrowing lists and boards to the goal comes with this decision; laying out again what a milestone keeps is left open

## Options considered

- **A small map in the detail panel of the goal** : not taken. A nested map cannot be read at the width of the panel
- **A goal filter that dims like the others** : not taken. The map would still be an overview after narrowing it
- **Laying out the goal again on the screen, or a layout per goal at build time** : not taken. The coordinates inside the goal frame are already there
- **A goal page in the plan scene** : not taken. The lists and diagrams are in the map scene, and the same parts would be in two places

## Consequences

- One goal can be seen with its problems, approaches and actions on a map of its own, and shared as a link
- What a goal needs from other goals, and what it gives them, shows at the sides of its frame without leaving the focus
