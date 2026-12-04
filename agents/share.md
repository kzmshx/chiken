---
about: make an export to give to others - export scope, hiding what should not be shown, the texts shown to them, the checks, and the zip to share
---

# Make an export to share (chiken {{version}})

The general rules are in `chiken agents`. Read them first if you have not. For export fields, follow the "Settings (chiken.yaml)" section of data-layout.md.

## Add an export

Add one entry to `exports` in `chiken.yaml`. Besides `name`, `title` and `out`, set the scope with these fields.

- `sources` : narrow by collection or source IDs (omit for all)
- `contexts` : narrow by context
- `problems` : `all`, or `linked` (only problems linked to insights in scope)
- `firsthand: true` : keep only insights from sources the user heard, watched or read in person (drop sources taken in as `skimmed`)

## Hide what should not be shown

- Add `groups: [private]` to the insights, sources, problems and actions that should not be shared
    - Insight: `chiken insight set <source>#<n> groups private` (this replaces the insight's `groups`, so list its current values too)
    - Source, problem, action: `chiken <source|problem|action> set <ID> groups private --add`
- Write `exclude: [private]` in the export to drop them. To keep only certain groups, use `include`
- A source's body can still contain the content of dropped insights or the user's notes. If the body should not be shared, write `body: false`. If an export narrows by groups and does not set `body`, the check warns about it
- The user decides what is `private`. The AI shows candidates

## Checks

Put named checks under `checks` in `chiken.yaml` and refer to them from the export's `checks`. They are the last stop against letting personal words out.

- `replace` : words to replace, as `[from, to]` (internal names to general terms, "me" to "an attendee")
- `drop` : words whose sentence is left out (a word that marks a personal note)
- `forbid` : words whose sentence is left out, and that stop the export if one still remains (a private path, a personal name)

## Texts shown to them

The name of the checks is also the name of whom the export is for. A text written for them is kept next to the usual one, under that name. Without it, the usual text is shown.

- The description on the home: `lead` of the export
- The description of an area: `sumFor: {<name>: …}` of the area in `areas.md`
- Where to start: `for: {<name>: [...]}` in the frontmatter of `priority.md`

## Export and check

1. Run `chiken check`. Fix errors before going on
2. Export with `chiken build <export-name>`
3. If an export with checks stops because a forbidden word remains, ask the user whether to add `groups: [private]` to that insight or to add a rewrite to the checks' `replace`. Do not delete the forbidden word to get the export through
4. Open the exported HTML with `chiken serve --view --export <export-name>` and have the user look at it

## Zip to share

Write `release: {name: …, title: …, version: …}` in the export. After `chiken build`, run `chiken release <export-name>`. It writes `<name>-site.zip` next to the exported HTML (map, report and photos). The user sends the zip. The AI does not.
