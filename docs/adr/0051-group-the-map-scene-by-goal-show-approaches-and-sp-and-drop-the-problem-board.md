---
status: accepted
date: 2026-12-03
components:
  - map
  - state
  - shell
  - export
  - diagram
stories:
  - S03
  - S04
  - S09
---

# Group the map scene by goal, show approaches and SP on the action pages, and drop the problem board

Replaces [ADR-0008](0008-view-problems-and-actions-as-list-board-and-map.md).

## Context and problem

The map scene serves three stories: deciding the priority of each {Problem} (S03), estimating the weight of solving a {Problem} (S04) and reviewing a {Problem} (S09). S03 and S09 group by {Goal}: priority and review are weighed within the {Goal} the problems stand in the way of. S04 groups by {Problem} and weighs the SP of each {Action} and the "why it may work" of each {Approach}.

The map scene followed ADR-0008 instead: every view of problems and actions was grouped by area, and the action list and board went area > problem > action, without approaches or SP. Problems bundled into one goal were spread over several areas, and an action split into PBIs under an approach (ADR-0029) looked like loose actions under the problem. The problem list and the problem board showed the same items in the same groups; the list compares the priority inputs as columns of numbers, and no story used the board.

## Decision

- The lists and boards of the map scene are grouped by {Goal} by default, and can be switched to by area. The choice is shared by the problem and action pages and remembered in the browser
    - By goal, goals come in ID order. A problem is listed under its main goal only (the main link, else the first; ADR-0029), and its other goals are marked after its name. Problems bundled into no goal come last under "no goal"
    - The problem map and the action map get goal frames as well as area frames, following the same switch (the action map nests problem frames in goal frames); the ungrouped layouts stay. Coordinates are still decided at export time
- The action list and board go group (goal or area) > problem > approach > action. An approach heading shows its name, its "why it may work" and the sum of SP under it; a problem heading shows the sum of SP under it. Each action shows its SP. Actions under the problem directly come after its approaches
- The problem page has two views, list and map. The problem board is removed; its URLs (`#pboard`) open the list. The action page keeps list, board and map

## Options considered

- **Keep grouping by area and add a goal column**: rejected. The rows of one goal stay apart, so they cannot be compared side by side, which is what S03 and S09 do
- **List a problem under every goal it is bundled into**: rejected. The same row twice reads as two problems, and the sums per goal would count it twice; the levels add up along main parents only (ADR-0029)
- **Replace grouping by area**: rejected. Areas are still how the work is divided, and the home summary and the action map are drawn by area
- **Keep the problem board**: rejected. It showed the same groups and fewer numbers than the list, and keeping a third view costs every change to the problem page

## Consequences

- Moving between the problem and action pages keeps the same grouping. Moving from the action board to the problem page opens the problem list
- The export carries two more diagram layouts (problems and actions in goal frames). On a data folder of about 30 problems and 100 actions, the HTML grew by about 12 KB of 7.6 MB
- The outermost frames of the diagrams (goals and areas) are the headlines of the diagram: they sit farther apart than the cards inside them and have larger titles. The titles of the problem diagram carry the counts in the frame: problems, and by area also the insights that support them, counted once (story S13)
- The diagrams can bundle links between the outermost frames (story S13): each link is hidden, one line per pair of frames carries the count of links between them, and the path of a chosen item still shows link by link. Without frames, bundling only hides the links. The choice is remembered across both diagrams (`chiken.lines`). Looking at areas as rounder, more separate shapes, or moving them by hand, would change how coordinates are decided at build time and is left out
