---
status: accepted
date: 2026-12-06
components:
  - map
  - plan
  - now
  - panels
  - blocks
  - i18n
stories:
  - S08
---

# Leave out unset values on cards and say "not set" in panels

## Context and problem

- An action often has no milestone or SP yet. Cards on the action diagram always ended in a row with the milestone and the SP, so in a sample of 147 actions, 110 cards said "no milestone" and 92 said "no SP", in gray, on most of the diagram
- The screen said "not there" six ways: no SP, without SP, not sized, not filled in, a hyphen, and no milestone. The hyphen for cost and risk in the problem list could not be told from zero
- The scene name "map" was also the name of the whole export (what chiken makes from the data folder), while the scene opens on a list

## Decision

- Cards and rows (the action diagram, action rows and boards, the chains of prerequisites, the now scene) show a field only when it has a value. No word stands for a value not there
- Detail panels always show the label of a field; a value not there reads "not set" in gray (`L.unset`). In edit mode the field is the entry to set it, as before
- Sums keep what is not sized apart from the number: "12 SP, 3 unsized", never a bare "+3". Table cells of cost and risk are blank when not set, and zero is written as 0
- Group names and the options of filters say "none" ("no goal", "no milestone"): they name a group of items, not a value missing from one item
- The status of a question ("open") stays: it is a state, not a missing value
- The scene is named "Problems and actions" (ja: 課題とアクション). "Map" stays the name of what an export draws as a whole

## Options considered

- **A dash for every value not there, everywhere** : not taken. A dash reads as zero in numeric columns, screen readers may skip it, and on cards it keeps the noise of a row that says nothing
- **Hide the field in detail panels too** : not taken. In a panel, the place to set a value should be visible, and "not set" says the value can be set (as summary lists with an entry in the value cell do)
- **Keep a small mark for unsized actions on cards** : not taken for now. The sums and the plan scene already count unsized actions; a mark on each card brings back the noise

## Consequences

- A card reads only what is set; an action without a milestone or SP has a quiet card
- Finding actions not sized is done through the sums and the plan scene, not by scanning cards
- References: the SmartHR Design System leaves cells and definitions without a value blank, and shows a hyphen in a disabled color only where the user cannot enter one; the GitLab Pajamas table prefers words over a dash and asks to keep null apart from zero; the GOV.UK summary list puts the entry in the value cell of a missing row
