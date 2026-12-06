---
about: create a new data folder, decide its contexts and areas, then run check and build
---

# Create a data folder (chiken {{version}})

The general rules are in `chiken agents`. Read them first if you have not.

## Decide the location and title

- Ask the user where to put it. A folder under git or inside a synced notes folder is fine
- Ask for the title (shown on the top bar of the screen and the exports). If the user has none, keep `chiken`
- Ask which language the data folder is written in: Japanese (`ja`, the default) or English (`en`). It sets the default body headings, and the map and the report follow it. Add `--written-in en` for an English data folder
- Create the scaffold with `chiken init <folder> --title <title>` (with `--written-in en` for English). If `chiken.yaml` already exists, it adds only the scaffold files that are missing (such as `AGENTS.md`) and does not rewrite existing ones. Keep using the existing folder
- The scaffold includes `AGENTS.md`. Tell the user they can write rules for this data folder there (how to call the CLI, how to quote their notes, how to handle what they do not want to show)

## Decide contexts and areas

Write them in the frontmatter of `areas.md`. The scaffold has one context `main` and one area `general`.

- **Context** : the organization or project a problem belongs to (an employer, a team, a personal project, and so on). A data folder can have several. The ID is a short lowercase name
- **Area** : a category of problems (architecture, database, release, organization, and so on). Each area belongs to one context. Their order sets the order and colors on screen
- Ask the user to name a few problems they are facing now. Propose 3 to 6 areas as axes that sort them. The user decides
- Then rewrite `areas.md`. Remove the scaffold's `main` and `general` if they are not used. To add an area later: `chiken area add --id … --name … --sum … --context …`
- The body headings follow `writtenIn` in `chiken.yaml` (English headings with `writtenIn: en`). To use other words, set `sections` in `chiken.yaml` (the "Settings (chiken.yaml)" section of data-layout.md). `lang` in `chiken.yaml` shows the map and the report in another language without changing the headings, and an export can set its own `lang`

## Add the first problems (optional)

Add the problems the user named with `chiken problem add --name <name> --area <area> --now <current-state> --origin self`.

- The name is the user's words. When you phrase one yourself (`--origin ai`), state the trouble as it is now, not a method ("how to …") or a wish ("we want to …"), as in `chiken agents write` (Problems)
- Write the current state in `--now`, comma-separated. Use the user's own words as they are. Do not paraphrase them
- Use `--origin self` for what the user raised and `--origin ai` for what the AI filled in

## Check and export

1. Run `chiken --folder <folder> check`. Fix any errors
2. Export to `exports/all.html` with `chiken --folder <folder> build` and tell the user how to open it
3. Tell the user what comes next: `chiken agents ingest` to bring in insights, `chiken agents share` to make an export for others
