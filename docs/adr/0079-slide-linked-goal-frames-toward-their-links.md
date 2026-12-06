---
status: accepted
date: 2026-12-06
components:
  - state
  - map
stories:
  - S08
  - S03
---

# Slide linked goal frames toward their links

Adds to [ADR-0075](0075-place-focused-goal-frames-to-fit-the-screen-at-a-readable-zoom.md), which wraps focused goal frames into rows that fit the screen at a readable zoom. Which frames go in which row stays as it decides.

## Context and problem

- Rows start at the left and frames at the top of their row. With one wide goal and one narrow goal, the narrow one goes in the row below and sits at the left, whatever links join them
- A link from a card at the right of the wide frame to a card in the narrow frame then runs diagonally across the wide frame. Looked at whole, the narrow frame sits away from the card it is linked to and the space at its right is empty

## Decision

- After the rows are chosen, each row slides to the right into the space its row leaves, by the mean of how far its links to frames in rows above ask, as far as the space goes
- Then each frame shorter than its row slides down, by the mean of how far its links to frames above and beside it ask, as far as the height of the row goes
- The size of the whole and the rows do not change, so the zoom and the scroll of ADR-0075 stay as they were. Without links between the frames shown, nothing moves

## Options considered

- **Moving frames by hand** : not taken for now. Positions would have to be kept per set of goals and would go stale when a write changes the size of a frame. Sliding gets the frames next to their links without that; moving by hand stays open if this is not enough
- **Letting a row run wider than the screen so linked frames sit side by side** : not taken. The diagram would scroll both ways at the readable zoom (ADR-0075)

## Consequences

- A narrow goal linked to a wide one sits under the card it is linked to, and the line between them is short and straight
- Frames no longer line up at the left of their rows when links join them
