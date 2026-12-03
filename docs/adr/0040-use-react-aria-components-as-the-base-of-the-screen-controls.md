---
status: accepted
date: 2026-12-03
components:
  - controls
  - parts
  - edit
  - shell
  - plan
  - now
  - home
  - blocks
---

# Use React Aria Components as the base of the screen controls

## Context and problem

- The controls of the screen were built from standard elements and by hand
    - Picking a value: the standard `select`. The opened choices look like the OS and do not match the screen. The badges of edit mode laid a transparent `select` over them
    - Searching and picking: all problem and action IDs were listed in a `select`. One cannot search among dozens
    - Popovers (filters) and dialogs (an enlarged photo): pressing outside, Esc, and trapping and returning focus were written by hand
- The next version makes the screen English (english). The words inside the controls (when a choice is empty, close) and formats also need to follow the language of the screen

## Decision

- Use React Aria Components (Adobe) as the base of the controls
- Only `src/components/controls.tsx` (the `controls` component) reads the library. Everywhere else uses the wrappers there. The lint (`pnpm arch`) stops when another component imports a package written in the `packages` of a component
- There are five wrappers
    - `Locale`: passes the language of the screen (`L.lang`) to `I18nProvider`. The source of truth for the words of the screen stays the current catalogs (`schema/i18n`), and only the words inside the controls and the formats are left to the library
    - `Choice`: picks a value. Given the content of the opening button, a badge can be the entry as it is
    - `SearchPick`: type to narrow down and pick
    - `PopoverButton`: a popover opened by a button
    - `Overlay`: a dialog that covers the screen
- The look is applied with the current Tailwind tokens. Opened choices and popovers are drawn outside the body content (directly under body), so colors are taken from the root variables
- Tooltips (the `title` attribute) are not replaced by this decision. `title` also serves as the name read aloud, so it is handled separately while moving the names

## Options considered

The same controls (pick, popover, dialog, menu, tooltip, search and pick) were bundled with esbuild and measured (2026-12-03, react excluded, gzip).

- Radix (`radix-ui` 1.8.1): the lightest at 42 KB, but has no search-and-pick control. It has no multilingual words or formats inside the controls. Maintenance continues but is slow
- Base UI (`@base-ui/react` 1.9.0): 93 KB. It has a search-and-pick control and the strongest momentum (monthly downloads in 2026 grew about 70 times from January to November). It publishes only the components, and the behavior hooks are in `internals/` and not a stable API. The English words inside the controls are replaced one by one
- React Aria Components (1.22.1): 73 KB (including built-in words for 34 languages). It publishes three layers, state (react-stately), behavior (react-aria hooks) and components, so one can go down to the hooks when a component does not fit. `I18nProvider` aligns language, writing direction, filtering and date and number formats. Adobe builds its own design system (Spectrum 2) on it and releases them together every month
- Build on browser features and use a library only for search and pick: dialogs with `<dialog>`, popovers with the Popover API and anchor positioning (the major browsers caught up in 2026-01), picking with a styleable `select` (`appearance: base-select`; supported by Chrome and Safari 27, not by Firefox, which falls back to a plain `select`). The fewest dependencies, but the base is split in two (the browser and a library). Not taken by the user's decision (Q25=A; Chrome and Safari are enough, Q27=A)
- Add no library and keep writing by hand: we would keep owning the search-and-pick control and focus handling ourselves

React Aria was ahead in modularity, customizability, i18n and localization, and Base UI was ahead only in momentum. The multilingual difference, though, is in the words inside the controls (mostly announcements read aloud) and formats, and the visible difference on the screen is small. Matching when searching (treating kana types and full-width and half-width forms as the same) is the same in both, through the browser's `Intl.Collator`.

Industry trends (2026): shadcn/ui made Base UI the default for new projects in July, and in the same month added React Aria as a third base. The direction is to own the component API and make the underlying behavior engine a choice. HeroUI v3 was rebuilt on React Aria. chiken also keeps the wrappers in one place, so switching means changing only that place.

## Consequences

- The exported HTML grows by tens of KB (now about 6 MB, mostly mermaid)
- Choices, popovers and dialogs match the look of the screen and keyboard operation, and the words inside the controls match on the English screen too
- Moving to another library means replacing `controls.tsx`
