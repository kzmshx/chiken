---
status: accepted
date: 2026-12-02
components:
  - shell
  - state
  - plan
  - now
  - home
  - map
  - library
  - panels
---

# Make the screen four scenes, plan, now, map and library, and make the home a summary

Supersedes ADR-0007. Writes "the screen switches by scene" of ADR-0029 as the way the screen is built.

## Context and problem

Format 4 can hold goals, approaches, sizes (SP), milestones and capacities, but the screen still had two sides, the source side and the problem side (ADR-0007), and could draw only the two levels of problems and actions.

- There was no place to draw goals and approaches, and they did not appear in the detail panel either
- The quarterly plan (capacity, allocations to goals, SP planned) could only be seen with `chiken milestone ls`
- There was no place to list what can start now, what is in progress, and what is done without a record

The two sides were divided by the purpose of looking (presenting insights, explaining problems). As levels grow, what one wants to see divides by "what is decided when" rather than by purpose. There are four: deciding how to spend the quarter, deciding what to do today, seeing the shape of the whole, and reading what was taken in.

## Decision

- **The top bar has the home and four scenes** : plan, now, map and library in one row. The order is fixed and is not reordered by `start` of an export
    - **Plan** : pick a milestone (the current one by default) and see capacity, allocations and what is left, the budget, planned SP and done SP of each goal, the actions planned, and the candidates not planned yet
    - **Now** : what can start now (ideas with SP, in the current milestone, whose needed-first actions and approaches are done), what is in progress, and what is done but has no result record
    - **Map** : the problem and action pages. Each has the list, board and map views (ADR-0008)
    - **Library** : the source and insight pages
- **Scenes with no content are not shown** : without milestones, plan is not shown; without actions, now is not shown. An export reporting an event has only the home, map and library
- **The home is a summary** : in exports that start from problems, summaries of the four scenes are laid out on one page, and pressing one moves to that scene. In exports that start from sources (`start: sources`), the collection cover is shown as now
- **Goals and approaches in the detail panel** : in every scene, pressing a goal, problem, approach or action opens it in the detail panel, where its main parent and children can be followed
- **Plan is shown in exports handed to others too** : it is shown to share the plan. The books are computed from the data after `scope.ts` has removed what is left out. The budget of a removed goal is not counted in the allocations, but the number of hidden allocations is not shown (showing it would reveal that a goal was removed)
- **URL** : `plan` and `now` are added to the view names. Current URLs such as `#plist:P01` still open. The milestone page writes the picked milestone after `@` (`#plan@2027Q1`, `#plan@2027Q1:A021`), so reloading, sharing the URL and going back keep it; without `@` it opens the current milestone (`src/screen/state/url.ts`)

## Options considered

- **Keep the two sides and add goal and approach pages to the problem side** : not taken. That makes six pages, and there is no place for things seen across levels, such as plan and now
- **Make plan the entry and remove the home** : not taken. An export reporting an event has no plan and would lose its entry. Even a map that starts from problems needs a summary across scenes
- **Remove the list and board and make the map scene only the map view** : not taken for now. The role of the board (overseeing problems by area and actions by problem) overlaps with the plan scene and with the middle zoom of the map to be rebuilt. Decide after seeing the rebuilt map. The list stays, because nothing else does its role of comparing everything one row at a time to narrow down

## Consequences

- The quarterly plan and today's starts can be seen on the screen without opening the CLI
- The map scene is rebuilt into nested frames whose content changes with the zoom (a separate change). After that, whether to keep the board is decided again
