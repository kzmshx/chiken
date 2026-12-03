---
about: make an export to give to others - export scope, hiding what should not be shown, rewrite rules, and the zip to share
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

## Rewrite rules

Put named rules under `rules` in `chiken.yaml` and refer to them from the export's `rules`.

- `replace` : rewrites (internal names to general terms, for example)
- `drop` : words that remove any sentence containing them
- `forbid` : words that remove any sentence containing them, and stop the export if any still remain

## Export and check

1. Run `chiken check`. Fix errors before going on
2. Export with `chiken build <export-name>`
3. If an export with rules stops because a forbidden word remains, ask the user whether to add `groups: [private]` to that insight or to add a rewrite to the rule's `replace`. Do not delete the forbidden word to get the export through
4. Open the exported HTML with `chiken serve --view --export <export-name>` and have the user look at it

## Zip to share

Write `release: {name: …, title: …, version: …}` in the export. After `chiken build`, run `chiken release <export-name>`. It writes `<name>-site.zip` next to the exported HTML (map, report and photos). The user sends the zip. The AI does not.
