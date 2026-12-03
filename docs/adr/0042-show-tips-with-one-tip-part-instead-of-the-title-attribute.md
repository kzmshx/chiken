---
status: accepted
date: 2026-12-03
components:
  - controls
  - parts
  - devtools
---

# Show tips with one Tip part instead of the title attribute

## Context and problem

- The screen showed its short notes (what a count means, the full text of a name cut short, what an icon button does) with the `title` attribute, in about 60 places. ADR-0040 left them out of the move to React Aria, because `title` also served as the name read aloud
- A `title` shows after about a second, looks like the OS instead of the screen, and never shows on touch or when moving with the keyboard
- About half of the notes sit on parts that cannot be pressed (counts, badges, marks). The tooltip of React Aria is made for parts that take focus, and making each count take focus would add several tab stops to every card

## Decision

- One part, `Tip` in `src/components/controls.tsx`, shows every note. It draws with the `Tooltip` of React Aria, in the colors of the screen, after 400 ms
- On a control (`button`, `a`, `summary`, `input`, `select`) it shows on hover and on keyboard focus, and screen readers read it as the description of the control. `Choice` and `PopoverButton` take the note as a prop (`tip`, `title`) and do the same on their own button
- On anything else it shows on mouse hover only, so no tab stops are added. Screen readers read the note from hidden text, unless the note is the full text of what is shown (`full`)
- A note is not a name. A control that shows only an icon keeps its own `aria-label`
- `pnpm lint` stops the `title` attribute on elements under `src/` (`tools/tips.ts`). A prop named `title` on a component is not stopped

## Options considered

- **Move only the controls, and keep `title` on the rest.** Less change, but two ways of showing notes would stay, and the slow, OS-styled note would stay on the counts, which are most of what is hovered
- **Make the counts and badges take focus.** Every note would also show from the keyboard, but each card would gain three to five tab stops, and the marks are not things to act on
- **Write a tooltip by hand.** Positioning, flipping at the edge and the portal are what React Aria already does; ADR-0040 chose not to write overlays by hand

## Consequences

- Notes show quickly and look the same everywhere, in light and dark. Controls show them from the keyboard too
- Notes on counts and marks still do not show on touch. Their meaning is read aloud from the hidden text
- A new note is written as `<Tip text={…}>` around the element; writing `title=` fails `pnpm lint`
