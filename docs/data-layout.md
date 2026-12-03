# Data folder layout

The rules of the data folder that chiken reads and writes. For the meaning of words see [glossary.md](glossary.md), for the source of the types see [src/domain/model.ts](../src/domain/model.ts) and [src/store/markdown-folder/layout.ts](../src/store/markdown-folder/layout.ts) (JSON Schema in [schema/json/](../schema/json)), and for the reasons see [ADR-0002](adr/0002-keep-the-data-in-a-markdown-folder-with-a-fixed-structure.md), [ADR-0005](adr/0005-hold-a-source-by-medium-collection-and-taken.md) and [ADR-0016](adr/0016-use-one-date-and-time-and-let-users-add-to-the-value-lists.md). This page sets where files go and how to write them.

A data folder is a Markdown folder with a fixed structure. It can live anywhere and be edited with any editor. chiken reads the data folder, builds the knowledge base, and writes HTML and zip files. An example is in [examples/acme](../examples/acme) (the smallest example, used by the tests, is in [test/fixtures/root](../test/fixtures/root)).

## Directories

```txt
<data folder>/
├── chiken.yaml                settings
├── areas.md                   contexts (context) and areas (area)
├── priority.md                AI suggestion of where to start (optional)
├── goals/                     goals (one file each. Optional)
│   └── G01 No manual DDL at release.md
├── problems/                  problems (one file each)
│   └── P01 Screens and API are not separated.md
├── approaches/                approaches (one file each. Optional)
│   └── AP01 Run DDL with short waits and retries.md
├── actions/                   actions (one file each)
│   └── A001 Split one screen out into an API.md
├── sources/                   sources (talks, articles, videos and notes that insights were picked up from)
│   ├── events/                collection: events (conferences, meetups, study groups)
│   │   └── 2026-01 Example Conf/
│   │       ├── _index.md      information of the collection (including the summary)
│   │       ├── Talk One.md    a talk (any file name)
│   │       ├── notes/         notes about this event (research, plans, records)
│   │       └── assets/        venue photos (optional). chiken writes thumbnails and shooting times (shots.json) to thumbs/ and reuses them
│   ├── series/<name>/         collection: a series, channel or show
│   ├── books/<name>/          collection: one book (a note per chapter)
│   └── items/<year>/          sources without a collection (articles, videos, docs, notes)
├── exports/                   exported HTML (out of exports in chiken.yaml)
└── .chiken/
    ├── history/               backups of files before they are rewritten (written by the CLI and edit mode)
    └── release/<name>/        the contents of the zip to hand out (build assembles them for exports with release, and release zips them)
```

- The names of the structure (folders and fixed files) are in English. The file names of the contents (problem names, source titles) can be in any language
- The file names of goals, problems, approaches and actions are "ID name.md". Links are written by ID, so renaming does not break them
- Source file names have no rule. They are ordered by the date and time in the frontmatter (`at`)

## IDs

| Target | Form | Assigned by |
| :- | :- | :- |
| Context, area | A short lowercase English name (`acme`, `arch`) | A person |
| Goal | `G` and a serial number of 2 or more digits | `chiken goal add` |
| Problem | `P` and a serial number of 2 or more digits | `chiken problem add` |
| Approach | `AP` and a serial number of 2 or more digits | `chiken approach add` |
| Action | `A` and a serial number of 3 or more digits | `chiken action add` |
| Collection | A short name of lowercase English letters and digits (`conf`) | `id` of `_index.md` |
| Source | Inside a collection, `<collection>/<short name>` (`conf/talk1`). Without a collection, the short name | A person picks the short name (`chiken source add --id`). With `--collection`, `<collection>/` is put in front |
| Insight | A number `n` that holds only inside the source note. From outside, `<source ID>#<n>` (`conf/talk1#1`) | `chiken insight add` |

- Removed IDs are not reused
- Insight numbers are kept inside the note so that adding insights to different notes at the same time (several people or AI, with syncing in between) does not make numbers collide

## File contents

The frontmatter holds only fields that machines read. Text that people read goes in the body. chiken reads the fixed headings of the body (the default words of the headings follow `lang` of the data folder and can be changed with `sections` in `chiken.yaml`. `##` headings that are not read are reported by the check). Fields not on this page are warned about by the check. However, fields that other note tools often use (`tags`, `aliases`, `summary`, `date`, `created`, `cssclasses`, `publish`) are left as they are without being read, and are not warned about. Spellings close to the fields that decide what is shown (`groups`, `include`, `exclude`, `rules`), and unknown fields inside `exports` and `rules` of `chiken.yaml`, are errors (because something meant to be hidden would be shown).

### areas.md

```yaml
---
contexts:                 # contexts (context): the organizations or projects that problems belong to. A data folder can have several
  - id: acme
    name: Acme
areas:                    # areas: categories of problems. The order is the order and the color order on the screen
  - id: arch
    name: Architecture
    context: acme
    sum: How screens and the API are split.
---
```

### priority.md (optional)

Shows `text` in the home summary as "Where to start (AI suggestion)". Do not write what can be read from the order of problems (such as the number of later problems). The screen, `chiken problem ls` and the report work that out from the links ([ADR-0035](adr/0035-work-out-priority-inputs-from-links-and-mark-strategy-sources.md)). Write here what links cannot express, such as urgency or the view of AI.

