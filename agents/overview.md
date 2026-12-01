---
about: what chiken is, how to call the CLI, how to change data, what to protect, and the list of topics
---

# Guide for AI agents working with chiken (chiken {{version}})

chiken is a CLI. It keeps insights, problems and actions in a folder of Markdown files (the data folder) and exports a map of how they connect as one HTML file. This guide matches chiken {{version}}, the version that is running now.

- Structure of the data folder: [data-layout.md](https://github.com/kzmshx/chiken/blob/v{{version}}/docs/data-layout.md)
- Meaning of terms: [glossary.md](https://github.com/kzmshx/chiken/blob/v{{version}}/docs/glossary.md)

If this guide and data-layout.md disagree, follow data-layout.md.

## Topics

`chiken agents <topic>` prints the guide for that topic.

{{topics}}

## Calling the CLI

- If the data folder's `AGENTS.md` or the rules of the open project say how to call the CLI, follow them
- The data folder is found in this order: `--root <folder>`, the environment variable `CHIKEN_ROOT`, then the nearest `chiken.yaml` from the current folder upward. If none is found, ask the user
- `chiken help` lists the commands. `chiken <noun> <verb> --help` shows usage and examples
- Read results with `--json`. Every command returns `{version, ok, data, error: {code, message}, check}`. Decide by `ok` and `error.code` (`not_found`, `rolled_back` and so on), not by the text of `message`
- A command that changes data returns in `check.findings` only the warnings that the change added
- If the data folder's format is old, `chiken check` stops. Show the user `chiken migrate --dry-run` first, then run `chiken migrate`

## Changing data

- Use the CLI to assign IDs, create note skeletons, add insights and link things. Do not edit IDs or links in frontmatter by hand. If you edit by hand, run `chiken check`
- The CLI checks the data folder after each change and rolls the change back if it added errors. With `--dry-run`, it only shows the files and lines that would change
- For comma-separated fields (`also`, `basis`, `groups`), add `--add` to add a value and `--remove` to remove one (`chiken action set <action> basis <insight> --add`). Without them, the value is replaced
- For many changes, write one command per line as JSON in a file. Check it with `chiken apply <file> --dry-run`, then run `chiken apply <file>`. It runs as one transaction. If any step fails, everything is rolled back. The created IDs are listed in the result (`data.results` with `--json`). Use them in later commands. Do not guess numbers

## Rules to keep

- **Do not add new problems or actions on your own** : show them to the user as candidates and add only the ones they accept. If the user leaves a scope to you, list what you added in your report
- `--origin` is required for `chiken problem add` and `chiken action add`. Use `self` for what the user raised and `ai` for what the AI raised
- For problems and actions with `origin: self`, the name is the user's own words, and so are a problem's sections for the current state, concerns and own view (by default the headings 今の状態, 気にしていること and 自分の見立て; `sections` in `chiken.yaml` can rename them). Do not rewrite them, in whatever language the user wrote them
- An insight with `author: self` must come only from the user's own notes
- Do not remove the `private` group or delete forbidden words just to let an export for others pass. Do not send exports or zips anywhere unless the user asks

## Common commands

- Check: `chiken check`
- List problems: `chiken problem ls --json`. Show one: `chiken show <ID> --json`. Show the insights linked to it: `chiken show <ID> --insights`
- Export the map: `chiken build`. Open it in the browser: `chiken serve` (add `--edit` to edit from the screen)
- Change an action's status: `chiken action set <action> status doing` (`idea`, `doing`, `done`, `dropped`)
- Link problems to problems, actions to actions, or sources to sources: `chiken link --from <earlier> --to <later> --kind … --reason …`
- Link an insight to problems: `chiken tag <source>#<n> <problem…>`
