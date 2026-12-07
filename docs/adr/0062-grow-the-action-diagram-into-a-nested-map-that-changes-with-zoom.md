---
status: accepted
amended-by:
  - ADR-0064
date: 2026-12-04
components:
  - export
  - map
  - diagram
stories:
  - S03
  - S04
  - S09
---

# Grow the action diagram into a nested map that changes with zoom

The part about zoom, and the empty frames of problems without actions, are withdrawn by [ADR-0064](0064-drop-the-zoom-levels-of-the-action-map.md).

Changes the part of [ADR-0051](0051-group-the-map-scene-by-goal-show-approaches-and-sp-and-drop-the-problem-board.md) about the action map. The problem map and its layouts stay as they were.

## Context and problem

- The action map put actions in problem frames inside goal or area frames. Actions under an {Approach} sat loose in the problem frame, so the map did not say which hypothesis an {Action} tests, while the action list already went problem > approach > action (ADR-0051)
- The whole (goals, problems and the order between problems) and the parts (approaches and actions) were on two maps, the problem map and the action map, and seeing how they connect meant going back and forth
- "Also" (the other goals of a {Problem}, `also` of actions and approaches) had no line anywhere
- One map with every level and every kind of line cannot be read; that is why ADR-0008 kept two maps
- The export carried three layouts for the action map (by area, by goal, ungrouped)

## Decision

- The action map becomes a nested map: goal or area frames hold problem frames, which hold approach frames with their actions, then the actions directly under the problem. It follows the grouping of the map scene, by goal or by area. The problem map stays, as the map of the order between problems (S03)
- What the nested map shows changes with zoom, one kind of line at a time
    - Far: the titles of goal and problem frames, actions as small blocks colored by status, and the order between problems
    - Middle: approach titles too, actions as one line (ID, status, SP), the order between problems and the path of a pressed action
    - Near: action cards as before, and the order between actions
- Lines of "also" are drawn, dashed, only for what is pressed or hovered. Drawn always, they would hide the shape of the main tree
- Highlighting and filtering work as before: a pressed item lights its path, and what filters leave out is dimmed in place
- The ungrouped action map is removed. The frames are how a nested map is read, so without them it is not one. The export carries two action layouts instead of three

## Options considered

- **Replace both maps with one nested map** : not taken. The order between problems reads better on its own map, without actions, and S03 uses that map as it is
- **Add the nested map as a third map** : not taken. It would hold the same frames as the action map, and the export would carry more layouts
- **Add approach frames only, without zoom** : not taken. Without one kind of line per zoom, the order between problems cannot join the order between actions on one map

## Consequences

- An action is seen inside the approach it tests, with the sum of SP of the approach on the frame
- A choice of the ungrouped action map remembered in the browser is no longer read
- Questions and their options (ADR-0053) keep the marks they have on the cards; showing them on the map is left until the map has been used
