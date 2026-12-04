---
status: accepted
date: 2026-12-04
components:
  - export
  - map
  - state
stories:
  - S06
  - S05
---

# Lay out each milestone again at build time

## Context and problem

- The map draws coordinates decided at build time (ADR-0051, ADR-0062), and filters only dim what they leave out, so that the map keeps its shape while filters change
- Focusing on goals (ADR-0063, ADR-0065) cuts the frames of those goals out of the whole layout. A milestone cannot be cut out the same way: what it keeps is spread across frames
- With a milestone filter, the few actions of the milestone stay scattered across the whole map among dimmed ones. In a data folder of 104 actions, a quarter held 7, and seeing those 7 meant looking over the whole map. Narrowing should change the layout
- Laying out in the screen would need ELK in every export: about 1.5 MB more (22% of a 6.8 MB export), loaded every time it opens

## Decision

- The export lays out the diagrams again for each milestone and for what no milestone has (`flow.byMilestone`, keyed by the milestone ID and `_none`)
    - the action diagrams with the actions put in it (for `_none`, the actions without a milestone), in the frames of their problems and approaches
    - the problem diagrams with the problems the milestone filter keeps: the problems those actions move, their main problem and the ones they also move (for `_none`, the problems no action in a milestone moves). The screen filter and the export use one rule (`problemsMovedBy`)
- With a milestone filter, the map draws the layout of that milestone: what the filter leaves out is not drawn instead of dimmed. Focusing on goals cuts their frames out of that layout as before. The other filters (status, kind and so on) still only dim; laying out every combination is not worth it
- A milestone with nothing to draw shows a line saying so. The help of the diagram says it is laid out again
- Links to what the milestone leaves out are not drawn at the edge; the detail panel still lists them
- An export made before this has no `byMilestone`, and the screen dims as before

## Options considered

- **Run ELK in the screen** : not taken. It would lay out any filter again, but adds about 1.5 MB to every export and its loading to every opening, and nobody has asked to lay out by status or kind
- **Keep dimming** : not taken. The map stays a bird's-eye view after narrowing, which is what the user found inconvenient

## Consequences

- Measured on a data folder of 104 actions and 2 milestones: about 28 KB more coordinates (0.4% of the export) and about 120 ms more to build. It grows with the actions put in milestones, not with the number of milestones alone
- Edit mode lays out again on every write, so a write takes that much longer
- ADR-0051 and ADR-0062 ("filters do not move anything") now have one exception, the milestone filter