```yaml
---
text:                     # sentences to show on the screen
  - P02 is causing incidents, so look at it first regardless of order.
---
```

### Levels

Goals and approaches are put above problems and actions only when needed ([ADR-0029](adr/0029-use-the-levels-goal-to-step-and-make-a-pbi-the-unit-to-start.md)). Each level has exactly one main parent, and following the main parents gives a tree. SP and hours spent add up from the bottom along this tree. Other parents are linked as "also", and their SP does not add up.

| Level | Main parent | "Also" |
| :- | :- | :- |
| Action | One of `problem`, `approach` or `goal` (keep goals only) | `also` (problems) |
| Approach | `problem` | `also` (problems) |
| Problem | The first of `goals` (may be none) | From the second of `goals` |
| Goal | None | None |

### Goals (goals/)

```markdown
---
id: G01
kind: improve             # improve (close the gap with now) / keep (keep a good state as it is)
origin: self
status: doing             # idea (proposal) / doing (in progress) / done (reached) / dropped (dropped). Without it, idea
budget: {2027Q1: 12}      # budget per milestone (SP. Optional). How much is planned for this goal, taken from the capacity of the milestone. Without it, nothing is allocated
groups: [private]
updated: 2027-01-05
---

# No manual DDL at release

## Target state               <!-- state -->
## Still unknown (optional)   <!-- unknown -->
```

- Draw a goal when deciding what to start, bundling some problems. Do not draw one per problem. Write links to outside documents (such as objective documents) in the body
- A person decides the status, regardless of points used or milestones. Even when the budget is used up, a goal not reached stays in progress and continues into the next quarter. The points spent on a goal are seen as the sum of the SP and hours of the actions under it
- Actions without a problem in between can be put only directly under a keep goal, and only when the trigger is decided from outside (a deadline, a request, a fixed allocation) and no reason is needed to choose what to do

### Problems (problems/)

```markdown
---
id: P02
area: db
origin: ai                # self (felt by the user) / ai (proposed by AI)
status: open              # open (being faced) / resolved (resolved) / archived (archived). Without it, open
goals:                    # goals that bundle this problem, and why this problem stands in the way of the goal (optional). The first is the main goal
  - {id: G01, reason: Someone has to watch on release day because every change causes locks}
before:                   # problems before this one (links of order are written on the later problem)
  - {id: P01, kind: ease, reason: Splitting the API makes it easier to decide who owns each table}   # pre (a prerequisite) / ease (makes it easier) / same (similar structure)
groups: [private]         # groups (optional. Lowercase English letters, digits and hyphens). Narrowed by include and exclude of exports
found: conf/talk1         # the source where it was noticed (optional)
updated: 2026-01-10
---

# Changes to large tables cause locks

## Now
- …
## Concerns (optional)
## My view (optional)
## Why it is a problem (optional)
```

- A problem is a felt problem being faced from the moment it is made, so the status is written only when closing it ([ADR-0039](adr/0039-close-and-reopen-problems-by-actions-and-edit-the-panel-in-place.md))
    - `resolved` (resolved): the problem is no longer felt. Solved by actions, or the situation changed
    - `archived` (archived): no longer followed as a problem, whether or not it is still felt. Absorbed into another problem, found not to be a problem on review, or decided not to follow. Hidden by default in the problem list, board and map, and shown by the status filter
- Open problems not bundled into any goal are concerns not being started now
- "Why it is a problem" is written as the grounds of a problem not bundled into a goal. Once bundled into a goal, write that reason in `reason` of `goals`

The body headings above are the defaults for `lang: en`. In a `lang: ja` data folder (and one without `lang`), the defaults are the Japanese words in `src/i18n/ja.ts` (key `sections.*`): for goals `state` and `unknown`, for problems `now`, `concern`, `own` and `why`, for approaches `why`, and for actions `verify`, `until`, `why` and `steps` ([ADR-0028](adr/0028-translate-the-screen-and-report-with-catalogs-and-default-to-japanese.md)).

### Approaches (approaches/)

```markdown
---
id: AP01
origin: ai
problem: P02              # the main problem
also: [P01]               # problems also moved forward (optional)
needs:                    # links to other approaches (optional. Same form as needs of actions). Alternative ways are alt
  - {id: AP02, kind: alt, reason: Another way for the same problem}
groups: [private]
updated: 2026-01-10
---

# Run DDL with short waits and retries

## Why it may work           <!-- why -->
```

- Holds, as a hypothesis, a way that should move a problem forward. Put one when two or more actions share the same hypothesis. It has either 0 actions under it (offered as an option but not split yet) or 2 or more
- Do not write a status. It is decided from the actions under it (all dropped → dropped, any in progress → in progress, some done and no proposals left → done, otherwise proposal)
- The approach holds why it may work and the grounding insights, and the actions under it hold what to verify and the size. Grounding insights are linked from `to` of the insight in the source note (ADR-0034)

### Actions (actions/)

