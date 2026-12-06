---
status: accepted
date: 2026-12-06
components:
  - data
  - blocks
  - map
  - panels
stories:
  - S03
---

# Draw approach and action IDs in the color of their problem

## Context and problem

- Goals and problems have colors ([ADR-0055](0055-give-goals-and-problems-a-color-from-the-palette.md)), and the action diagram draws each problem frame in its problem's color, so the actions inside read as part of that problem
- The action list and board had none of it: the IDs of actions and approaches were gray text. Grouped by problem, only the problem heading had a color; grouped by status, nothing did, and which problem a card belonged to had to be read from the panel

## Decision

- The ID of an approach or action is drawn as a colored ID badge in the color of the problem it faces (an action through its approach). An action under a goal only takes the goal's color. One under neither stays a gray badge. Questions stay gray: they can span problems
- One function of the screen data (`ciOf` in `src/screen/data/map.ts`) decides the color of any ID, and one block (`ItemPill`) draws it, used in the action list, the cards of the board and the now scene, the action rows of the plan and the panels, and the heads of the action and approach panels
- Nothing is added to the data folder; the format does not change

## Options considered

- **A color field on actions and approaches** : not taken. Nobody asked to pick one, and an action that looks different from its problem would break the reading the diagram gives
- **The color of the goal** : not taken. The action diagram frames actions by problem, so the list and board would disagree with it, and an action can face a problem bundled into several goals

## Consequences

- Grouped by status, the board still shows which problem each card belongs to
- An approach and its actions share a color with their problem, so two problems of the same area look alike, as they already do on the map
