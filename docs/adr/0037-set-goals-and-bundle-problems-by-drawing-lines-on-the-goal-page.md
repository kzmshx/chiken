---
status: accepted
date: 2026-12-02
components:
  - cli
  - export
  - scenes
  - edit
  - panel
stories:
  - S01
  - S02
---

# Set goals and bundle problems by drawing lines on the goal page in edit mode

Decides the edit mode operations that [ADR-0036](0036-put-the-goal-page-in-the-plan-scene-and-draw-lines-from-strategy.md) left to a separate decision.

## Context and problem

The page for setting goals shows the links strategy → goal → problem as lines, but even in edit mode it was only for viewing. To act on what was found on the page, one had to leave the screen.

- To set a goal from a strategy with "No goal yet", one ran `goal add` in the CLI, read the ID it printed and ran `tag`. Two separate steps
- There was no operation to bundle an unbundled problem into a goal, not even in the detail panel. Only `link --from <goal> --to <problem> --reason …` in the CLI
- There was no operation on the screen to remove a problem from a goal either

## Decision

- Only in edit mode, a handle appears on the right edge of a strategy card or a goal card when it is hovered. A line is drawn from the handle and linked by releasing it on the target card, or by pressing and releasing and then pressing the target. Esc cancels
    - From a strategy: link to a goal card (`tag`). Dropping on the "New goal" drop zone shows a draft card and sets a new goal. The drop zone and the draft card appear where the goal will go once set (among idea goals, at the position in the order of that strategy)
    - From a goal: bundle into a problem card (`link`). Dropping on the "New problem" drop zone adds a problem with a draft card and bundles it into that goal in the same write. The drop zone and the draft card appear after the problems bundled into that goal. What is written is the name, the area, the current state and the reason it is an obstacle. "Concerns" and "My view" are written through "Open the file" in the detail panel
- Once the target is decided, a reason field appears beside the target card. If already linked, the current reason is filled in, and the field is also used to rewrite it. The reason between a goal and a problem is required; between a strategy and a goal it is optional (keeping the shape of [ADR-0034](0034-make-insight-links-one-shape-that-links-any-model-with-a-reason.md))
- A goal set on the screen has `origin: self`, and its status is the default of `goal add` (idea). Setting it in progress is done with the status choice in the detail panel. A problem added on the screen also has `origin: self`
- Add `--grounds <insight>` to `goal add`. Like `approach add` and `action add`, it links the new goal to insights within the same write. The screen uses this to set a new goal in one write, and runs `tag --reason` after it only when a reason was written
- Add `--goal <goal> --reason …` to `problem add`. Goal links are written in `goals` of the problem, so creating a problem and bundling it are made one write
- Add a remove button to the list of bundled problems in the detail panel of a goal
- Operations on the screen go through the current `/api/op` (passing the CLI argv). No API is made for the screen
- An export does not remove a goal that has no problems or actions yet. It removes only a goal whose problems and actions under it have all been removed (the same treatment as insights). Until now goals with nothing under them were removed, so goals just set and AI proposals did not appear on the page

## Options considered

- **Write the reason in the detail panel** : not taken. The eye leaves the place where the line was connected, and one loses track of what was linked to what
- **Make a new goal with two runs, `goal add` and `tag`** : not taken. If it fails in between, a goal not linked to the strategy is left behind
- **Link only by dragging** : not taken. With inputs where moving while pressing is hard, one could not link. Allow linking with two presses too
- **Show the drop zone and the draft card at the top of the goal column** : not taken. Once set, the goal moves to its position in the order and the eye cannot follow it, and when starting to draw, the target goal cards shift down
- **Only bundle existing problems and add problems with the CLI** : not taken. While setting a goal and gathering obstacles, one often notices an obstacle not written yet. Leaving the page for the CLI breaks the flow. That an added problem tends to be thin (only a name and the current state) is made up for by selecting the problem after adding it, opening the detail panel and continuing there
- **Also show a handle that links the strategy directly to a problem** : not taken. The page is read in the flow strategy → goal → problem, and direct links are enough in the detail panel of the insight

## Consequences

- Setting a goal from the strategy, linking the strategy to a goal, and adding, bundling and removing problems of a goal can all be done on the goal page and in the detail panel
- The instructions for AI (`chiken agents goal`) also use `--grounds`, so there is no longer the step of creating a goal, reading its ID and then linking
- Exports for viewing only show neither handles nor drop zones