```markdown
---
id: A002
kind: study               # study (look into) / try (try out) / change (change)
origin: ai
status: doing             # idea (proposal) / doing (in progress) / done (done) / dropped (dropped). Without it, idea
problem: P02              # the main parent. One of problem (problem), approach (approach) or goal (keep goal)
also: [P01]               # problems also moved forward (optional)
needs:                    # actions needed first (optional)
  - {id: A001, kind: pre, reason: Decide first how to build the test environment}   # pre (needed first) / alt (either one)
sp: 2                     # estimate (optional). 1, 2 or 3 (about 4, 8 or 16 hours)
hours: 6.5                # hours spent (optional)
milestone: 2027Q1         # the milestone it goes into (optional. An ID of milestones in chiken.yaml)
groups: [private]         # groups (optional)
updated: 2026-01-10
---

# Try online schema changes

## What to verify             <!-- verify -->
## Done when                  <!-- until -->
## Why it may work            <!-- why -->
```

- An action is a unit that can be started (a PBI). It can start today, fits in one PBI, has a first step that can be written down, and its result fits in one record. Split anything over 3 SP
- Write why it may work only for actions directly under a problem. Under an approach the approach holds the reason, and directly under a keep goal no reason to choose is needed

Writing a "## Steps" section in the body makes it an action with details, and the whole body is shown on the screen as the details (for the form see [action-template.md](action-template.md)).

The result of trying is not kept in the action body but in a record note (`medium: note`, `type: record`) with `action: <action ID>`, and what was learned becomes insights of that note (author self, kind fact). The screen shows them under "Results" in the action details, and the insights can also ground other problems and actions ([ADR-0015](adr/0015-give-actions-and-problems-a-status-and-turn-results-into-insights.md)). Done and dropped actions and closed problems (resolved, archived) are shown faded and can be left out by filters.

### Collections (_index.md)

A collection is a folder that groups sources. The core kinds are event, series and book (more can be added with `vocab` in `chiken.yaml`). Put `_index.md` directly in the folder.

```yaml
---
id: conf
kind: event               # event / series / book, or a value added with vocab
type: conference          # the type of event (conference / meetup / study / webinar. Other values are shown as they are)
name: Example Conf
dates: [2026-01-08, 2026-01-09]   # the days it was held. The day number of a session is counted from this list and the at of the session
sessionMinutes: 45        # the length of a talk (used to assign photos)
photos: assets            # the folder of photos (optional). Assigned to talks by shooting time
url: https://…            # the event page (optional)
summary:                  # summary (optional). Shown on the home and in the report of the zip
  title: What we learned at Example Conf
  lead: …
  themes:
    - name: …
      sum: …
      items:
        - {name: …, sum: …, sessions: [conf/talk1]}
---
```

### Source notes

```markdown
---
id: conf/talk1
medium: talk              # talk / article / video / podcast / book / paper / doc / note / interview / meeting, or a value added with vocab
taken: live               # live (heard live) / watched (watched a recording) / read (read in full) / skimmed (slides or summary only). Not written for note
type: research            # note only. research (research) / plan (a note of a plan) / record (a record)
action: A002              # records only (optional). The action whose result is recorded
role: strategy            # role (optional). strategy marks a strategy source (such as the policy of the organization). Its insights count as "strategy insights" for the problems they are linked to (ADR-0035)
refs:                     # links to other sources (optional. ADR-0018)
  - {id: article1, kind: refer, reason: Introduced in the talk}   # refer (refers to it. Written on the referring side) / same (same topic. Either side). reason is optional
title: Moving screens one at a time
org: Example
who: Taro Example
at: 2026-01-08T10:00+09:00   # the date and time of the source itself (the start of a talk, the publication of an article). With a time, write the offset too. If unknown, the date only (2026-01-08)
takenAt: 2026-01-20       # the day it was taken (optional). Without it, the same as at. For a recording watched later or an article read later
url: https://…            # the original article, video or document
groups: [private]         # groups (optional). Also apply to all insights of this source
slides: [{label: …, host: Speaker Deck, url: https://…}]   # links to slides and other materials (optional)
sum: …                    # overview (1 or 2 sentences). Written for notes too
take: …                   # takeaway. Across the insights, a conclusion of what it was for the user, in 1 or 2 sentences (ADR-0020)
points: [ … ]             # key points of the slides, article or video. Written for sources with a link. Shown with the overview as "Summary"
insights:
  - n: 1
    text: …
    kind: fact            # fact (fact) / impression (impression)
    author: external      # self (the user) / external (a talk, document or article) / ai (proposed by AI)
    who: …                # whose words (optional)
    to:                   # the goals, problems, approaches and actions it supports (optional. ADR-0034). An ID only, or {id, reason} with a reason
      - P01
      - {id: G01, reason: It shows the target state as it is}
      - {id: P02, reason: It helps measure how long the waits are, by: ai}   # by: ai is a reason written by AI (ADR-0038)
    verify: …             # what can be checked (optional)
    scope: …              # scope. The situation the insight held in (scale, shape of the organization, what was used) (optional)
    cite: …               # cite. Where in the source it is (a slide number, a time in a video, a section of an article) (optional)
    groups: [private]     # groups (optional)
---

# Talk One

(The body. The user's own notes and what was learned from the materials. Shown under "Note" in the source details)
```

