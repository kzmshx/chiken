---
status: accepted
date: 2026-12-06
components:
  - edit
  - map
  - diagram
  - i18n
stories:
  - S08
---

# Draw links and add actions on the action diagram

Brings the drag of [ADR-0037](0037-set-goals-and-bundle-problems-by-drawing-lines-on-the-goal-page.md) to the action diagram of edit mode. The diagram itself, and how it is laid out (ADR-0062, ADR-0075), stay as they were.

## Context and problem

- In edit mode, an action could be added and an action needed first could be linked only from the detail panel (the entries under a problem or approach, and "add an action needed first"), by picking IDs from a list. The diagram shows where the actions sit and what follows what, but nothing could be written on it
- Each write makes the server build the diagram again, and the diagram fitted itself to the screen every time it got a new layout. Writing from the diagram would lose the zoom and the place being looked at on every write

## Decision

- An action card on the diagram has a handle at its right edge in edit mode. Dragging a line from it to another card (or pressing the handle, then the card) opens a field for the reason, and writes `link --from <the card dragged from> --to <the card dropped on> --kind pre --reason …`: the first is needed first. If they are linked already, the field holds the reason and the write rewrites it
- The heading of a problem frame and of an approach frame has an entry to add an action under it, shown on the frame pointed at. It opens the same draft as the detail panel, and the action made is selected
- The field and the draft float at the top of the diagram at the size of the screen, whatever the zoom of the diagram
- The diagram fits itself to the screen again only when the outer frames drawn (goals, areas) change. A new layout with the same frames, as after a write, keeps the zoom and the place, and the selected card is brought into view if it is not
- The drag lives in a layer over the diagram, so moving the pointer does not draw the diagram again

## Options considered

- **Keeping the frames where they were after a write** : not taken. The layout is decided at build time with what is in each frame (ADR-0062); a card added or linked moves others. Keeping the zoom and bringing the selected card into view keeps the place without a second layout on the screen
- **Adding actions to a problem with no actions from the diagram** : not taken for now. Such a problem has no frame on the action diagram; the detail panel adds its first action

## Consequences

- Actions and the order between them can be written while reading the diagram
- After a write, cards near the one written may move inside their frames
- Changing the milestone filter no longer fits the diagram again when the outer frames stay the same
