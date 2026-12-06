---
about: bring in a conference, article, video, document or research as sources, write insights and link them to what they support
---

# Ingest (chiken {{version}})

The general rules are in `chiken agents`. Read them first if you have not.

## Step 0: Check the basics

1. Get today's date with `date`
2. Read the "Source notes" section of data-layout.md (the link is at the top of `chiken agents`)
3. Keep the list of problems at hand: `chiken problem ls --json`
4. If there is no data folder yet, create one with the steps in `chiken agents init`

## Step 1: Decide the shape of the source

A source is one readable unit (one talk, one article, one memo). It is described on three axes: medium, collection, and how the user took it in.

| What you ingest | Collection | Medium | Location |
| :- | :- | :- | :- |
| Conference, meetup, study group | `sources/events/<YYYY-MM> <name>/` (`kind: event`, `type: conference` and so on in `_index.md`) | `talk` for talks, `note` for research done for them | Talks directly under the collection, memos in `notes/` |
| Interview, meeting | None (a recurring one may become a collection) | `interview`, `meeting` | `sources/items/<year>/` |
| Series, channel, show | `sources/series/<name>/` | `article`, `video`, `podcast` | Directly under the collection |
| One-off article, video, document | None | `article`, `video`, `doc` | `sources/items/<year>/` |
| Research that belongs to no collection | None | `note` (`--type research`) | `sources/items/<year>/` |

- Create a collection with `chiken collection add --id <short-name> --name … --kind event|series|book [--type conference|meetup|study|webinar] [--dates YYYY-MM-DD,…] [--url …]`
- Create a note skeleton with `chiken source add <medium> --id <short-name> --title … --taken live|watched|read|skimmed [--collection <collection>] [--at <datetime>] [--taken-at <date>] [--url …] [--org …] [--who …] [--file <file-name>]`
- For an article, a video or a document with a url, take its picture with `chiken source cover <ID>` (the og:image of the page; pass `--image <file or URL>` when the page has none). Skip it for sources behind a login and for pictures the export must not show
  - `--taken` is required for every medium except `note`
  - `--at` is the date and time of the source itself (the start of a talk, the publication of an article). If you write a time, include the offset (`2026-11-26T10:40+09:00`). If the time is unknown, write only the date. Never write a made-up time. Inside an event, a talk whose `--at` has a time becomes a session
  - If the user watched a recording or read an article later, write the day they did so in `--taken-at`
  - For a value that is not among the media or collection kinds (a workshop, for example), add it to `vocab` in `chiken.yaml` first (the "Settings (chiken.yaml)" section of data-layout.md)
- When the material itself came as pictures (screenshots of slides, photos of a printed document), keep them in order with `chiken source image <ID> <file>…`. Reading the pictures is still how the key points and insights are written; the images are kept so the original can be looked at again
- If the source states a strategy above the user's work (an organization's policy, a roadmap, a target state), mark it with `chiken source set <ID> role strategy`. Insights from it linked to a problem are counted as strategy insights when the user decides which problem to solve first (`chiken problem ls`, ADR-0035). Ask the user when you are not sure
- Confirm with the user how they took it in: heard it live (`live`), watched a recording (`watched`), read it in full (`read`), or saw only the slides or a summary (`skimmed`). Exports for others can drop `skimmed` insights with `firsthand`, so do not mix these up
- For an event, take the list of talks (day, time, title, speakers, company) from the official timetable and create the skeletons from it

## Step 2: Read the materials

Read as much of the public material as you can. If there is a lot, split it across subagents, about 10 items each.

- Slide sharing services often put the text of every slide in the page HTML (on Speaker Deck, fetch the page and extract the text to read all slides). If the slides are images only and the text cannot be extracted, say so
- For material behind a login, keep the link in `slides`, but do not use its content as evidence
- For a video, get a transcript if you can. If you cannot, state that you wrote from the description and the materials only
- Do not treat slides from another talk by the same speaker as the slides of this talk (check the title, date and event name)
- In the note body, write what you read and when you fetched it

## Step 3: Write the note

For frontmatter fields, follow the "Source notes" section of data-layout.md.