- In an event collection, a source with an `at` that has a time (except notes) becomes a session on the screen. The day number is not stored but counted from `dates` of the collection and `at` (in an export narrowed to one event, the source pages are called "sessions")
- Notes such as records of results and research (`medium: note`) do not become sessions even with a time
- For a source without a link (such as a study group without slides), the body is the note itself
- The body is the main part of the source details ([ADR-0021](adr/0021-make-the-body-the-main-part-of-the-source-detail-with-an-insights-tab.md)). The "Note" and "Insights" tabs below the title switch between them, and the note tab shows the takeaway and the body. For a source with a body, `sum` and `points` are not shown in the detail panel but used in lists and exports. The title line (`# …`) is not shown, so the heading lines and the first paragraph need not repeat the title, date and time, or speaker
- Wiki links in the body that point to other source notes (`[[sources/…/Talk Two]]`. A path from the folder holding the data folder also works) become links that open that source in the map. Other wiki links become just their names
- A body of only a URL is treated as no body. The details of a source without a body list the summary, takeaway and insights as sections
- The user's own impressions are insights (`kind: impression`, `author: self`). `notes` (impressions) up to format 2 are moved to impression insights by `chiken migrate`
- `to` of an insight says what the insight supports ([ADR-0034](adr/0034-make-insight-links-one-shape-that-links-any-model-with-a-reason.md)). The meaning depends on where it goes
    - Goal: a reason to aim for it (the strategy above, such as the policy of the organization, is also linked from here)
    - Problem: grounds
    - Approach, action: a basis (where why it may work comes from)
- The reason (`reason`) is optional. With it, a review can check "why does this insight support this item". The check reports the number of links without a reason
- Links with a reason are read as **grounds**, and those without as insights not checked yet ([ADR-0038](adr/0038-review-problems-through-insight-links-with-reasons-and-mark-ai-reasons.md)). The detail panel of a problem lists the grounds first and folds the insights without a reason
- `by: ai` marks a reason written by AI. It is put only when written with `--by ai`, and goes away when the reason is rewritten without `--by`. Linking again without passing a reason keeps the reason and the mark. When an export handed out removes reasons, it removes the marks too
- Link with `chiken tag <source>#<n> <targets…> [--reason … [--by ai]]`, and unlink with `chiken untag`. Removing a target also removes the link

## Settings (chiken.yaml)

```yaml
format: 7                        # the version of the data folder format (ADR-0019). Written by chiken migrate
lang: en                         # the language the data folder is written in (ja / en. Optional, default ja. ADR-0028). Sets the default body headings and the default language of the screen and the report of exports
name: chiken
title: Insights seen from problems   # the title of the data folder
lead: …
linkBase: ..                     # the base of the paths of wiki links ([[path]]). Relative to the data folder, default one above the data folder
rules:                           # named rewrite rules (ADR-0011). Pointed to by rules of exports
  team:
    replace:                     # replacements. Starting with (?i) makes it a regular expression
      - [(?i)(?<!\w)me\b, an attendee]
    drop: [my own]               # words that drop the sentences they are in (insights, session text, key points)
    forbid: [private/, file://]  # words that drop the sentences they are in, and stop the export if they still remain in the HTML, data or report
    lead: …                      # replaces the description on the home (optional)
    areaSum: {arch: …}           # replaces the descriptions of areas (optional)
    priorityText: [ … ]          # replaces the "Where to start" sentences (optional)
milestones:                      # the periods actions go into (optional. ADR-0029). ID and start and end days. Changed with chiken milestone add, set and rm
  - {id: 2027Q1, start: 2027-01-01, end: 2027-03-31, capacity: 36}   # capacity: the upper limit of SP that can be used in the period (optional). Budgets of goals are taken from here
sections:                        # the words of the body headings (optional. ADR-0013, ADR-0027). Keys not written take the default of lang
  goal:                          # goal: state (target state), unknown (still unknown)
    state: Target state
  approach:                      # approach: why (why it may work)
    why: Why it may work
  problem:                       # problem: now (now), concern (concerns), own (my view), why (why it is a problem)
    now: Now
  action:                        # action: verify (what to verify), until (done when), why (why it may work), steps (steps. If present, the whole body is shown as details)
    why: Why it may work
vocab:                           # adds values to the media and collection kinds (optional. ADR-0016)
  medium:
    - {id: workshop, label: Workshop, icon: wrench, base: talk}
  collection:
    - {id: course, label: Course, icon: graduation-cap, base: series}
exports:
  - name: all
    title: chiken
    subtitle: All sources        # a short line below the title (optional)
    problems: all                # all / linked (only problems linked from insights of sources in range, and problems of actions supported by those insights)
    out: exports/all.html
  - name: conf-team
    title: What we learned at Example Conf
    sources: [conf]              # IDs of collections or sources. Omitted means all
    contexts: [acme]             # narrows by context (omitted means all)
    include: [conf-topic]        # keeps only what has any of these groups (optional)
    exclude: [private]           # removes what has any of these groups (optional)
    firsthand: true              # only insights of sources the user heard, watched or read (removes sources taken as skimmed)
    body: false                  # whether to show source bodies (shown by default). With rules, applies the replacements and removes lines with drop words (ADR-0021)
    rules: team                  # the rules to apply (optional)
    start: sources               # what the home shows (sources is the collection covers, problems is the summary of the four scenes). By default, sources when sources is narrowed
    lang: en                     # the language of the screen and the report of this export (ja / en. Optional, default lang of chiken.yaml). Does not change how body headings are read
    out: exports/conf-team.html
    release: {name: example-conf, title: …, version: 2026.01.10}   # to make a zip (with the report and photos)
```

## Ways to edit

