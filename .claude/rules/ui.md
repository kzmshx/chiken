---
paths:
  - "src/**/*.tsx"
  - "src/screen/shell/index.css"
---

# Screen Standards

Screen standards and the rules specific to this tool.

- **Text** : Body 14px, supplementary 12-13px. Nothing under 11px
- **Spacing** : Use only steps in multiples of 4 (Tailwind 1-12). At least 16px between cards, at least 24px between groups
- **Stacking layers** : Lines `z-[1]`, cards `z-[2]`, fixed rows and columns of tables `z-[5]`-`z-[12]`, the button bar above the detail panel `z-10`, the detail panel drawer `z-20`, enlarged photos `z-50`
- **Scrolling** : Custom wheel handling only over the map graph. On the map graph, two-finger scroll, the wheel and pinch zoom, and dragging or Shift with scroll pans. Double-clicking an area, a problem frame or a card zooms to it. Every other view leaves scrolling to the browser
- **Graph of earlier and later problems (map)** : Fix the size of cards, decide coordinates from layers and order, and draw the lines. When a problem is selected or hovered, highlight only the lines and cards connected to it. Fill the background of cards so lines do not show through faded cards
- **Rounded corners** : For nested rounded corners, make outer radius = inner radius + inner padding (e.g. an inner badge of 6px with 4px padding gives 10px outside). Do not put a square badge inside a round badge
- **Words for order** : For links between problems, write "earlier problem" and "later problem"; do not use "upstream" or "downstream". Icons follow the left-to-right flow of the map: `ArrowRightToLine` for what comes earlier, `ArrowRightFromLine` for what comes later
- **AI proposals** : In lists, show only `AiMark` (the sparkle icon) and leave the words to the tooltip. In the detail panel, show the words too. Cards of AI proposals have a dashed edge in `border-ai` (darker than `axis`, so dashed and solid tell apart in dark too)
- **Map graph** : On click or hover, highlight what comes earlier and later, including indirect ones. Clicking an empty spot or Esc clears the selection. Draw links inside a problem as ELK polylines with rounded corners. Lines that cross frames normally pass under cards too (so they do not hide titles); only for the path highlighted by click or hover, bring the lines that cross frames above the cards with an outline in the background color. Spread lines that meet the same side along that side
- **Control sizes** : Buttons, toggles and icon buttons are 28px high (`h-7` / `size-7`), icons 15-16px. Toggles that only affect the graph do not go in the header; put them in the control bar at the bottom left of the graph
- **Top bar** : Fit it on one line. On the left, the logo, home and the four scenes (plan, now, map, library. ADR-0031). Switching pages within a scene (the problem and action pages of the map, the source and insight pages of the library), the search box, filters and view toggles go in the toolbar below it (`PageToolbar`)
- **Detail panel** : Shown only when something is selected. Collapsible
- **Control parts** : Build value pickers, search-and-pick, popovers, dialogs and tips with the wrappers in `src/screen/controls/controls.tsx` (`Choice`, `SearchPick`, `PopoverButton`, `Overlay`, `Tip`); do not add a native `select` or hand-written overlays. Do not import React Aria Components directly (`pnpm arch` stops it. ADR-0040). Open option lists and the like are drawn directly under body, so color them with tokens (`bg-surface` and so on)
- **Tips** : Show short notes with `Tip`, never the `title` attribute (`pnpm lint` stops it. ADR-0042). Set `full` when the note is the whole text of a name cut short. A tip is not a name: icon-only buttons keep their `aria-label`
- **Japanese line breaks** : Break at phrases (`word-break: auto-phrase`). Shoot the screen to check that no word is cut in the middle

## Self-review Before Shipping (required)

- With `pnpm shots`, shoot in one run every scene and view, and the states with a goal, problem, approach, action and source selected, in light and dark at widths 1000, 1280 and 1600. Shoot both languages: `pnpm shots` and `pnpm shots --lang ja` (by default it opens a copy of the example data folder in edit mode. `--view` for the read-only screen, `--html <file>` for an exported HTML, `--folder` for a local data folder, and `--only <scene>:<ID>,...` `--widths` `--schemes` to narrow down). Look at the sheet for each color and width pair (`.cache/shots/sheet-*.png`) and open a single shot only where something looks off. The state with a milestone switched on the plan, the state filtered by source, the state with the detail panel collapsed, and enlarged photos: shoot them with `--only` or by hand when your change touches them
- When shooting, do not wait on time. Wait for the mark that the screen has read the data (`html[data-ready]`) and the mark of a write in progress (`html[data-busy]`). While fixing the screen and looking at it, use `pnpm chiken serve --edit --watch` so every save rebuilds and reloads the page, without restarting the server
- The run also opens popovers, menus and forms (the filters, the goal list, the milestone list and form, the item menu), each with and without the detail panel open: a popover that fits beside the view can break where the panel takes the room. When your change adds something that opens, add an opener to `OPENERS` in `tools/dev/shots.ts` and a target to the default run
- Shoot a copy of a real data folder too (`pnpm shots --folder <a copy>`), not only the example: long names, many items and real counts break what the short example names never do. Never point `--folder` at the data folder itself in edit mode
- Look at the whole screen, not only what you changed: a change to shared parts (popovers, selects, the detail panel, the toolbar) breaks other scenes. Look at how it reads and is used too, not only whether it is drawn
- What to look at: overlaps, overflow, crowding, alignment, wrapping, the empty state, scrolling, console errors
- After a large rework, have a subagent without context audit it from the same points of view

2026-12-05, the fallback popover of the filters overflowed its box onto the detail panel with a long goal name. The fix of 0.27.1 had been checked on the popover alone, on the short names of the example, without the panel; the shots never opened popovers.
