---
status: accepted
date: 2026-12-04
components:
  - shell
  - state
stories:
  - S04
  - S09
---

# Keep the map filters open as a column on request

## Context and problem

- The filters of the map scene open as a popover from the toolbar and close when pressing outside. They hold up to six groups (the origin and status of {Problem}, the {Milestone}, and on the action page the status, kind and details of {Action}), about twenty toggles
- Comparing the map under different filters (taking out one status of {Problem} at a time and looking at what comes before and after, for example) meant opening the popover again for each change, and what filters were on showed only as a number on the button
- On a wide screen there is room to keep them open, but not always the wish to
- The filters of the library scene are two or three selects and a toggle, laid out in the toolbar

## Decision

- The filters of the map scene can be kept open as a column at the left of the scene, below the toolbar. The column holds the same fields as the popover, in the same order
- The popover has a button to keep them open at the side. The column has a button to go back to the popover and one to close it. While they are kept as a column, the filter button of the toolbar opens and closes the column, and still shows the number of filters on
- Which of the two is used, and whether the column is open, are remembered in the browser, as what lists are grouped by is. They go neither into exports nor into the URL
- The column shows only on the map scene; the user chooses whether to open it. It takes 320 px only while the view keeps 560 px beside it and the detail panel. Without that room (a narrow window with the detail panel open), the filter button opens the same fields as a popover for now, saying there is no room for the column, and the column comes back when there is room again. The choice of the user is not changed
- The library scene keeps its filters in the toolbar. How filters show follows how many there are: the library's fit in the toolbar, the map's do not

## Options considered

- **A second row below the toolbar** : not taken. About twenty toggles take two or three rows at 1280 px, the diagram loses height, and moving between the problem and action pages changes the number of groups, so the diagram moves up and down
- **Always open on wide screens** : not taken. Keeping them open is useful only at times, and a screen that changes with its width looks different from one visit to the next
- **The same column for the library** : not taken. Its filters already fit in the toolbar without reopening anything, and a column would take width there for nothing

## Consequences

- Filters can be changed while looking at the map, and what is on stays in view
- With the column open, the view is narrower by 320 px. On a narrow window the column gives way to the detail panel, since a map squeezed between the two cannot be read