| Who | What | How |
| :- | :- | :- |
| A person | Text (the state of problems, details of actions, bodies of sources) | Directly in the usual editor |
| A person | Links and kinds | Edit mode (`chiken serve`) |
| AI | Listing, searching, adding, linking, checking | CLI (`chiken …`) |

### CLI

`chiken [--folder <data folder>] [--json] [--dry-run] [--force] <noun> <verb> …` (`pnpm chiken` when running from a clone. [ADR-0017](adr/0017-shape-the-cli-as-noun-verb-and-make-the-json-a-versioned-contract.md)).

- The data folder is decided by `--folder`, then the environment variable `CHIKEN_FOLDER`, then by looking for `chiken.yaml` upward from the current folder, in this order
- Commands that write back up the files to `.chiken/history/<date and time>/` before writing, check after writing, and roll back if the write added errors (`--force` keeps it. Errors that were already there do not stop it). Writes run one at a time (`.chiken/lock`). Existing notes keep the comments and the layout of the frontmatter (order, one-line lists), and only the changed fields are rewritten
- `--dry-run` really runs on a copy of the data folder (Markdown and settings) and only shows the files and lines that would change, without writing. Whether the check would roll it back shows as it is. Running the same write again is safe, and returns `changed: false` if nothing changes
- Messages and help are in English ([ADR-0026](adr/0026-use-one-command-table-and-write-the-cli-words-in-english.md))
- Unknown options and extra arguments stop the command. Usage and examples of each command are in `chiken <noun> <verb> --help`, the list in `chiken help`
- `goal add`, `problem add`, `approach add` and `action add` cannot omit `--origin` (`self` or `ai`), so that what AI added is not mistaken for the user's own