- Write `sum`, `points`, `take` and the body as in `chiken agents write` (Source notes). `sum` and `take` with `chiken source set <ID> sum …`, the points with `chiken source points <ID> --file <path>` (one point a line; `-` reads standard input), and the body with `chiken source body <ID> --file <path>` (it rewrites the whole body, so read it first and keep what should stay). Do not edit the note by hand
- A wiki link to another source note in the body becomes a link that opens that source in the map
- Write the user's impressions as impression insights in step 4 (`--kind impression --author self`), not as a frontmatter field

## Step 4: Extract insights and link them to what they support

1. Before adding, look at the insights of the problem you will link with `chiken show <problem> --insights`, and check that no other note already has the same fact. Extract the facts and impressions that help with a problem, write each as in `chiken agents write` (Insights), and add them with `chiken insight add <source-id> --text … --kind fact|impression --author self|external|ai [--who …] [--to P01,P02] [--verify …] [--scope …] [--cite …]`. From elsewhere, refer to an insight as `<source-id>#<n>`
   - `--scope` is the situation the insight held in (scale, team shape, tools), so a reader can judge whether it applies to them. `--cite` is where it is in the source (slide number, video time, section). Write them when the material shows them
   - Use `author: self` only for what comes from the user's own notes
   - Use `author: ai` for what the AI wrote by applying the material to the user's situation
   - With `--to`, the result lists up to 3 insights of other notes that support the same targets and may say the same (`may overlap`, `overlaps` in JSON): they share a rare name, or the sentences are nearly the same. Read each one. If it is the same fact, keep one: remove the new insight with `chiken insight rm <source-id>#<n>` and link the existing one to the new targets with `chiken tag`; if the new source adds something (another company, a number, a condition), keep the new insight and write only that difference in it. Nothing is stopped; it is your call, and when unsure, show the pair to the user
2. Decide what the insight supports. An insight can be linked to a goal (a reason to aim for it), one end condition of a goal or approach (`G04#3`, grounds for that condition), a problem (a clue), an approach or an action (its grounds), or a question (grounds for settling it). Compare it with each problem's current state (`now`) and each goal's target state. Link when adding it, with a reason per target: `chiken insight add <source> … --to "P01=<reason>,G04=<reason>" --by ai` (a reason may hold commas; a comma starts a new target only before another ID). The reasons you write are yours, not the user's: add `--by ai` (an insight with `--author ai` has its reasons marked without it). To link an insight already there, use `chiken tag <source-id>#<n> <target…> --reason … --by ai`; the reason says why this insight supports the target (`chiken agents write`, Reasons). If unsure, do not link. Show it to the user as a candidate
3. **Do not add new problems or actions on your own**. Show them as candidates (`origin: ai`) and add only the ones the user accepts, with `chiken problem add` / `chiken action add`. `--origin` is required. Use `self` for what the user raised and `ai` for what the AI adds within a scope the user left to it, and list those in the report. Link their order with `chiken link --from <earlier> --to <later> --kind … --reason …`
4. You may link an insight to an existing approach or action as its grounds with `chiken tag <source-id>#<n> <approach|action> --reason … --by ai`
5. Mark insights and sources that should not be shared with `chiken insight set <ID>#<n> groups private` (for a source, `chiken source set <ID> groups private`)
6. Link related sources (a talk introduced an article, an article cites a paper) with `chiken link --from <citing> --to <cited> --kind refer`. For sources on the same topic, use `--kind same`
7. For many changes (a whole event, for example), write them in one file and run it with `chiken apply` (`chiken agents`, "Changing data": check with `--dry-run` first, and name the IDs entries make with `"as"` instead of guessing numbers)

## Step 5: Check and export

1. Run `chiken check`. Fix errors before going on. Put warnings (insights linked to no problem, headings chiken does not read, and so on) in the report
2. Export with `chiken build`. If an export with checks stops, or if a zip to share is needed, follow `chiken agents share`

## Step 6: Report

- The sources you ingested (collection, number of notes) and the materials you read (how many in full, how many not)
- The number of insights added and the problems linked (count per problem)
- New problems and actions shown as candidates (which were added and which were not)
- What you could not confirm
- Warnings from the check
