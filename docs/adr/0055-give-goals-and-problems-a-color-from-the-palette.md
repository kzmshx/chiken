---
status: accepted
date: 2026-12-04
components:
  - domain
  - markdown-folder
  - store
  - map
  - plan
  - panels
stories:
  - S02
  - S03
---

# Give goals and problems a color from the palette

## Context and problem

- Problems take the color of their area, and the map tells areas apart by it. Goals had no color: their IDs were gray, and the frames of the goal grouping of the map diagrams were all the same, so following one goal across the plan, the map and the details meant reading its ID each time
- A person sometimes wants one problem to stand out, or two goals to look alike, and could not say so
- A color that follows the name changes every time the name is written better, which is often for goals made by AI and renamed later

## Decision

- Name the nine colors of the palette the screen already has (`--s1` to `--s9`, each with a light and a dark value): blue, orange, teal, amber, pink, green, violet, red, brown
- Add the optional field `color` to goals and problems, one of those names. It is set with `chiken goal|problem set <ID> color <name>` and cleared with an empty value, and in edit mode from the ID in the detail panel
- Without it, a goal takes the color of its ID: the number in the ID picks the palette in order (G01 blue, G02 orange, and on, round after nine), so goals made one after another differ and renaming keeps the color. An ID without a number falls back to a hash of the ID
- Without it, a problem keeps the color of its area, so the map still tells areas apart. Only a problem with `color` changes, and its area keeps its own color where the area is shown
- The goal color is used on the ID of the goal wherever it appears (the cards of the goal page, the detail panel, links and group heads) and on the frames of the goal grouping of the map diagrams. The problem color is used wherever the problem ID appears
- The field is part of format 9 ([ADR-0053](0053-hold-forks-as-questions-and-fold-alternatives-and-goal-uncertainties-into-them.md)) and only adds. A name outside the palette is an error of the check

## Options considered

- **A hash of the name, as labels on GitHub do** : not taken. The color would change on every rename
- **Any color code (`#ff8800`)** : not taken. Each color of the palette has a light and a dark value checked for contrast; a free code would have one value and could disappear on one of the themes
- **Give problems a color by ID too** : not taken. The map uses the color of the problem to tell areas apart, and that would be lost

## Consequences

- A goal can be followed by its color across the scenes, with no setting
- A goal and the area of a problem may share a color; the goal color sits on goal IDs and goal frames only, and areas on problem IDs and area frames, so they are told apart by where they are
- More than nine goals repeat colors in order
