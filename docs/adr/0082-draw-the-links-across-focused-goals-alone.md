---
status: accepted
date: 2026-12-06
components:
  - state
  - map
  - diagram
  - i18n
stories:
  - S08
  - S03
---

# Draw the links across focused goals alone

Adds a way to read an action diagram focused on two goals or more ([ADR-0065](0065-widen-the-goal-focus-to-the-goals-it-links-to.md), [ADR-0075](0075-place-focused-goal-frames-to-fit-the-screen-at-a-readable-zoom.md), [ADR-0079](0079-slide-linked-goal-frames-toward-their-links.md)). The diagram as laid out at build time ([ADR-0062](0062-grow-the-action-diagram-into-a-nested-map-that-changes-with-zoom.md)) stays the default.

## Context and problem

- Focusing on two linked goals is done to see how they meet: which actions of one goal wait for actions of the other, and what comes before and after
- A large goal alone is wider than the screen at the readable zoom, so two goals cannot be read together however their frames are placed. Looked at whole, the cards are too small to read, and most of them are not on the links between the goals
- Moving frames by hand would not change this: the frames themselves are too large

## Decision

- When the action diagram is focused on two goals or more and a link of "needed first" joins cards of two of them, the controls of the diagram have a switch to draw those links alone
- With it on, the diagram draws each link across the goals with the cards it comes from and leads to: all that comes before its later card and all that comes after it, followed through the links inside the goals shown. Other cards, problem frames and approach frames are not drawn
- These cards are laid out on the screen without ELK, as the chains of prerequisites in the plan scene are: a band per goal in the order of the frames, the cards in columns by the longest run of cards before them, stacked in the order they had in their goal where they share a column. Cards keep their size
- Switching fits the diagram again. The switch is not remembered: it is a way to read a focus, not a setting

## Options considered

- **Laying out the cards kept with ELK on the screen** : not taken. It would add ELK to the export (ADR-0062), and the cards kept form chains that columns by order lay out plainly
- **Laying out every pair of goals at build time** : not taken. The sets of goals that can be focused grow with every goal, and the cards kept depend on the links of the goals shown together
- **Moving goal frames by hand** : not taken. Two large frames still do not fit a screen at a readable zoom (see ADR-0079)

## Consequences

- Two linked goals can be read together at a readable zoom when the chains across them are short. A long chain still runs sideways
- Without the problem frames, a card is read by its ID and name; its problem shows in the detail panel
