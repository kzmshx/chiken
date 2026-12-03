---
status: accepted
date: 2026-12-02
components:
  - domain
  - store
  - cli
  - edit
  - panels
  - shell
  - state
stories:
  - S09
---

# Make the status of a problem an action to close and an action to reopen, and edit the detail panel in place

## Context and problem

- The detail panel in edit mode had a dotted "Edit" box below the title, with choices for area, origin, status, kind and so on, and a "Name" button. The place to edit was apart from the view being looked at, and the same value appeared twice, in the view and in the choice. The name was rewritten in the browser's input window (`window.prompt`), a different entry from the one for the reasons of insight links ([ADR-0038](0038-review-problems-through-insight-links-with-reasons-and-mark-ai-reasons.md))
- A problem is always a problem being faced at the time it is created, so its status is not something to "choose". What is needed is an action to close it and an action to reopen a closed one
- The status of a problem had two values, `open` and `resolved`, and `resolved` covered "solved", "gone because the situation changed", "absorbed into another problem" and "not a problem after all on review". A problem decided not to be followed in review (S09) could not be told apart from a solved one, and both stayed in the list

## Decision

- Add `archived` to the status of a problem
    - `resolved` (Resolved): the problem is no longer felt. It was solved, or the situation changed
    - `archived` (Archived): whether or not the problem is still felt, it is no longer followed as a problem. Absorbed into another problem, not a problem after all on review, or decided not to follow
    - Both are shown faded as closed problems and are covered by `active_under_closed` of the check. Archived problems are not shown by default in the list, board and map of problems, and can be shown with the status filter
    - Included in format 7 (the version raised in ADR-0038, not released yet), and the migration only rewrites the version
- Remove the "Edit" box from the detail panel and edit in place on the view. The look stays the same as in a view-only export, and edit mode only darkens the background where the pointer is
    - Name (title): pressing it turns it into a field at the same position and in the same type, where Enter writes, Esc cancels, and moving out of the field writes. It uses the same part as rewriting a reason
    - Badges above the title (area, origin and status of a problem, kind and status of goals and actions): pressing one opens the choices in place. The status when nothing is written (open, idea) is also shown as a badge in edit mode to be the entry
    - Values in the table of the action detail (main problem, size, milestone): pressing a value opens the choices. The main problem is a link, so a small open mark is put next to it
    - The status of a problem is listed as actions, not as choices: "Mark as resolved", "Archive" and "Reopen" (`problemOps` in the catalog). The reopen action is shown for both resolved and archived problems
    - "Open the file" is placed at the right end of the line above the title
- Writes run with the current CLI arguments (`problem set`, `rename --force` and so on). The CLI does not change except for one more status value
- Body sections ("Now", "Concerns", "My view", the body of an action) are written as now, through "Open the file"

## Options considered

- **Do not separate resolved and archived, keep `resolved` and write the reason in the body** : not taken. Whether to remove it from the list cannot be decided by the status, and problems decided not to be followed keep being listed
- **Show archived problems by default too (faded like resolved ones)** : not taken. Not keeping problems decided not to be followed in the list is the point of archiving
- **Show the reopen action only for archived problems** : not taken. A problem one thought resolved can come back
- **List the status actions as buttons below the title** : not taken. It rebuilds a box for editing, and the view and the place to edit are apart again
- **Always put an open mark (▾) beside badges** : not taken. The width of the row would differ between the view and edit mode. The background on hover and the pointer that shows it can be pressed are enough. The mark goes only where there is no value to press as an entry (next to a link)
- **Keep rewriting the name in the current input window** : not taken. The entry differs from the one for reasons, and the map is hidden while writing

## Consequences

- The detail panel has the same layout in view-only and in edit mode, and what one wants to fix can be pressed to fix it
- Problems decided not to be followed in review disappear from the list when archived, and can be reopened at any time
- Everything that was chosen in the edit box can be done on the view