| Command | What it does |
| :- | :- |
| `problem add --name … --area … --now … --origin self\|ai [--goal <goal> --reason …] [--why …]` | Adds a problem. `--now` takes several, separated by commas. `--goal` bundles it into that goal in the same write, and `--reason` says why it stands in the way |
| `goal add --name … --kind improve\|keep --origin self\|ai [--grounds <insight>,…] [--state …] [--unknown …]` | Adds a goal. Writes the target state (`state`) and still unknown (`unknown`) sections of the body. `--grounds` are insights that are reasons to aim for it (such as strategy insights), written in `to` of those insights |
| `approach add --name … --problem … --origin self\|ai [--grounds <insight>,…] [--also …] [--why …]` | Adds an approach. Writes the why it may work (`why`) section of the body. `--grounds` are grounding insights, written in `to` of those insights |
| `action add --name … (--problem … \| --approach … \| --goal …) --kind … --origin self\|ai [--sp …] [--milestone …] [--grounds <insight>,…] [--also …] [--verify …] [--until …] [--why …]` | Adds an action. One main parent. Writes the what to verify (`verify`) and done when (`until`) sections of the body, and why it may work (`why`) when directly under a problem |
| `milestone add --id … --start … --end … [--capacity …]`, `milestone set <ID> start\|end\|capacity <value>`, `milestone rm <ID>`, `milestone ls` | Changes `milestones` in `chiken.yaml`, keeping comments and layout. The form of the ID, dates, the order of start and end, overlaps and the capacity number are stopped before writing, and a milestone used by actions or by budgets of goals is not removed. An empty capacity removes it. `ls` lists, in order of start, the period, whether it is the current milestone, the capacity, the total allocated to goals and what is left, the SP of the actions in it (and how much is done) and the hours spent, the SP and budget per goal, and the SP of actions outside goals |
| `goal ls [--status …] [--milestone …]`, `approach ls [--problem …]` | Lists goals and approaches. Goals also show the origin and the insights linked as reasons to aim for them. A goal with status proposal (`idea`) is a goal proposal; set it to `doing` once decided ([ADR-0036](adr/0036-put-the-goal-page-in-the-plan-scene-and-draw-lines-from-strategy.md)). SP is the sum along the tree of main parents. `--milestone` adds only the actions of that milestone and shows them next to `budget`. The status of an approach is decided from the actions under it |
| `problem ls [--area …] [--status …] [--goal … \| --unbound] [--sort strategy\|downstream\|upstream\|sp\|unreasoned]`, `action ls [--problem …] [--approach …] [--goal …] [--milestone …] [--kind …] [--status …]`, `source ls [--collection …] [--medium …]`, `insight ls [--to … [--unreasoned]] [--source …] [--strategy]`, `collection ls`, `area ls` | Lists. `problem ls` shows the priority inputs (strategy insights, later problems, earlier problems, SP left), and `--unbound` shows only problems not bundled into any goal. `grounds` are the grounds with a reason, and `--sort unreasoned` orders by the number of insights without a reason. `insight ls --to <target> --unreasoned` shows only insights linked to that target without a reason. `insight ls --strategy` shows only insights of strategy sources |
| `goal set`, `problem set`, `approach set`, `action set`, `source set <ID> <field> <value>` | Changes one field of the frontmatter. `problem`, `approach` and `goal` of an action are the main parent, so writing one removes the other two. `sp` and `hours` are numbers, and `budget` of a goal is passed as `2027Q1:12,2027Q2:8`. The fields and values that can be changed are shown by `chiken <noun> set --help` (made from `SETTABLE` in the file definitions, `src/store/markdown-folder/layout.ts`). Values are checked against the file definitions before writing. List fields (`also`, `groups`) are separated by commas and replaced by the value. `--add` adds to the current value, and `--remove` removes from it. An empty value removes the field |
| `goal rename`, `problem rename`, `approach rename`, `action rename <ID> <new name>` | Changes the heading and the file name, and rewrites wiki links inside the data folder. `origin: self` needs `--force` |
| `action promote <action> [--name …]` | Raises an action to an approach (to split one over 3 SP). The new approach takes over the name, why it may work, grounds, problem and groups, and the original action becomes the first PBI under it, keeping its ID, status, links and records. `--name` renames the original action (`origin: self` needs `--force`). Add other PBIs with `action add --approach`. Only actions directly under a problem can be raised |
| `action fold <action> --into <action>` | Folds an action into the steps of another action and removes it (for one under 1 SP). The body is copied to the end of the steps section of the target under a subheading `### <name> (was <ID>)` (the section is made if missing), the grounds and `needs` are moved, and the problem is added to `also` of the target if it differs. `needs` of other actions, `action` of records and wiki links are moved to the target, and links that would now point to itself are removed. `origin: self` needs `--force` |
| `goal rm`, `problem rm`, `approach rm`, `action rm <ID>`, `insight rm <source>#<n>` | Removes it and the places that point to it. A goal, problem or approach with actions or approaches under it is stopped until they are moved or removed |
| `source add <medium> --id <short name> --title … --taken … [--collection …] [--at …] [--taken-at …] [--type …] [--action …] [--url …] [--org …] [--who …] [--file …]` | Makes the frame of a source note. `--id` and `--taken` (except for note) are required. Inside an event, an `--at` with a time (`2026-01-08T10:00+09:00`) makes it a session. The result of trying is `note --type record --action <action>`. Write the overview, takeaway and key points directly in the frontmatter |
| `source rm <source>`, `source mv <source> <new ID>` | Removes a source, or changes its ID (`<collection>/<short name>` moves it into the folder of that collection, a short name alone moves it to `items/<year>/`). The places that point to its insights (grounds of actions, the found source of problems, summaries of collections) are removed or repointed |
| `collection add --id … --name … --kind … [--type …] [--dates …] [--url …] [--dir …]`, `area add --id … --name … --sum … [--context …]` | Adds a collection (`sources/<events\|series\|books>/<folder>/_index.md`) or an area (at the end of `areas.md`) |
| `insight add <source> --text … --kind … --author … [--to …] [--who …] [--verify …] [--scope …] [--cite …]`, `insight set <source>#<n> <field> <value>`, `insight merge <keep> <remove>` | Adds, changes or merges insights. The fields of `insight set` are `kind`, `author`, `text`, `who`, `verify`, `scope`, `cite` and `groups`. With `--to`, `insight add` lists up to 3 insights of other sources that support the same targets and share a rare word (such as a name) or nearly the same sentence, as `overlaps` to check. It does not stop the write |
| `link --from <earlier> --to <later> --kind … [--reason …] [--main]`, `unlink --from … --to …` | Links between problems (`pre`, `ease`, `same`), between approaches and between actions (`pre`, `alt`), and between sources (`refer`, `same`). Pass them in the direction earlier → later, and for sources the referring side as `--from`. A goal and a problem are linked with `--from <goal> --to <problem> --reason <why that problem stands in the way of that goal>` and written in `goals` of the problem (no `--kind`). `--main` makes that goal the main one (puts it first). Except for sources, `--reason` is required |
| `tag <source>#<n> <targets…> [--reason … [--by ai]]`, `untag …` | Links an insight to, or unlinks it from, the goals, problems, approaches and actions it supports. `--reason` writes the reason on every link (rewriting one already there. Without it, a written reason is kept). `--by ai` marks the reason as written by AI. Writing a reason without `--by` removes the mark |
| `show <ID> [--insights]`, `search <words>` | The contents of one item and its links, including reverse ones, and search across names and text. `--insights` shows the insights of a problem or source one per line (the first 60 characters of the text), and in JSON puts them in `insightList` with their full text |
| `apply <file>` | Runs a file listing write commands (a JSON array, or NDJSON with one per line. Each is an argument list `["problem", "add", …]` or `{"cmd": "link", "args": […], "flags": {…}}`) in one transaction. If one fails, all are rolled back. The result lists the result of each command (the ID made, for add commands). With `--dry-run`, runs on a copy of the data folder and shows what would change |
| `check` | Check |
| `feedback --title … (--body … \| --body-file …) [--kind bug\|request\|docs] [--submit]` | Makes a draft issue on the public repository for a bug, request or docs error in chiken itself (ADR-0030). Adds the version, the data folder format, Node and OS to the body, and checks that it does not contain words of the data folder (forbidden words, names of contexts, goals, problems, approaches, actions and collections, titles) or the paths of the data folder and home. Without `--submit` it only shows the draft. With `--submit`, a draft with such words is not submitted; it is submitted with `gh` if available, otherwise the URL of an issue with the contents filled in is shown. Works outside a data folder too |
| `init [<folder>] [--title …] [--lang ja\|en]`, `migrate [--offset +09:00]` | Makes the scaffold, or moves the format (see "Format version" below). `--lang` (default `ja`) writes `lang` to `chiken.yaml` and writes the text of the scaffold (description, context, area) in that language. The scaffold includes `AGENTS.md`, with which AI tools can find the instructions (one line: read `chiken agents`), and `CLAUDE.md`, which loads it. Run on an existing data folder, it puts only the missing parts of the scaffold and does not rewrite existing ones (if `AGENTS.md` or `CLAUDE.md` has no pointer, it is added at the end) |
| `agents [<topic>]` | Shows the instructions for AI, matched to this version (ADR-0023). Without a topic, the general rules and the list of topics (`init`, `ingest`, `record`, `share`, `size`, `feedback`). If the entry skills differ from this version, it says to install them again |
| `skill install`, `skill uninstall --to claude\|agents`, `skill ls` | Writes, removes or lists the entry skills (`chiken-init`, `chiken-ingest`, `chiken-cli`) in the places of AI tools (ADR-0025). `claude` is `~/.claude/skills/`, `agents` is `~/.agents/skills/` (Codex, GitHub Copilot, Cursor, Gemini CLI and others). `--to` cannot be omitted; both are given separated by a comma. The contents are the same whatever the target. If a skill of the same name without the mark exists, it stops without writing anything (`exists`). `uninstall` removes only the marked ones. It also reports when they are in another target |
| `build [<export>]`, `release [<export>]`, `serve [--view] [--port 5178] [--export …]` | Export, zip (put in the same folder as the exported HTML), edit mode (`--view` opens the screen for viewing only) |

