---
status: accepted
amended-by:
  - ADR-0099
date: 2026-12-07
components:
  - export
  - map
  - diagram
  - state
---

# Never cut the title of a goal or area frame

## Context and problem

- The outermost frames of the map diagrams (goals, areas) show their name in a title row of fixed height (60px), cut after two lines
- A goal frame is as wide as what is inside it. Filtered to one milestone, a goal with one action is about one card wide, and a goal name of a sentence is cut to its first words: the frame no longer says which goal it is, and the name was only on hover

## Decision

- The title row of an outermost frame is as tall as its name takes at the width of the frame, and at least 60px. The name wraps and is never cut
- Nothing is measured at build time, so the lines are estimated from the characters, as the names of action cards are ([ADR-0078](0078-make-each-action-card-as-tall-as-its-name.md)): the width of the text at the size of the title, a tenth more for bold, and about three characters left at the end of each line, where Japanese breaks between phrases. The room is the frame less its padding, the mark, the × of a focused frame and, in the problem diagrams, the counts. The estimate leans toward a line too many
- The width of a frame comes from what is inside it, and the title does not change it. So the layout runs once, then each frame whose name needs more grows by that much, what is inside it moves down by as much, and only the outermost frames are packed again as boxes. Nothing inside a frame is laid out again
- `FlowFrame` carries `head`, the height of the title row, when it is taller than 60px. The screen gives the row that height and puts the mark beside the first line
- The bands of the links across focused goals are as wide as their columns, not as the goal frame: they estimate the title row again at their own width
- The names of problem and approach frames stay on one line, cut, as before

## Options considered

- **Measure the names in the browser and lay out on the screen** : not taken. The layout is done at build time with ELK, and the screen only draws it; measuring would mean laying out again on every load
- **Widen a frame to fit its name on two lines** : not taken. The frames are packed to fit the screen at the readable zoom (ADR-0075); a few long names would spread every row. Taken later, with an upper bound, by [ADR-0099](0099-widen-a-goal-or-area-frame-to-fit-its-name-in-two-lines.md)
- **Lay out the whole diagram again with the taller rows** : not taken. Packing the outermost frames again gives the same result for what is inside them at a fraction of the time

## Consequences

- Every goal name can be read on the diagram, whatever the width of its frame
- A frame with a long name is taller, so the packing of the outermost frames can differ from before
- When the estimate is off, a title row keeps a little empty room; it runs short only for a name far outside the fitted cases
