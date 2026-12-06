---
status: accepted
date: 2026-12-06
components:
  - export
  - data
  - map
  - diagram
  - state
  - parts
stories:
  - S08
---

# Make each action card as tall as its name

Changes the part of [ADR-0062](0062-grow-the-action-diagram-into-a-nested-map-that-changes-with-zoom.md) where every card of a diagram has the size of the layout. Problem cards keep one size.

## Context and problem

- An action card was 264 by 140: a row of badges, room for three lines of the name, and a row of the plan (milestone, SP). In a sample of 147 actions, 101 names took two lines and 25 one, so most cards had an empty band between the name and the plan row
- With values not set left out (ADR-0077), the plan row was often empty too
- Cards added by AI were marked twice, by a dashed border and an AI mark, and in the sample 123 of 147 cards were by AI, so the mark said nothing on most of the diagram
- A name with a space between a digit and a full-width word broke the line between them

## Decision

- An action card has two rows: the head row (ID, kind, the status as an icon when started, details, and at the right the milestone and SP when set) and the name
- Each action card is as tall as its name: one to three lines of 21px. The layout gives ELK the height of each card, and the payload keeps it in `cards[id].h` when shorter than `card.h` (the tallest card). Readers of a card's size use `cardBox` or `c.h ?? card.h`
- The lines are estimated at build time from the characters (full width 14px, capitals and digits 8.6, other letters 7.2, a space 3.6, against 224px), fitted on 147 names measured in a browser: one took a line more than estimated, eleven a line less. A name longer than its card is cut with an ellipsis, and the whole name shows on hover, as before
- Cards with a border (action and problem cards) tell an AI suggestion by the dashed border alone; the help of the diagrams says so. Rows without a border keep the AI mark
- A digit and a full-width word after a space stay on one line on the card

## Options considered

- **One height for all cards, without the plan row (112)** : not taken. Names of two lines, most of them, still left a band of 21px
- **Measuring the names in the browser and laying out on the screen** : not taken. The coordinates are fixed at build time (ADR-0062), and laying out on the screen would add ELK to the export
- **Keeping the AI mark on cards** : not taken. With most cards by AI, the mark repeats on nearly every card

## Consequences

- Diagrams are shorter: two-line cards are 92 tall instead of 140
- The estimate depends on the fonts; on a screen whose font runs wider, a name may be cut a line early, with the whole name on hover
- The payload of action layouts gains a height per card that is not the tallest
