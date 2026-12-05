---
status: accepted
date: 2026-12-06
components:
  - export
  - state
  - map
  - diagram
stories:
  - S08
  - S03
---

# Place focused goal frames to fit the screen at a readable zoom

Changes the part of [ADR-0065](0065-widen-the-goal-focus-to-the-goals-it-links-to.md) that puts the frames of the goals shown in the order they were added, and how the frames are wrapped into rows. What is shown and how it is added or taken off stay as they were.

## Context and problem

- A diagram focused on goals is fitted to the width of the screen and not below 75 %, where the 14px names of the cards stay at 10px or larger, and scrolls the rest. The frames were wrapped into rows so the whole would fit a screen of a fixed shape at the largest zoom, which the fit no longer does: rows wider than the screen at 75 % had to be scrolled sideways
- The frames were put in the order the goals were added. Two goals joined by links could end with the linked cards at the far ends of the two frames, with a long line across the diagram between them
- Inside a goal, problem frames were laid out wide (an aspect ratio of 2.2 for the layered layout of each problem). With a few problems, a goal frame left wide bands with no cards, so a large goal did not fit the width of the screen at 75 % even alone

## Decision

- Problem frames in the action diagram are laid out with an aspect ratio of 1.2 instead of 2.2, so goal frames are narrower and fuller. In a sample of twelve goals, the largest frame went from 2640 to 1880 wide, and the share of the frame covered by cards from 0.24 to 0.40
- The smallest zoom of a focused diagram is `FLOW.readable` (0.75), shared by the fit and the placement
- Focused frames wrap into rows at most as wide as fits the screen at that zoom (the width of the window, in steps of 80px; the detail panel does not count, so opening it does not move the frames). Of the arrangements that fit, the one that runs least down the screen is taken
- Where links join cards of two frames shown, the frames may leave the order they were added in: among arrangements that run at most 1 / 0.8 of the shortest, the one with the shortest lines between frames on the screen is taken. Up to five frames, every order is tried; beyond that, the order they were added in. Without such links, the order they were added in is kept

## Options considered

- **Moving goal frames by hand** : not taken. At the readable zoom, a large goal fills the width of the screen alone, so a frame dragged beside it is out of sight to the side instead of below; two large goals cannot be read on one screen however they are placed
- **Laying out the focused goals again on the screen, cards and all, so lines between goals are short** : not taken, as in ADR-0065 (about 1.5 MB of ELK in the export)
- **Wrapping rows to fit the whole on one screen** : not taken. With two large goals, the whole shrinks to 27 to 65 % on a screen 1600 wide, below the readable zoom the fit keeps
- **Other ELK settings inside a goal (separate components packed, other node placement, post-compaction, other aspect ratios for goal frames)** : tried on the same sample; none filled frames as much as the aspect ratio of problem frames

## Consequences

- A single large goal fits the width of the screen at the readable zoom (in the sample, 11 of 12 goals at 1600 wide instead of 10)
- Two goals joined by links sit in the order that keeps their lines short, by 25 to 65 % on the screen in the sample
- Two large goals are stacked, and the second is below the first screen; reading both takes scrolling
- The placement depends on the width of the window, so the same URL can place frames differently on two screens
