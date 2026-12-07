---
status: accepted
date: 2026-12-07
components:
  - export
  - map
  - diagram
---

# Widen a goal or area frame to fit its name in two lines

## Context and problem

- Since [ADR-0098](0098-never-cut-the-title-of-a-goal-or-area-frame.md), the name of an outermost frame wraps at the width of the frame and is never cut
- A frame is as wide as what is inside it. Filtered to one milestone, many goals keep one action, and their frames are one card wide (about 320px). A name of a sentence then takes five to seven lines of six or seven characters each: the frame is a tall narrow strip and its name is hard to read
- ADR-0098 did not widen frames, so that a few long names would not spread every row at the readable zoom ([ADR-0075](0075-place-focused-goal-frames-to-fit-the-screen-at-a-readable-zoom.md))

## Decision

- An outermost frame grows wider when its name takes more than two lines at the width of what is inside it: to the narrowest width where the name takes two lines, and at most `FRAME_WIDEST`, the width of a frame with two action cards side by side (624px)
- A name that does not fit in two lines at `FRAME_WIDEST` gets the narrowest width, up to `FRAME_WIDEST`, where it takes the fewest lines. The lines are estimated as in ADR-0098, so the width leans toward a little more room than the name needs
- The frames inside it with nothing to their right (problem frames in the action diagrams) grow to its new right side, so no empty strip is left beside them. What is inside those frames stays where it is. Cards (problem cards in the problem diagrams) do not grow
- The height of the title row is then worked out at the new width, as in ADR-0098, and only the outermost frames are packed again
- In the problem diagrams the counts follow the name or go under it by the width after growing (`FRAME_NARROW`)

## Options considered

- **Keep the width and let the name wrap (ADR-0098)** : not taken any more. Readable in the end, but a frame of one card turns into a strip of seven lines
- **Widen until the name fits in one line** : not taken. A goal name of a sentence would make frames over 1000px wide, and two of them no longer fit side by side at the readable zoom
- **No upper bound** : not taken, for the same reason. At `FRAME_WIDEST` two frames still fit side by side on a screen 1280px wide at the readable zoom (624 × 0.75 = 468)

## Consequences

- Goal frames of one card show their names in two or three lines instead of five to seven
- Frames with long names are wider than what is inside them, so the outermost frames are packed differently from before
- In the problem diagrams a frame of one problem card has room on the right of the card