The 0.1 forms (`new problem`, `ls problems`, `set <ID> …`, `rename`, `rm`, `merge`, `link <later> <earlier>`) are not accepted (removed in 0.6.0).

#### JSON and exit codes

`--json` returns the same envelope for every command. As long as `version` of the envelope does not change, its shape does not break.

```json
{
  "version": 3,
  "ok": false,
  "data": null,
  "error": { "code": "rolled_back", "message": "…" },
  "check": { "rolledBack": true, "findings": [{ "code": "cycle", "level": "error", "message": "…" }] }
}
```

- `data` is the contents of each command. Write commands have the result and `changed`, and with `--dry-run` they have `planned` (the contents before and after of the files that change)
- When a write goes through, the warnings it added are put in `check.findings` (`ok` stays `true`. Warnings that were already there are seen with `chiken check`). A warning that contains a count is counted as added when the count changes
- When running from a clone, `--version` also returns `commit` (the short commit) and `dirty` (whether there are local changes)
- `error.code` and `findings[].code` are stable English names, used for decisions. `message` is text for people and can change
- In version 2, the action links of `show` became `before` (earlier actions) and `after` (later actions), the same as problems (version 1 had `needs` and `enables`)
- In version 3, `problem` of an action is no longer required. Actions under an approach have `approach`, and actions directly under a keep goal have `goal`. `problem` of `action ls` holds the problem faced through the approach
- Error `code`s: `usage`, `invalid`, `exists`, `not_found`, `rolled_back`, `check_failed`, `conflict`, `error`
- Exit codes: 0 success, 1 a usage or value error, 2 not found, 3 stopped by the check (rolled back, for a write), 4 conflicted with another write
- With `--json`, the progress of `build` and `release` goes to standard error

### Edit mode

`chiken serve` opens the screen locally (127.0.0.1) in edit mode, and `--view` opens it for viewing only. The detail panel has no separate panel for editing and is changed in place on the display ([ADR-0039](adr/0039-close-and-reopen-problems-by-actions-and-edit-the-panel-in-place.md)). Clicking a name (title) rewrites it in place; Enter writes and Esc cancels. Clicking the badges above the title (area, origin and status of problems, kind and status of goals and actions) and the values in the table of action details (main problem, size, milestone) opens the options at that spot. The status of a problem is not picked but changed by the actions "Mark as resolved", "Archive" and "Reopen". Problems also moved forward, links, and the targets of insights (any target can be removed, but only problems can be added. Link other targets with `chiken tag`) can also be added and removed. In the detail panels of goals, problems, approaches and actions, "Write a reason" on the card of an insight without a reason writes the reason it supports that item. A written reason is rewritten in place by clicking its row. Enter writes and Esc cancels (it writes without `--by`, so a reason by AI becomes the user's own. [ADR-0038](adr/0038-review-problems-through-insight-links-with-reasons-and-mark-ai-reasons.md)). On the goal page of the plan scene, drawing a line from the handle of a strategy or goal card sets a goal from a strategy, links a strategy to a goal, adds a problem to a goal, or bundles it. The reason is written next to the target card, and reasons are required between goals and problems. Removing a problem from a goal is done in the detail panel of the goal ([ADR-0037](adr/0037-set-goals-and-bundle-problems-by-drawing-lines-on-the-goal-page.md)). The screen sends a write as the same argument list as the CLI (`["problem", "set", "P01", "status", "resolved"]`), and the server checks it with the same command table as the CLI and runs it in the same transaction (backup, write, check, roll back if stopped). Text is opened in the OS default editor with "Open the file". The server makes a token at every start and answers only when opened as 127.0.0.1 or localhost.

## Check (chiken check)

Errors (after a write command, the write is rolled back):

- Duplicate or malformed IDs, broken references (goals, problems, approaches, areas, contexts, insights, actions, milestones, keys of `budget` of goals, `action` of records, `found` of problems, `refs` of sources)
- Actions without exactly one main parent (`parent_count`), actions directly under an improve goal (`keep_only`), `goals` of a problem with the same goal twice, milestones that start after they end
- `refs` pointing to itself, and duplicates of the same link
- Wrong values (kind, origin, author, group names, the form of dates and times, `lang` of `chiken.yaml` and exports)
- An old format version (not exported until moved with `chiken migrate`)
- Errors in `vocab` (a `base` that is not a core value, an `icon` that does not exist, duplicate `id`s)
- Exports pointing to rules that do not exist
- Cycles of order links (between problems, between approaches, between actions)
- Values and shapes that do not fit the data definition (src/domain/model.ts) (the form of IDs, fixed values, fields that should not be empty)

Warnings (only reported):

- Problems with no links and no insights, problems with no actions
- Actions and approaches directly under a problem without grounding insights or without "why it may work" (not required of actions under an approach or directly under a keep goal)
- Approaches with only one action under them (`approach_one_action`)
- Actions in a milestone without `sp` (`no_sp`). Not required of the backlog without a milestone
- Actions in progress under resolved or archived problems, or under reached or dropped goals (`active_under_closed`)
- Milestones whose capacity (`capacity`) minus the budgets of goals is negative (`over_capacity`). Budgets are a plan, so neither goals with no budget nor goals whose SP exceeds the budget are reported
- Insights not linked to anything
- The number of insight links without a reason (`link_without_reason`)
- Groups in `include` or `exclude` of an export that no item has (a misspelling)
- Exports that narrow by groups without writing `body` (bodies may still contain what removed insights say)
- Medium and collection kinds not in the value list (shown on the screen as "Other", with the value as it is)
- The day of a session is not in `dates` of the collection
- Sources with `action` that are not record notes
- `##` headings that chiken does not read in the bodies of problems and of actions without details (because their contents are not shown on the screen)

## Format version

`format` of `chiken.yaml` is the version of the data folder format (7 now. Without it, it is taken as 0).

- After installing a version of chiken that changes the format, look at the files and lines that change with `chiken migrate --dry-run`, then move with `chiken migrate`. Migrations run one version at a time in order, take backups like other writes, and roll back if the check finds more errors
- An old version is an error in the check and is not exported until moved. A data folder of a newer version than chiken is not read and stops (upgrade chiken)
- From 0 to 1, writes the version, and moves `share: self` to `groups: [private]`, `org` of `chiken.yaml` to `rules.team`, and `audience` of exports to `exclude` and `rules`
- From 1 to 2, merges `day`, `time` and `date` of sources into `at` (the day number is turned into a date by `days` of the collection, and times get an offset), merges `days` of collections into `dates`, and turns `session` of problems into `found`. Notes that could not be moved are named, so write their `at` by hand
- From 2 to 3, aligns the field names with the canonical English words ([ADR-0027](adr/0027-name-the-data-fields-with-the-canonical-english-words.md)). Splits `sections` of `chiken.yaml` into problems (`problem`) and actions (`action`), and renames `check` of actions to `verify`, `done` to `until`, and `reason` to `why`. Renames `taken_at` of sources to `takenAt`, and moves `notes` (impressions) to impression insights (`kind: impression`, `author: self`). The words of the body headings do not change
- From 3 to 4, adds the goal and approach levels, the size of actions (`sp`, `hours`) and milestones ([ADR-0029](adr/0029-use-the-levels-goal-to-step-and-make-a-pbi-the-unit-to-start.md)). All added fields are optional, so only the version and `status: parked` of problems are rewritten. A parked problem becomes `open` (not written), as a problem not bundled into any goal
- From 4 to 5, makes the links of insights one form ([ADR-0034](adr/0034-make-insight-links-one-shape-that-links-any-model-with-a-reason.md)). Renames `problems` of insights to `to`, and moves `basis` of approaches and actions to `to` of the insights they point to (without a reason). The number of links does not change
- From 5 to 6, removes `up` and `down` of `priority.md` ([ADR-0035](adr/0035-work-out-priority-inputs-from-links-and-mark-strategy-sources.md)). What can be read from the order is worked out from the links. `role` of sources is an optional field, so nothing is rewritten for it
- From 6 to 7, allows the mark of a reason by AI (`by: ai`) on insight links ([ADR-0038](adr/0038-review-problems-through-insight-links-with-reasons-and-mark-ai-reasons.md)), and adds `archived` (archived) to the status of problems ([ADR-0039](adr/0039-close-and-reopen-problems-by-actions-and-edit-the-panel-in-place.md)). Both only add, so only the version is rewritten

## History

To go back, use, in this order, the backups in `.chiken/history/<date and time>/`, the version history of the tool syncing the data folder (git or similar), and the file recovery of the editor.

## Limits

- Text cannot be changed in an exported HTML file. Change text in an editor, and links in edit mode or with the CLI
- Venue photos are assigned to sessions by shooting time, so photos without a shooting time cannot be assigned
- The shooting times of photos are kept in `thumbs/shots.json`, and are not read again unless the file size or modification time changes. When only the shooting time is fixed without retaking the photo, removing `thumbs/` makes them read again
- While in 0.x, the shape of the data folder may change. When it does, an ADR and the migration steps are written, and `chiken check` finds the old shape and shows how to fix it
