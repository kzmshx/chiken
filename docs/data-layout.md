# Data folder layout

The rules of the data folder that chiken reads and writes. For the meaning of words see [glossary.md](glossary.md), for the source of the types see [src/domain/model.ts](../src/domain/model.ts) and [src/store/markdown-folder/layout.ts](../src/store/markdown-folder/layout.ts) (JSON Schema in `dist/json-schema/` of the npm package), and for the reasons see [ADR-0002](adr/0002-keep-the-data-in-a-markdown-folder-with-a-fixed-structure.md), [ADR-0005](adr/0005-hold-a-source-by-medium-collection-and-taken.md) and [ADR-0016](adr/0016-use-one-date-and-time-and-let-users-add-to-the-value-lists.md). This page sets where files go and how to write them.

A data folder is a Markdown folder with a fixed structure. It can live anywhere and be edited with any editor. chiken reads the data folder, builds the knowledge base, and writes HTML and zip files. An example is in [examples/acme](../examples/acme) (the smallest example, used by the tests, is in [test/fixtures/root](../test/fixtures/root)).

## Directories

```txt
<data folder>/
├── chiken.yaml                settings
├── areas.md                   contexts (context) and areas (area)
├── goals/                     goals (one file each. Optional)
│   └── G01 No manual DDL at release.md
├── problems/                  problems (one file each)
│   └── P01 Screens and API are not separated.md
├── approaches/                approaches (one file each. Optional)
│   └── AP01 Run DDL with short waits and retries.md
├── actions/                   actions (one file each)
│   └── A001 Split one screen out into an API.md
├── questions/                 questions (one file each. Optional)
│   └── Q01 How to run DDL on large tables.md
├── sources/                   sources (talks, articles, videos and notes that insights were picked up from)
│   ├── events/                collection: events (conferences, meetups, study groups)
│   │   └── 2026-01 Example Conf/
│   │       ├── _index.md      information of the collection (including the summary)
│   │       ├── Talk One.md    a talk (any file name)
│   │       ├── notes/         notes about this event (research, plans, records)
│   │       └── assets/        venue photos (optional). chiken writes thumbnails and shooting times (shots.json) to thumbs/ and reuses them
│   ├── series/<name>/         collection: a series, channel or show
│   ├── books/<name>/          collection: one book (a note per chapter)
│   ├── items/<year>/          sources without a collection (articles, videos, docs, notes)
│   ├── covers/                pictures of sources (optional. Written by source cover, ADR-0050). chiken writes thumbnails to thumbs/ when building
│   └── images/                images of the material of sources, <ID>-01.png and on (optional. Written by source image, ADR-0054). chiken writes thumbnails and large views to thumbs/ when building
├── exports/                   exported HTML (out of exports in chiken.yaml)
└── .chiken/
    ├── history/               backups of files before they are rewritten (written by the CLI and edit mode)
    └── release/<name>/        the contents of the zip to hand out (build assembles them for exports with release, and release zips them)
```

- The names of the structure (folders and fixed files) are in English. The file names of the contents (problem names, source titles) can be in any language
- The file names of goals, problems, approaches, actions and questions are "ID name.md". Links are written by ID, so renaming does not break them. The name in the file name is cut at 60 characters; the name itself is the title line of the body
- Source file names have no rule. They are ordered by the date and time in the frontmatter (`at`)

## IDs

| Target | Form | Assigned by |
| :- | :- | :- |
| Context, area | A short lowercase English name (`acme`, `arch`) | A person |
| Goal | `G` and a serial number of 2 or more digits | `chiken goal add` |
| Problem | `P` and a serial number of 2 or more digits | `chiken problem add` |
| Approach | `AP` and a serial number of 2 or more digits | `chiken approach add` |
| Action | `A` and a serial number of 3 or more digits | `chiken action add` |
| Question | `Q` and a serial number of 2 or more digits | `chiken question add` |
| Collection | A short name of lowercase English letters and digits (`conf`) | `id` of `_index.md` |
| Source | Inside a collection, `<collection>/<short name>` (`conf/talk1`). Without a collection, the short name | A person picks the short name (`chiken source add --id`). With `--collection`, `<collection>/` is put in front |
| Insight | A number `n` that holds only inside the source note. From outside, `<source ID>#<n>` (`conf/talk1#1`) | `chiken insight add` |

- Removed IDs are not reused. `lastIds` in `chiken.yaml` keeps the highest number given to each kind of numbered ID, and chiken writes it when it adds or removes one ([ADR-0096](adr/0096-keep-the-highest-number-given-to-each-kind-of-id.md)). Insight numbers are not kept there: an insight is pointed to by its source as well, and its number is reused only when the last one of a note is removed
- Insight numbers are kept inside the note so that adding insights to different notes at the same time (several people or AI, with syncing in between) does not make numbers collide

## File contents

The frontmatter holds only fields that machines read. Text that people read goes in the body. chiken reads the fixed headings of the body (the default words of the headings follow `writtenIn` of the data folder and can be changed with `sections` in `chiken.yaml`. `##` headings that are not read are reported by the check). Fields not on this page are warned about by the check. However, fields that other note tools often use (`tags`, `aliases`, `summary`, `date`, `created`, `cssclasses`, `publish`) are left as they are without being read, and are not warned about. Spellings close to the fields that decide what is shown (`groups`, `include`, `exclude`, `checks`), and unknown fields inside `exports` and `checks` of `chiken.yaml`, are errors (because something meant to be hidden would be shown).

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
    sumFor: {team: How the team splits screens and the API.}   # shown instead in exports whose checks are named team (optional. ADR-0060)
---
```

### priority.md (no longer read)

From format 14, `priority.md` is not read: the home scene, `chiken problem ls` and the report show only where to start as worked out from the links of problems ([ADR-0074](adr/0074-drop-what-no-decision-uses.md)). `chiken check` says so once while the file is there; delete it when you no longer need it.

### Levels

Goals and approaches are put above problems and actions only when needed ([ADR-0029](adr/0029-use-the-levels-goal-to-step-and-make-a-pbi-the-unit-to-start.md)). Each level has exactly one main parent, and following the main parents gives a tree. SP and hours spent add up from the bottom along this tree. Other parents are linked as "also", and their SP does not add up.

| Level | Main parent | "Also" |
| :- | :- | :- |
| Action | One of `problem`, `approach` or `goal` (keep goals only) | `also` (problems) |
| Approach | `problem` | `also` (problems) |
| Problem | The first of `goals` (may be none) | From the second of `goals` |
| Goal | None | None |

Questions ([ADR-0053](adr/0053-hold-forks-as-questions-and-fold-alternatives-and-goal-uncertainties-into-them.md)) hang on a goal, a problem or an approach, but are not a level: they hold no SP and add none. The options a settled question did not choose add no SP to the levels above (their hours still add, since they were spent).

### Goals (goals/)

```markdown
---
id: G01
kind: improve             # improve (close the gap with now) / keep (keep a good state as it is)
origin: self
status: done              # done (reached) / dropped (dropped). Without it, open. Whether it is worked on now is read from the current milestone (ADR-0074)
budget: {2027Q1: 12}      # budget per milestone (SP. Optional). How much is planned for this goal, taken from the capacity of the milestone. Without it, nothing is allocated
color: teal               # the color on the screen (optional. blue / orange / teal / amber / pink / green / violet / red / brown, ADR-0055). Without it, the color of the ID (G01 is blue, G02 orange, and on)
groups: [private]
updated: 2027-01-05
---

# No manual DDL at release

## Target state               <!-- state -->
## Done when                  <!-- until (optional) -->

1. A release with a table change goes out with no one watching the database
2. A failed change is rolled back without a hand-run step
```

- Draw a goal when deciding what to start, bundling some problems. Do not draw one per problem. Write links to outside documents (such as objective documents) in the body
- What is still unknown about reaching the goal is written as questions under the goal (see Questions), not in the body
- The end conditions are the numbered items of "Done when" ([ADR-0085](adr/0085-hold-end-conditions-and-what-moves-them.md)), pointed to as `G01#1`. Lines under an item belong to it; after a blank line only an indented line does, so a paragraph between items is not read into the one above. The number is read as written, so reordering the list does not renumber them; a link to a number that is gone is an error. A goal with end conditions warns about the actions to do under it that move none of them (`no_end_moved`)
- A person writes the status only when closing the goal (reached or dropped), regardless of points used or milestones. Even when the budget is used up, a goal not reached stays open and continues into the next quarter. The points spent on a goal are seen as the sum of the SP of the actions under it; the hours spent are kept by the tracker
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
color: red                # the color on the screen (optional. The same names as goals, ADR-0055). Without it, the color of the area
cost: [8, 20]             # the hours a week the team loses to it today (optional. A number, or a range [lower, upper]. ADR-0071). Write the grounds in the body. Without it, not filled in (never read as 0), also when risk or outsideCost is written. none: it loses no time that can be counted (ADR-0090, ADR-0094)
outsideCost: 30           # the hours a week people outside the team lose to it (optional. Same form as cost. ADR-0073). Summed apart, never added to cost
risk: high                # how bad the incidents it lets happen are (optional. high / medium / low. ADR-0073). Write what happened and how often in the body. Not put on one scale with hours
groups: [private]         # groups (optional. Lowercase English letters, digits and hyphens). Narrowed by include and exclude of exports
found: conf/talk1         # the source where it was noticed (optional)
lineage:                  # where it came from (optional. ADR-0084). Written by problem split and merge, action split, fold and promote; the ID may point to an item that no longer exists
  - {id: P01, how: split, date: 2026-01-10}   # split (split off it) / merge (merged from it) / fold (folded into it) / promote (promoted from it)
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

The body headings above are the defaults for `writtenIn: en`. In a `writtenIn: ja` data folder (and one without `writtenIn`), the defaults are the Japanese words in `src/i18n/ja.ts` (key `sections.*`): for goals `state` and `until`, for questions `criteria` and `answer`, for problems `now`, `concern`, `own` and `why`, for approaches `why` and `until`, and for actions `verify`, `change`, `until`, `why` and `steps` ([ADR-0028](adr/0028-translate-the-screen-and-report-with-catalogs-and-default-to-japanese.md), [ADR-0056](adr/0056-split-the-language-of-the-data-from-the-language-of-the-screen.md)).

### Approaches (approaches/)

```markdown
---
id: AP01
origin: ai
problem: P02              # the main problem
also: [P01]               # problems also moved forward (optional)
needs:                    # approaches needed first, and questions it waits for (optional. Same form as needs of actions)
  - {id: AP02, kind: pre, reason: The retries need the short waits first}
  - {id: Q03, kind: pre, reason: The retries depend on how short the waits can be}   # a question: none of its actions can start until it is settled
option: Q01               # the question this approach is an option of (optional)
serves:                   # the end conditions of its goal it moves (optional. ADR-0085). <goal>#<n> alone or {id, reason}
  - {id: G01#1, reason: Short waits and retries let the change run unwatched}
groups: [private]
lineage: [{id: A005, how: promote, date: 2026-01-10}]   # where it came from (optional. Same form as on problems)
updated: 2026-01-10
---

# Run DDL with short waits and retries

## Why it may work           <!-- why -->
## Done when                  <!-- until (optional. Numbered end conditions, pointed to as AP01#1, moved by the actions under it) -->
```

- Holds, as a hypothesis, a way that should move a problem forward. Put one when two or more actions share the same hypothesis. It has either 0 actions under it (offered as an option but not split yet) or 2 or more
- Do not write a status. It is decided from the actions under it (all dropped → dropped, any in progress → in progress, some done and no proposals left → done, otherwise proposal)
- The approach holds why it may work and the grounding insights, and the actions under it hold what to verify and the size. Grounding insights are linked from `to` of the insight in the source note (ADR-0034)
- `needs` lists approaches needed first and questions the approach waits for, told apart by the shape of the ID ([ADR-0081](adr/0081-let-an-action-wait-for-a-question.md)). While a question in it is open, no action under the approach can start, as if each action listed it; a settled or dropped question no longer holds them. Write it with `chiken link --from <question> --to <approach> --reason …` when the whole way waits for the answer

### Actions (actions/)

```markdown
---
id: A002
kind: study               # study (look into) / try (try out) / change (change)
origin: ai
status: doing             # idea (proposal) / doing (in progress) / done (done) / dropped (dropped). Without it, idea
problem: P02              # the main parent. One of problem (problem), approach (approach) or goal (keep goal)
also: [P01]               # problems also moved forward (optional)
needs:                    # actions needed first, and questions it waits for (optional)
  - {id: A001, kind: pre, reason: Decide first how to build the test environment}   # pre (needed first)
  - {id: Q02, kind: pre, reason: The online tool is tried only on the way chosen}   # a question: it cannot start until the question is settled
option: Q01               # the question this action is an option of (optional)
sp: 2                     # estimate (optional). 1, 2 or 3 (about 4, 8 or 16 hours)
milestone: 2027Q1         # the milestone it goes into (optional. An ID of milestones in chiken.yaml)
tickets: [INF-5768]       # the tickets in another tool this action stands for (optional. ADR-0069). Only the keys; the status is read from that tool
due: 2027-01-20           # the day the user expects it done (optional. ADR-0073). Carry-over due before a later milestone starts is listed apart there until the day passes
serves: [AP01#1]          # the end conditions of its approach or goal it moves: its role (optional. Same form as on approaches. ADR-0085)
groups: [private]         # groups (optional)
lineage: [{id: A010, how: fold, date: 2026-01-10}]   # where it came from (optional. Same form as on problems)
updated: 2026-01-10
---

# Try online schema changes

## What to verify             <!-- verify: study and try. A change action titles it "What to change" (ADR-0086) -->
## Done when                  <!-- until -->
## Why it may work            <!-- why -->
```

- An action is a unit that can be started (a PBI). It can start today, fits in one PBI, has a first step that can be written down, and its result fits in one record. Split anything over 3 SP
- The content of an action is one section whose heading follows the kind ([ADR-0086](adr/0086-title-the-content-of-an-action-by-its-kind.md)): "What to verify" (the question it answers) for study and try, "What to change" for change. `set <A> kind` renames the heading; content under the other heading is read and warned about (`content_heading`)
- Write why it may work only for actions directly under a problem. Under an approach the approach holds the reason, and directly under a keep goal no reason to choose is needed
- `needs` lists actions needed first and questions the action waits for, told apart by the shape of the ID ([ADR-0081](adr/0081-let-an-action-wait-for-a-question.md)). While a question in it is open, the action cannot start (it waits on the now scene, as an option of an open question does); a settled or dropped question no longer holds it. Write it with `chiken link --from <question> --to <action> --reason …`. Use it when the action does not depend on which option is chosen, only on the question being settled; when the action is itself one of the ways to choose between, make it an option instead

Writing a "## Steps" section in the body makes it an action with details, and the whole body is shown on the screen as the details (for the form see [action-template.md](action-template.md)).

Alternative ways are not links between actions or approaches. They are the options of a question (see Questions).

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
cover: sources/covers/<ID>.jpg   # the picture of the source, relative to the data folder (optional. Written by source cover, ADR-0050). The cards of the library show it
images: [sources/images/<ID>-01.png, sources/images/<ID>-02.png]   # images of the material itself (slides, pages of a document), in order (optional. Written by source image, ADR-0054). The detail panel shows them, and a card without a cover shows the first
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
    to:                   # the goals, problems, approaches, actions and questions it supports (optional. ADR-0034). An ID only, or {id, reason} with a reason. One end condition of a goal or approach is written <ID>#<n> (G04#3, ADR-0093)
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
# yaml-language-server: $schema=https://cdn.jsdelivr.net/npm/@kzmshx/chiken@<version>/dist/json-schema/chiken.yaml.schema.json
format: 13                       # the version of the data folder format (ADR-0019). Written by chiken migrate
writtenIn: en                    # the language the data folder is written in (ja / en. Optional, default ja. ADR-0056). Sets the default body headings and the language of the text chiken writes into notes
lang: en                         # the language of the screen and the report (ja / en. Optional, default writtenIn. ADR-0056). An export can set its own. Does not change how body headings are read
name: chiken
title: Insights seen from problems   # the title of the data folder
lead: …
linkBase: ..                     # the base of the paths of wiki links ([[path]]). Relative to the data folder, default one above the data folder
lastIds: {goal: 4, problem: 12, approach: 3, action: 40, question: 6}   # the highest number given so far to each kind of numbered ID (ADR-0096). Written by chiken when it adds or removes an item; not edited by hand
checks:                          # named checks of exports handed to others (ADR-0011, ADR-0060). Pointed to by checks of exports
  team:                          # the name is also whom the export is for: sumFor of areas is kept under it
    replace:                     # words to replace, as [from, to]. Starting with (?i) makes it a regular expression
      - [(?i)(?<!\w)me\b, an attendee]
    drop: [my own]               # words whose sentence is left out (insights, session text, key points), such as a word that marks a personal note
    forbid: [private/, file://]  # words whose sentence is left out, and that stop the export if one still remains in the HTML, data or report, such as a private path or a personal name
milestones:                      # the periods actions go into (optional. ADR-0029). ID and start and end days. Changed with chiken milestone add, set and rm
  - {id: 2027Q1, start: 2027-01-01, end: 2027-03-31, capacity: 36, reserve: 6, reserveNote: 4 new interrupts and 2 left from Q4}   # capacity: the upper limit of SP that can be used in the period (optional). Budgets of goals are taken from here. reserve: SP kept back for interrupts not known yet (optional. ADR-0071), reserveNote: what it is kept for (optional).
  - {id: 2027Q2, start: 2027-04-01, end: 2027-06-30, draft: true}   # draft: laid out but not taken yet (optional. ADR-0071). Its actions are shown as a draft and not offered to start; taking it is removing draft
tickets:                         # the URL of a ticket in another tool per prefix of its key, the part before the first hyphen (optional. ADR-0069). {id} stands for the whole key
  INF: https://example.backlog.jp/view/{id}
sections:                        # the words of the body headings (optional. ADR-0013, ADR-0027). Keys not written take the default of writtenIn
  goal:                          # goal: state (target state), until (done when)
    state: Target state
  approach:                      # approach: why (why it may work), until (done when)
    why: Why it may work
  problem:                       # problem: now (now), concern (concerns), own (my view), why (why it is a problem)
    now: Now
  action:                        # action: verify (what to verify), change (what to change, on a change action), until (done when), why (why it may work), steps (steps. If present, the whole body is shown as details)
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
    lead: …                      # the description on the home of this export (optional, default lead above)
    sources: [conf]              # IDs of collections or sources. Omitted means all
    contexts: [acme]             # narrows by context (omitted means all)
    include: [conf-topic]        # keeps only what has any of these groups (optional)
    exclude: [private]           # removes what has any of these groups (optional)
    firsthand: true              # only insights of sources the user heard, watched or read (removes sources taken as skimmed)
    body: false                  # whether to show source bodies (shown by default). With checks, applies the replacements and removes lines with drop words (ADR-0021)
    checks: team                 # the checks to run, and whom it is for (optional. ADR-0060)
    start: sources               # what the home shows (sources is the collection covers, problems is the summary of the four scenes). By default, sources when sources is narrowed
    lang: en                     # the language of the screen and the report of this export (ja / en. Optional, default lang of chiken.yaml, else writtenIn). Does not change how body headings are read
    out: exports/conf-team.html
    release: {name: example-conf, title: …, version: 2026.01.10}   # to make a zip (with the report and photos)
```

The first line points editors at the JSON Schema of the chiken that last wrote the folder ([ADR-0058](adr/0058-point-editors-at-the-schema-from-the-first-line-of-chiken-yaml.md)). Editors with the YAML language server, such as the YAML extension of VS Code, then complete and check `chiken.yaml` with no setting. `chiken init` writes it, and `chiken migrate` rewrites it to its own version, also when the format is current. To turn it off, write `$schema=none` in the line; chiken leaves a line that points elsewhere as it is. Those editors do not apply a schema to the frontmatter of Markdown notes, so the notes are checked by `chiken check` and their fields are changed with the CLI or in edit mode.

## Ways to edit

| Who | What | How |
| :- | :- | :- |
| A person | Text (the state of problems, details of actions, bodies of sources) | Directly in the usual editor |
| A person | Settings (`chiken.yaml`) | In the usual editor, with completion and warnings from the schema its first line points at |
| A person | Links and kinds | Edit mode (`chiken serve`) |
| AI | Listing, searching, adding, linking, checking | CLI (`chiken …`) |

### CLI

`chiken [--folder <data folder>] [--json] [--dry-run] [--force] <noun> <verb> …` (`pnpm chiken` when running from a clone. [ADR-0017](adr/0017-shape-the-cli-as-noun-verb-and-make-the-json-a-versioned-contract.md)).

- The data folder is decided by `--folder`, then the environment variable `CHIKEN_FOLDER`, then by looking for `chiken.yaml` upward from the current folder, in this order. When `CHIKEN_FOLDER` points at one data folder and the search from the current folder finds another (a copy made to try something), commands that write stop (`usage`) until `--folder` says which, and commands that read and `--dry-run` warn on stderr
- Commands that write back up the files to `.chiken/history/<date and time>/` before writing (backups older than 30 days are cleared once more than 200 newer ones are kept), check after writing, and roll back if the write added errors (`--force` keeps it. Errors that were already there do not stop it). Writes run one at a time (`.chiken/lock`). Existing notes keep the comments and the layout of the frontmatter (order, one-line lists), and only the changed fields are rewritten
- `--dry-run` really runs on a copy of the data folder (Markdown and settings) and only shows the files and lines that would change, without writing. Whether the check would roll it back shows as it is. Running the same write again is safe, and returns `changed: false` if nothing changes
- Messages and help are in English ([ADR-0026](adr/0026-use-one-command-table-and-write-the-cli-words-in-english.md))
- Unknown options and extra arguments stop the command. Usage and examples of each command are in `chiken <noun> <verb> --help`, the list in `chiken help`
- `set` commands check the value against the file definitions (`SETTABLE` and the fields in `src/store/markdown-folder/layout.ts`) before writing
- `goal add`, `problem add`, `approach add` and `action add` cannot omit `--origin` (`self` or `ai`), so that what AI added is not mistaken for the user's own

<!-- commands:start (written by pnpm diagram from src/cli/commands/. Do not edit by hand) -->

| Command | What it does |
| :- | :- |
| `goal add --name … --kind improve\|keep --origin self\|ai [--grounds <insight>[=<reason>],…] [--state …]` | Add a goal: the next state that several problems are bound to, drawn when you decide what to start (ADR-0029). improve closes a gap with today; keep holds a good state (only a keep goal can hold actions without a problem). Assigns an ID and writes the "state" section of the body (what is still unknown goes into questions under the goal, ADR-0053). --grounds links the insights it aims for (such as strategy insights) to it in the same write. Bind problems with link --from &lt;goal&gt; --to &lt;problem&gt; --reason … |
| `goal ls [--status open\|done\|dropped] [--milestone <milestone>]` | List goals with their problems, the insights linked to them as reasons to aim for them, and the SP of the actions under them (summed along the main parents). A goal is open until it is done or dropped; whether it is worked on now is read from the milestone (ADR-0074). --milestone sums only the actions in that milestone and shows its budget |
| `goal set <ID> <field> <value> [--add \| --remove]` | Change one frontmatter field. Fields: kind (improve\|keep), origin (self\|ai), status (open\|done\|dropped), budget (milestone:SP, comma-separated, e.g. 2027Q1:12), color (blue\|orange\|teal\|amber\|pink\|green\|violet\|red\|brown), groups. Sections of the body (state, until) are written like fields: the text replaces the whole section and empty removes it (ADR-0083). List fields (groups) take comma-separated values and are replaced; --add adds to the current values and --remove removes from them. An empty value removes the field |
| `goal rename <ID> <new name>` | Change the heading and the file name, and rewrite wiki links inside the data folder. The ID stays. A name with origin: self needs --force |
| `goal rm <ID>` | Delete the goal and remove what points at it. Stops while actions or questions are under it as the main parent (move or remove them first). Stops, listing them, when links that other items hold would be dropped with it (ADR-0066); --force drops them, --into &lt;ID&gt; moves the insight links to another item with their reasons. --dry-run lists them too |
| `problem add --name … --area <area> --now …(comma-separated) --origin self\|ai [--goal <goal> --reason …] [--cost <hours a week>\|<lower>-<upper>\|none] [--outside-cost <hours a week>\|<lower>-<upper>] [--risk high\|medium\|low] [--why …]` | Add a problem. Assigns an ID and writes the "now" (and "why") sections of the body. --goal binds it to that goal in the same write, with --reason saying why it stands in the way of the goal. --cost is the hours a week the team loses to it today, a number or a range like 8-20 (ADR-0071), or none when it loses no time that can be counted (ADR-0090); --outside-cost is the hours a week people outside the team lose, kept apart; --risk is how bad the incidents it lets happen are (ADR-0073). Write their grounds in --why |
| `problem ls [--area <area>] [--status open\|resolved\|archived] [--goal <goal> \| --unbound] [--sort strategy\|downstream\|upstream\|sp\|unreasoned]` | List problems with what to weigh when choosing which to solve first (ADR-0035): strategy = insights from strategy sources (source set &lt;ID&gt; role strategy) linked to it, downstream / upstream = problems after / before it, followed through indirect links (similar is not followed), SP = SP of the actions under it that are not done or dropped, + the number of those without SP. grounds = insights linked to it with a reason (clues) / all its insights, to see which problems have been reviewed (ADR-0038). --sort orders by one of them, largest first (unreasoned = insights without a reason). --unbound lists only the problems bound to no goal |
| `problem split <problem> --name … --now …(one per line, or comma-separated) --origin self\|ai (--actions <action>,… \| --approaches <approach>,… \| --questions <question>,…) [--insight-links <source>#<n>,…] [--links <problem>,…] [--goals <goal>[=<reason>],…] [--area <area>] [--cost <hours a week>\|<lower>-<upper>\|none] [--outside-cost …] [--risk high\|medium\|low] [--why …]` | Split a problem that holds separate concerns (ADR-0084): add a problem in the same area and move the named actions (directly under it), approaches (with their actions) and questions (under it, or directly under one of its goals) to it. --cost, --outside-cost and --risk are written on the new problem as on problem add. The new problem takes the goals of the problem with their reasons (--goals narrows them, and G01=&lt;reason&gt; gives a reason of its own; --goals "" binds none) and its area (--area gives another), the insight links named in --insight-links with their reasons, and the problem links between the problem and those named in --links, and records where it came from in its lineage. The problem keeps its name, its body and the rest, so an owner's problem can be split without --force |
| `problem merge <problem> --into <problem>` | Merge a problem into another and delete it (ADR-0084): its actions, approaches and questions, the goals it is bound to, its problem links, its insight links (with their reasons) and what holds it in also move to the other problem; each section of its body is appended to the same section of the other; the other records the merge in its lineage; wiki links are repointed. Links that would point at itself are removed. If either problem is the owner's (origin: self), --force is needed |
| `problem set <ID> <field> <value> [--add \| --remove]` | Change one frontmatter field. Fields: area, origin (self\|ai), status (open\|resolved\|archived), color (blue\|orange\|teal\|amber\|pink\|green\|violet\|red\|brown), cost, outsideCost, risk (high\|medium\|low), groups, found. Sections of the body (now, concern, own, why) are written like fields: the text replaces the whole section and empty removes it (ADR-0083). On a problem with origin: self, now, concern and own are the user's words and need --force. List fields (groups) take comma-separated values and are replaced; --add adds to the current values and --remove removes from them. An empty value removes the field |
| `problem rename <ID> <new name>` | Change the heading and the file name, and rewrite wiki links inside the data folder. The ID stays. A name with origin: self needs --force |
| `problem rm <ID>` | Delete the problem and remove what points at it. Stops while actions, approaches or questions are under it as the main parent (move or remove them first). Stops, listing them, when links that other items hold would be dropped with it (ADR-0066); --force drops them, --into &lt;ID&gt; moves the insight links to another item with their reasons. --dry-run lists them too |
| `approach add --name … --problem <problem> --origin self\|ai [--grounds <insight>[=<reason>],…] [--also <problem>,…] [--why …]` | Add an approach: a way that should move a problem forward, held as a hypothesis and checked by the actions under it (ADR-0029). Use one when 2 or more actions share it. Assigns an ID and writes the "why" section of the body. Put actions under it with action add --approach or action set &lt;action&gt; approach &lt;approach&gt; |
| `approach ls [--problem <problem>]` | List approaches with their status and SP, both taken from the actions under them |
| `approach set <ID> <field> <value> [--add \| --remove]` | Change one frontmatter field. Fields: origin (self\|ai), problem, also, option, groups. option makes it one of the options of a question (ADR-0053). Sections of the body (why, until) are written like fields: the text replaces the whole section and empty removes it (ADR-0083). List fields (also, groups) take comma-separated values and are replaced; --add adds to the current values and --remove removes from them. An empty value removes the field |
| `approach rename <ID> <new name>` | Change the heading and the file name, and rewrite wiki links inside the data folder. The ID stays. A name with origin: self needs --force |
| `approach rm <ID>` | Delete the approach and remove what points at it. Stops while actions or questions are under it as the main parent (move or remove them first). Stops, listing them, when links that other items hold would be dropped with it (ADR-0066); --force drops them, --into &lt;ID&gt; moves the insight links to another item with their reasons. --dry-run lists them too |
| `action add --name … (--problem <problem> \| --approach <approach> \| --goal <keep goal>) --kind study\|try\|change --origin self\|ai [--sp 1\|2\|3] [--milestone <milestone>] [--tickets <ticket>,…] [--grounds <insight>[=<reason>],…] [--also <problem>,…] [--verify …] [--until …] [--why …]` | Add an action: a unit you can start, one PBI of 1 to 3 SP (ADR-0029). Its main parent is one of a problem, an approach, or a keep goal (for work with no problem). Assigns an ID and writes the "verify" (what to find out), "until" (when it is done) and, under a problem, "why" (why it may work) sections of the body. --tickets holds the keys of the tickets in another tool (such as Backlog) it stands for (ADR-0069). |
| `action ls [--problem <problem>] [--approach <approach>] [--goal <goal>] [--milestone <milestone>] [--kind study\|try\|change] [--status idea\|doing\|done\|dropped]` | List actions. --problem also matches actions under its approaches; --goal matches every action below the goal along the main parents |
| `action set <ID> <field> <value> [--add \| --remove]` | Change one frontmatter field. Fields: kind (study\|try\|change), origin (self\|ai), status (idea\|doing\|done\|dropped), problem, approach, goal, also, option, sp, milestone, tickets (ticket keys, comma-separated, e.g. INF-5768), due, groups. An action has one main parent: setting problem, approach or goal removes the other two. option makes it one of the options of a question (ADR-0053). Sections of the body (verify, until, why, steps, change) are written like fields: the text replaces the whole section and empty removes it (ADR-0083). List fields (also, tickets, groups) take comma-separated values and are replaced; --add adds to the current values and --remove removes from them. An empty value removes the field |
| `action rename <ID> <new name>` | Change the heading and the file name, and rewrite wiki links inside the data folder. The ID stays. A name with origin: self needs --force |
| `action promote <action> [--name <new name of the action>]` | Turn an action into an approach so that it can be split into PBIs (ADR-0029). The new approach takes over the name, the "why" section, the basis, the problems and the groups; it is made by AI (origin ai), so it can be renamed without --force while the first PBI keeps the name the owner gave. The action keeps its ID, status, links and records and becomes the first PBI under the approach; --name renames it (an owner-named action needs --force). Add the other PBIs with action add --approach. Only an action directly under a problem can be promoted |
| `action split <action> --name <name of the first step> [--kind study\|try\|change] [--sp 1\|2\|3] [--reason …]` | Split the first step off an action that is too big (ADR-0029): add an action (origin ai) under the same parent and in the same milestone, and make it needed first by the action (a pre link, with --reason or a note that it was split off). The action keeps its name, ID, status and origin, so an action named by its owner can be split without --force. Give the action a smaller SP afterwards if the step took part of it |
| `action fold <action> --into <action>` | Fold an action into the steps of another one and delete it (ADR-0029). Its body goes to the end of the "steps" section of the other action (created if missing) under a sub-heading with its name; its basis and needs move over, and its problems are added to also of the other action when they differ; what points at it (other actions' needs, record notes, wiki links) is moved to the other action, and links that would then point at itself are removed. An owner's action (origin: self) needs --force |
| `action rm <ID>` | Delete the action and remove what points at it. Stops, listing them, when links that other items hold would be dropped with it (ADR-0066); --force drops them, --into &lt;ID&gt; moves the insight links to another item with their reasons. --dry-run lists them too |
| `question add --name … (--goal <goal> \| --problem <problem> \| --approach <approach>) --origin self\|ai [--grounds <insight>[=<reason>],…] [--criteria …]` | Add a question (ADR-0053): what has to be decided or found out to go on. A choice has approaches or actions as its options (set option &lt;question&gt; on each); a question of fact has none. Assigns an ID and writes the "criteria" section of the body. Make what it waits for with link --from &lt;action or question&gt; --to &lt;question&gt; --reason …, and settle it with question set &lt;question&gt; chosen &lt;option&gt;,… (a choice) or status settled (a fact), writing the answer in the body |
| `question ls [--goal <goal>] [--problem <problem>] [--approach <approach>] [--status open\|settled\|dropped]` | List questions with their parent, status, options and what was chosen |
| `question set <ID> <field> <value> [--add \| --remove]` | Change one frontmatter field. Fields: origin (self\|ai), status (open\|settled\|dropped), goal, problem, approach, chosen, statusQuo, groups. A question has one parent: setting goal, problem or approach removes the other two. Setting chosen settles the question; setting status open or dropped clears chosen. Sections of the body (criteria, answer) are written like fields: the text replaces the whole section and empty removes it (ADR-0083). Settling a question needs what was chosen or an answer: write the answer first. List fields (chosen, groups) take comma-separated values and are replaced; --add adds to the current values and --remove removes from them. An empty value removes the field |
| `question rename <ID> <new name>` | Change the heading and the file name, and rewrite wiki links inside the data folder. The ID stays. A name with origin: self needs --force |
| `question rm <ID>` | Delete the question and remove what points at it. Stops, listing them, when links that other items hold would be dropped with it (ADR-0066); --force drops them, --into &lt;ID&gt; moves the insight links to another item with their reasons. --dry-run lists them too |
| `source add <medium> --id <short name> --title … --taken live\|watched\|read\|skimmed [--collection <collection>] [--at <date or datetime>] [--taken-at <date>] [--type <note type>] [--action <action>] [--url …] [--org …] [--who …] [--file <file name>]` | Create a source note. Dates are 2026-11-26 or 2026-11-26T10:40+09:00 with an offset. A note needs no --taken. A source inside an event with a time becomes a session. Record what you learned from an action with note --type record --action &lt;action&gt;. Write the summary (sum), takeaway (take) and key points (points) in the frontmatter of the note |
| `source ls [--collection <collection>] [--medium <medium>]` | List sources |
| `source set <ID> <field> <value> [--add \| --remove]` | Change one frontmatter field. Fields: groups, at, takenAt, taken (live\|watched\|read\|skimmed), title, org, who, url, action, sum (summary), take (takeaway), role (strategy). List fields (groups) take comma-separated values and are replaced; --add adds to the current values and --remove removes from them. An empty value removes the field |
| `source points <source> --file <path>\|-` | Replace the key points of a source (points in the frontmatter) with the lines of a file, one point a line (a leading "- " is dropped; blank lines are skipped). - reads standard input. An empty file removes them |
| `source body <source> --file <path>\|-` | Replace the body of a source (the Markdown under the frontmatter) with a file. The frontmatter and its insights stay as they are. - reads standard input. Read the body first (chiken show &lt;source&gt; --text, or the file) and keep what should stay: this rewrites all of it |
| `source mv <source> <new ID>` | Change the ID of a source. &lt;collection&gt;/&lt;short name&gt; moves it into that collection's folder, a short name alone moves it to items/&lt;year&gt;/. What points at its insights is updated too |
| `source rm <ID>` | Delete the source note, and remove what points at its insights (action basis, the source a problem was found in, collection summaries). Stops, listing them, when links that other items hold would be dropped with it (ADR-0066); --force drops them. --dry-run lists them too |
| `source cover <source> [--image <file or URL>] [--dry-run]` | Take the picture of a source and keep it in sources/covers/ (ADR-0050). Without --image, reads the og:image (else twitter:image) of the page at the url of the source. The cards of the library show it, as a session shows its first venue photo. Run it when ingesting an article, a video or a document that has a url |
| `source image <source> <file or URL>… [--dry-run] \| <source> --remove <number or path> [--dry-run]` | Keep images of the material of a source (slides, pages of a document) in sources/images/, in order (ADR-0054). The detail panel shows them, and a card without a cover shows the first. --remove drops one by its number in the list (1 for the first) or its path. Run it when ingesting material that came as pictures |
| `insight add <source> --text … --kind fact\|impression --author self\|external\|ai [--to <item>[=<reason>],… [--by ai]] [--who …] [--verify …] [--scope …] [--cite …]` | Add an insight. The number n is assigned inside the note; refer to it as &lt;source&gt;#&lt;n&gt;. --to links it to what it supports (goals, problems, approaches, actions, questions), each with its reason as &lt;item&gt;=&lt;reason&gt; (a reason may hold commas; a comma starts a new entry only before another ID; the reasons are marked as by AI with --by ai, and always on an insight with --author ai, ADR-0038); --scope is the situation it held in, --cite where it is in the source (slide number, time, section). With --to, up to 3 insights of other sources that support the same targets and share a rare word (a name) or nearly the same sentence are listed as overlaps to check; nothing is stopped |
| `insight ls [--to <goal\|problem\|approach\|action\|end condition> [--unreasoned]] [--source <source>] [--strategy]` | List insights. --to lists the ones that support that item; with --unreasoned, only those linked to it without a reason, the ones to review (ADR-0038). --strategy lists only the insights from strategy sources (source set &lt;ID&gt; role strategy), to see which aims of the strategy have a goal yet (ADR-0036) |
| `insight set <source>#<n> kind\|author\|text\|who\|verify\|scope\|cite\|groups <value>` | Change one field of an insight. Link insights to goals, problems, approaches and actions with tag |
| `insight merge <insight to keep> <insight to drop>` | Merge overlapping insights of the same source. What the dropped insight supported (with its reasons) moves to the kept one |
| `insight rm <source>#<n>` | Delete the insight and remove what points at it. Stops, listing them, when links that other items hold would be dropped with it (ADR-0066); --force drops them. --dry-run lists them too |
| `collection add --id <short name> --name … --kind event\|series\|book [--type conference\|meetup\|…] [--dates YYYY-MM-DD,…] [--url …] [--dir <folder name>]` | Add a collection. Creates sources/&lt;events\|series\|books&gt;/&lt;folder&gt;/_index.md. An event folder is named "YYYY-MM name" by default |
| `collection ls` | List collections (events, series, books) |
| `milestone add --id <ID> --start <YYYY-MM-DD> --end <YYYY-MM-DD> [--capacity <SP>] [--reserve <SP> [--reserve-note …]] [--draft]` | Add a milestone (a period that actions go into, such as a quarter; ADR-0029) to milestones in chiken.yaml. --capacity is the SP you can use in it; budgets given to goals are taken from it, and the check warns when they go over. Put actions into it with action set &lt;action&gt; milestone &lt;ID&gt;, and give goals a budget with goal set &lt;goal&gt; budget &lt;ID&gt;:&lt;SP&gt; (a goal without a budget takes nothing). --reserve keeps SP of the capacity back for interrupts not known yet (at most the capacity; without a capacity the check warns), and --draft marks it as a draft not taken yet: its actions are shown as a draft and not offered to start (ADR-0071). --reserve-note says what the reserve is kept for. Keeps the comments and layout of chiken.yaml; the form of the ID, the dates and start before end are checked before writing |
| `milestone ls` | List milestones by start date: the period, whether it is the current one (today is in it; marked *) or, when none is, the next to start (marked &gt;), whether it is a draft, the capacity, the SP kept back for interrupts (and what for), the budgets of goals added up, what counts against the capacity (for each goal the larger of its budget and your SP, and your SP under no goal) and what remains, the SP of the actions you do in it (and how much is done), each goal's SP against its budget with what it returns (the team's hours a week its problems lose, the hours others lose, the highest risk, the weeks its SP takes to pay back, the problems without cost, and what the returns wait on: the open questions its actions in the milestone wait for, are options of or are an input to, ADR-0088), the SP of actions under no goal, the actions left in earlier milestones (carry-over) and those expected done before it starts (ending) (ADR-0071, ADR-0073). A budget is a placeholder until actions are sized; the check warns when what counts goes over the capacity or the team's work over its room |
| `milestone set <ID> start\|end\|capacity\|reserve\|reserveNote\|draft <value>` | Change the start or end (YYYY-MM-DD), the capacity or the SP kept back for interrupts (reserve, at most the capacity) and what for (reserveNote), of a milestone (empty removes them), or mark it as a draft (draft true) and take the draft (draft false) (ADR-0071) |
| `milestone rm <ID>` | Remove a milestone. Stops while an action is in it or a goal has a budget for it |
| `area add --id <lowercase> --name … --sum … [--context <context>]` | Add an area at the end of areas in areas.md (the order sets the order and colors on screen) |
| `area ls` | List contexts and areas |
| `show <ID> [--text] [--insights] [--gaps]` | Show one item and its links in both directions. --gaps on a goal lists what is missing around it instead: open problems with no action to do, actions to do with no insight behind them (marking those that have a why it may work), without SP or without a milestone, done actions with nothing after them while their problem is still open (a next step may be missing), open questions under it, and the end conditions nothing moves, or that the goal has none (ADR-0085, ADR-0088). Given the key of a ticket of another tool (such as INF-5768), shows the actions that hold it (ADR-0069). --text also prints the sections of the body of a goal, problem, approach or action under their headings; a question always prints its criteria and answer (ADR-0083). --insights also prints the start of each insight of a problem or source (the first 60 characters; in JSON, insightList holds the full text) |
| `search <words>` | Search the names and text of goals, problems, approaches, actions, questions and insights, and the titles of sources |
| `dump [--goal <goal>[,<goal>…]] [--insights] [--text]` | Print every item and every link at once, to grasp the whole map (ADR-0067). With --json: items (goals, problems, approaches, actions and questions, with the fields of show --json), links (one per link, {type, from, to, kind, reason, main}, in the direction of link --from --to; type wait is a question an action or approach waits for, from the question to the action or approach, ADR-0081), milestones (each with its ledger, the same as milestone ls --json), areas and contexts. --insights adds sessions, sources and insights to items, and the insight links (from the insight to what it supports, with the reason) and source links to links. A question also has its parent (as parent {type, id} only), options (with where each stands), inputs and the actions and approaches waiting for it (waiting); an approach has the status that its actions make. The main parent, also, option and chosen stay fields of the item. Texts of the body (state, now, why, verify, until, criteria, answer, the detail of an action, the summary and body of a source) are left out unless --text. Without --json, one line per item as a tree: goal, problem, approach, action, with questions under their parent. --goal narrows everything to what is under the given goals, to read one goal with all its texts at once: the goals, the problems bound to them (main or also), the approaches of those problems, the actions under those problems and approaches and those right under the goals, the questions whose parent is any of these, and the links whose both ends are among them; with --insights, the insight links to them with the insights and sources they come from. Milestones and areas stay whole |
| `shape [--milestone <milestone>]` | Answer the questions asked when planning a milestone, at once (ADR-0070): goals over their budget (overBudget), ideas held back and by what (held: a pre action not done, an approach needed first not done, an open question it is an option of or it or its approach waits for, no SP), actions without SP (unsized), open problems bound to no goal (noGoal), actions of 3 SP to split (big), for each action the prerequisites not done followed through, with the depth of the longest chain and how many have no SP (chains, deepest first), and pre links another chain already makes (redundant). budgetOverSp lists the goals budgeted more than the SP of their actions in the milestone (the budget is left unused), and openQuestions the open questions with no input (no options, nothing needed first) under goals that have SP in the milestone. With --milestone, the actions put in it and the budgets in it, whether it is a draft (draft), and the actions left in milestones that start before it, not done or dropped (carryOver, ADR-0071); without, every action not done or dropped. Options not chosen are left out |
| `link --from <earlier ID> --to <later ID> --kind … --reason … [--main]` | Link problems (pre\|ease\|same), approaches or actions (pre) or sources (refer\|same), from the earlier to the later one. For sources, --from is the one that refers. An action or question that has to be finished before a question can be decided links with --from &lt;action or question&gt; --to &lt;question&gt; (ADR-0053). An action or approach that cannot start until a question is settled links with --from &lt;question&gt; --to &lt;action or approach&gt;, written in its needs (ADR-0081); every action under a waiting approach waits. Between approaches, between actions, to a question and from a question the only kind is pre (needed first): ease and same are for problems only, and alternatives are not links but the options of a question. Linking the same two items again rewrites the link (its kind and reason), so changing a link needs no unlink. A goal binds a problem with --from &lt;goal&gt; --to &lt;problem&gt; --reason &lt;why the problem stands in the way of the goal&gt; (without --kind), written in goals of the problem; the first goal of a problem is its main goal, and --main makes this one the main goal. Problems, approaches, actions, questions and goals need --reason |
| `unlink --from <earlier ID> --to <later ID>` | Remove a link |
| `tag <source>#<n> <goal\|problem\|approach\|action\|question\|end condition…> [--reason … [--by ai]] [--from <target>]` | Link an insight to what it supports (ADR-0034). The meaning follows the target: for a goal, a reason to aim for it; for a problem, a clue; for an approach, grounds for why it may work; for an action, its grounds; for a question, grounds for settling it; for one end condition of a goal or approach (G04#3, ADR-0093), grounds for that condition, which also count as grounds of the goal or approach. --reason says why this insight supports the targets (it replaces the reason already written; without it, a written reason is kept). --by ai marks a reason written by AI (ADR-0038); a reason given without it is yours, and replaces the mark. --from &lt;target&gt; moves the link from what it supported to the targets in one write (from G04 to G04#3, for example): the insight is unlinked from &lt;target&gt;, and the targets take its reason and mark unless --reason is given |
| `untag <source>#<n> <goal\|problem\|approach\|action\|question\|end condition…>` | Unlink an insight from what it supported (an end condition is unlinked as written, G04#3) |
| `feedback --title … (--body … \| --body-file <file>) [--kind bug\|request\|docs] [--submit]` | Draft feedback on chiken itself (a bug, a request or a docs problem) as an issue on its public repository (ADR-0030). Without --submit it only prints the draft and the words from your data folder or machine that it contains. With --submit, a draft with such words is refused; otherwise it is filed with gh if gh is installed and logged in, or a prefilled issue URL is printed to open in a browser. Describe the problem with made-up examples (Acme, the example data folder), never with the contents of your data folder, and submit only after the user has read the draft. The version, the data folder format, Node and the OS are added to the body. Works outside a data folder too |
| `check` | Check the data folder (IDs, references, values, cycles). Exits with 3 when there are errors |
| `migrate [--offset +09:00]` | Move the data folder to the format of this chiken, and point the first line of chiken.yaml at the schema of this chiken. --offset is the UTC offset for times; it defaults to the local clock |
| `init [<folder>] [--title …] [--written-in ja\|en]` | Place the data folder scaffold (chiken.yaml, areas.md, empty folders, and AGENTS.md and CLAUDE.md for AI tools). --written-in is the language the data folder is written in (default ja); the screen follows it unless lang is set in chiken.yaml. In an existing data folder, place only what is missing; when AGENTS.md or CLAUDE.md is there without a pointer to chiken agents, add one at the end |
| `build [<export name>]` | Write the HTML of the exports in chiken.yaml |
| `release [<export name>]` | Make the zip of an export with release, next to its HTML (run build first) |
| `serve [--view] [--port 5178] [--export <export name>] [--watch]` | Open the screen on this machine (127.0.0.1) in edit mode. --view opens it for viewing only. --watch (only when run from a clone of the source) rebuilds the screen when src/ changes and reloads the page |
| `apply <file>` | Run the writing commands listed in a file (a JSON array, or NDJSON with one per line) in one transaction (one lock, one check). Each entry is an argument list (["problem", "add", …]) or {"cmd": "link", "args": […], "flags": {…}}. An entry that makes an item can name its ID with "as": "$goal", and later entries use $goal in any argument; it is replaced by the ID made (for action promote, the new approach), so one file can add an item and link to it. The result lists the result of each command (the ID made, for add commands), the same with --dry-run and without (data.results with --json). If one fails, everything is undone. With --dry-run, run them on a copy of the data folder and show what would change |
| `agents [<topic>]` | Print the guide for AI tools, for this version. Without a topic, print the overall rules and the list of topics. chiken skill install places the entry skills in AI tools. When the installed entry skills differ from this version, it says to install them again |
| `skill install --to claude\|agents` | Write the entry skills (chiken-init, chiken-ingest, chiken-cli) where AI tools read them: claude is ~/.claude/skills/ (Claude Code), agents is ~/.agents/skills/ (Codex, GitHub Copilot, Cursor, Gemini CLI and others). Comma-separate for both. The skills are the same for every target; the guide comes from chiken agents. When a skill of the same name without the mark of chiken skill install is there, nothing is written (exists) |
| `skill uninstall --to claude\|agents` | Delete the entry skills that chiken skill install wrote. Skills without its mark are left alone |
| `skill ls` | For each target, show which entry skills are installed and which differ from this version |

<!-- commands:end -->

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

- `data` is the contents of each command. Write commands have the result and `changed`, and with `--dry-run` the same result with `dryRun` and `planned` (the contents before and after of the files that change)
- When a write goes through, the warnings it added are put in `check.findings` (`ok` stays `true`. Warnings that were already there are seen with `chiken check`). A warning that counts something (`loose_insights`, `link_without_reason`, `over_capacity`) and was there before is put there only when its count rose, with `more` (how much it rose)
- When running from a clone, `--version` also returns `commit` (the short commit) and `dirty` (whether there are local changes)
- `error.code` and `findings[].code` are stable English names, used for decisions. `message` is text for people and can change
- In version 2, the action links of `show` became `before` (earlier actions) and `after` (later actions), the same as problems (version 1 had `needs` and `enables`)
- In version 3, `problem` of an action is no longer required. Actions under an approach have `approach`, and actions directly under a keep goal have `goal`. `problem` of `action ls` holds the problem faced through the approach
- Error `code`s: `usage`, `invalid`, `exists`, `not_found`, `rolled_back`, `check_failed`, `conflict`, `error`
- A write that would drop links other items hold to an item it removes is `rolled_back`, with one `link_dropped` finding per link in `check.findings` ([ADR-0066](adr/0066-stop-a-write-that-drops-links-other-items-hold.md)). With `--force` it goes through (`ok` is `true`) and the dropped links are listed in `check.findings`. `rm --into <ID>` moves the insight links to another item instead
- Exit codes: 0 success, 1 a usage or value error, 2 not found, 3 stopped by the check (rolled back, for a write), 4 conflicted with another write
- With `--json`, the progress of `build` and `release` goes to standard error

### Edit mode

`chiken serve` opens the screen locally (127.0.0.1) in edit mode, and `--view` opens it for viewing only. The detail panel has no separate panel for editing and is changed in place on the display ([ADR-0039](adr/0039-close-and-reopen-problems-by-actions-and-edit-the-panel-in-place.md)). Clicking a name (title) rewrites it in place; Enter writes and Esc cancels. Clicking the badges above the title (area, origin and status of problems, kind and status of goals and actions) and the values in the table of action details (main problem, size, milestone) opens the options at that spot. The status of a problem is not picked but changed by the actions "Mark as resolved", "Archive" and "Reopen". Problems also moved forward, links, and the targets of insights (any target can be removed, but only problems and the end conditions of open goals and of approaches can be added. Link other targets with `chiken tag`) can also be added and removed. In the detail panels of goals, problems, approaches and actions, "Write a reason" on the card of an insight without a reason writes the reason it supports that item. A written reason is rewritten in place by clicking its row. Enter writes and Esc cancels (it writes without `--by`, so a reason by AI becomes the user's own. [ADR-0038](adr/0038-review-problems-through-insight-links-with-reasons-and-mark-ai-reasons.md)). On the goal page of the plan scene, drawing a line from the handle of a strategy or goal card sets a goal from a strategy, links a strategy to a goal, adds a problem to a goal, or bundles it. The reason is written next to the target card, and reasons are required between goals and problems. Removing a problem from a goal is done in the detail panel of the goal ([ADR-0037](adr/0037-set-goals-and-bundle-problems-by-drawing-lines-on-the-goal-page.md)). The screen sends a write as the same argument list as the CLI (`["problem", "set", "P01", "status", "resolved"]`), and the server checks it with the same command table as the CLI and runs it in the same transaction (backup, write, check, roll back if stopped). Text is opened in the OS default editor with "Open the file". The server watches the data folder, and an open screen (in edit mode and with `--view`) reads the data again when a note or `chiken.yaml` changes, so writes by the CLI or an editor show without opening it again. The server makes a token at every start and answers only when opened as 127.0.0.1 or localhost.

## Check (chiken check)

Errors (after a write command, the write is rolled back):

- Duplicate or malformed IDs, broken references (goals, problems, approaches, areas, contexts, insights, actions, milestones, keys of `budget` of goals, `action` of records, `found` of problems, `refs` of sources)
- Actions without exactly one main parent (`parent_count`), actions directly under an improve goal (`keep_only`), `goals` of a problem with the same goal twice, milestones that start after they end, milestones that keep back more SP (`reserve`) than their capacity (`reserve_over_capacity`)
- `refs` pointing to itself, and duplicates of the same link
- Wrong values (kind, origin, author, group names, the form of dates and times, `writtenIn` and `lang` of `chiken.yaml`, `lang` of exports)
- An old format version (not exported until moved with `chiken migrate`)
- Errors in `vocab` (a `base` that is not a core value, an `icon` that does not exist, duplicate `id`s)
- Exports pointing to checks that do not exist
- Cycles of order links (between problems, between approaches, between actions, and through questions: what a question needs first and the questions actions and approaches wait for)
- Values and shapes that do not fit the data definition (src/domain/model.ts) (the form of IDs, fixed values, fields that should not be empty)

Warnings (only reported):

- Problems with no links and no insights, problems with no actions
- Open problems with `cost` (a number or a range), `risk` or `outsideCost` but no "why it is a problem" section, which holds their grounds (`no_why`, [ADR-0097](adr/0097-ask-for-why-a-problem-is-one-where-it-says-what-it-costs.md)). A problem with none of them is not asked
- Actions and approaches directly under a problem without grounding insights or without "why it may work" (`no_basis`, `no_why`; not asked of actions under an approach or directly under a keep goal, nor of actions done, dropped or not chosen. `show <goal> --gaps` counts `noGrounds` the same way, [ADR-0091](adr/0091-count-what-moves-a-goal-and-what-needs-grounds-the-same-way-everywhere.md))
- Approaches with only one action under them (`approach_one_action`)
- Open problems with 8 or more actions not dropped right under them, not through an approach (`problem_wide`): the actions may belong to separate concerns. Group the ones that share a way under an approach (`chiken approach add`, then `chiken action set <action> approach <approach>`), or split the problem
- Settled questions with nothing under their answer heading and no `chosen` (`answer_missing`): write what was decided or found out, and why, under the answer heading. A choice settled with `chosen` is not told
- Settled questions whose input (an action or question in their `needs`) is still to do (`settled_open_input`): unlink the input the decision did without, or reopen the question
- Open questions with one option, the status quo counted (`one_option`): a choice needs two or more, a question of fact none. Write `statusQuo` when keeping things as they are is the other way. Options not under the parent of their question (`option_outside`)
- Open goals with end conditions whose actions to do move none of them, directly or through their approach (`no_end_moved`), and end conditions of an open goal nothing moves (`end_unmoved`, [ADR-0090](adr/0090-close-what-tending-goals-still-left-open.md)). An item that moves an end condition of a goal or approach it is not under (`serves_outside`)
- Actions whose content is under the heading of the other kind (`content_heading`): `chiken action set <action> verify "…"` writes it under the right one
- Actions in a milestone without `sp` (`no_sp`). Not required of the backlog without a milestone
- Actions in a milestone whose prerequisites not done, followed through, are in no milestone or in one that starts later (`pre_outside_milestone`, [ADR-0070](adr/0070-answer-the-questions-of-planning-a-milestone-at-once.md)). What an open question needs first counts for the actions that wait for it or are its options ([ADR-0081](adr/0081-let-an-action-wait-for-a-question.md)). Deep chains and pre links another chain already makes are not warnings: `chiken shape` lists them. An action someone else does stays in no milestone, since a milestone counts only the user's SP ([ADR-0095](adr/0095-keep-actions-others-do-in-no-milestone.md)); the warning on an action that needs one says so, and what is left is to find out when it will be done
- The same ticket of another tool held by two or more actions (`ticket_shared`, [ADR-0069](adr/0069-let-an-action-hold-the-tickets-of-another-tool.md))
- Actions in progress under resolved or archived problems, or under reached or dropped goals (`active_under_closed`)
- Actions in progress that were not chosen in their question, or that (or whose approach) wait for a question still open (`active_undecided`, [ADR-0091](adr/0091-count-what-moves-a-goal-and-what-needs-grounds-the-same-way-everywhere.md))
- Milestones whose capacity (`capacity`) minus the SP kept back (`reserve`) and what counts against it is negative (`over_capacity`). What counts is, for each goal, the larger of its budget and the user's SP in it, and the user's SP under no goal ([ADR-0073](adr/0073-read-a-milestone-in-two-rows-the-users-hands-and-the-teams.md)): a budget is a placeholder until actions are sized
- Milestones that keep back more than their capacity (`reserve_over_capacity`, an error), and those that keep SP back (`reserve`) but have no capacity to take it from (`reserve_without_capacity`)
- Problems with a cost of 0 (`zero_cost`): write `cost: none` when no time is lost that can be counted per week (ADR-0090)
- Items that still hold a word an export stops on (`forbidden_word`): the `forbid` words of the checks of an export, in what that export would hand out after narrowing. The build fails on them; the check and each write report them first
- `priority.md`, which is no longer read (`priority_unread`, once)
- Insights not linked to anything
- The number of insight links without a reason (`link_without_reason`)
- Groups in `include` or `exclude` of an export that no item has (a misspelling)
- Exports that narrow by groups without writing `body` (bodies may still contain what removed insights say)
- Medium and collection kinds not in the value list (shown on the screen as "Other", with the value as it is)
- The day of a session is not in `dates` of the collection
- Sources with `action` that are not record notes
- The first line of `chiken.yaml` points at the schema of an older chiken (`schema_outdated`. `chiken migrate` rewrites it)
- `##` headings that chiken does not read in the bodies of problems and of actions without details (because their contents are not shown on the screen)

### Questions (questions/)

```markdown
---
id: Q01
origin: ai
status: settled           # open (not decided yet) / settled (decided or found out) / dropped (no longer asked). Without it, open
problem: P02              # the parent. One of goal, problem or approach
chosen: [AP01]            # the options chosen (only on a settled question that was a choice. One or more)
statusQuo: Keep running DDL by hand   # keeping things as they are, as one of the options (optional. ADR-0090)
needs:                    # actions and questions to finish before deciding (optional)
  - {id: A003, kind: pre, reason: The study sets the longest wait the screens can bear}
groups: [private]
updated: 2026-01-12
---

# How to run DDL on large tables?

## Criteria (optional)        <!-- criteria -->
## Answer (optional)          <!-- answer -->
```

- A question is what has to be decided or found out to go on ([ADR-0053](adr/0053-hold-forks-as-questions-and-fold-alternatives-and-goal-uncertainties-into-them.md)). A choice (which way to take) has approaches or actions as its options; a question of fact (what is true) has none
- The link between a question and its options is written only on the option (`option` of the approach or action). Options are usually under the parent of the question; an option outside it is a warning, since a choice across problems is often a question one level up
- Settling a choice writes `chosen` and `status: settled`. The other options are not chosen: shown faded, their SP not added up, and not offered on the now scene. Their own status is not rewritten. An action under an approach that was not chosen is not chosen either
- While a question is open, its options cannot start (they wait on the now scene), and neither can the actions that list it in their `needs`, or whose approach lists it in its `needs` (ADR-0081). A question whose `needs` are done can be decided now
- A cycle through a question is an error: a question that needs an action waiting for it, directly, through its approach, or through other actions and questions
- Write what the options are compared by under Criteria, and what was decided or found out, with why, under Answer. A settled question with neither `chosen` nor an answer is warned (`answer_missing`). Insights that ground the decision are linked from `to` of the insight (ADR-0034)

## Format version

`format` of `chiken.yaml` is the version of the data folder format (18 now. Without it, it is taken as 0).

- After installing a version of chiken that changes the format, look at the files and lines that change with `chiken migrate --dry-run`, then move with `chiken migrate`. Migrations run one version at a time in order, take backups like other writes, and roll back if the check finds more errors
- An old version is an error in the check and is not exported until moved. A data folder of a newer version than chiken is not read and stops (upgrade chiken)
- From 0 to 1, writes the version, and moves `share: self` to `groups: [private]`, `org` of `chiken.yaml` to `rules.team`, and `audience` of exports to `exclude` and `rules`
- From 1 to 2, merges `day`, `time` and `date` of sources into `at` (the day number is turned into a date by `days` of the collection, and times get an offset), merges `days` of collections into `dates`, and turns `session` of problems into `found`. Notes that could not be moved are named, so write their `at` by hand
- From 2 to 3, aligns the field names with the canonical English words ([ADR-0027](adr/0027-name-the-data-fields-with-the-canonical-english-words.md)). Splits `sections` of `chiken.yaml` into problems (`problem`) and actions (`action`), and renames `check` of actions to `verify`, `done` to `until`, and `reason` to `why`. Renames `taken_at` of sources to `takenAt`, and moves `notes` (impressions) to impression insights (`kind: impression`, `author: self`). The words of the body headings do not change
- From 3 to 4, adds the goal and approach levels, the size of actions (`sp`, `hours`) and milestones ([ADR-0029](adr/0029-use-the-levels-goal-to-step-and-make-a-pbi-the-unit-to-start.md)). All added fields are optional, so only the version and `status: parked` of problems are rewritten. A parked problem becomes `open` (not written), as a problem not bundled into any goal
- From 4 to 5, makes the links of insights one form ([ADR-0034](adr/0034-make-insight-links-one-shape-that-links-any-model-with-a-reason.md)). Renames `problems` of insights to `to`, and moves `basis` of approaches and actions to `to` of the insights they point to (without a reason). The number of links does not change
- From 5 to 6, removes `up` and `down` of `priority.md` ([ADR-0035](adr/0035-work-out-priority-inputs-from-links-and-mark-strategy-sources.md)). What can be read from the order is worked out from the links. `role` of sources is an optional field, so nothing is rewritten for it
- From 6 to 7, allows the mark of a reason by AI (`by: ai`) on insight links ([ADR-0038](adr/0038-review-problems-through-insight-links-with-reasons-and-mark-ai-reasons.md)), and adds `archived` (archived) to the status of problems ([ADR-0039](adr/0039-close-and-reopen-problems-by-actions-and-edit-the-panel-in-place.md)). Both only add, so only the version is rewritten
- From 7 to 8, renames the default goal headings ([ADR-0049](adr/0049-call-a-goal-a-target-in-japanese-and-rename-the-goal-headings.md)). In goal notes, the `## ` lines that use the old default word of the `lang` of the data folder (in English "Still unknown", in Japanese both headings) are rewritten to the new default word. Headings whose word is set in `sections.goal` of `chiken.yaml` are left as they are, and the rest of the body does not change. Format 8 also allows `cover` on source notes ([ADR-0050](adr/0050-take-the-picture-of-a-source-when-ingesting-and-keep-it-in-the-data-folder.md)), which only adds
- From 8 to 9, holds forks as questions ([ADR-0053](adr/0053-hold-forks-as-questions-and-fold-alternatives-and-goal-uncertainties-into-them.md)). Either-one links (`alt` in `needs` of actions and approaches) that join items into a group (A–B and B–C make one) become one open question with all of them as options: its name is the reason of the first link, the other reasons go under Criteria, and its parent is the parent the items share, or else the parent of the item that held the first link. The uncertainties of a goal (the section under the old default word, or under `sections.goal.unknown`) become open questions under the goal, one per list item, or one for the whole text when it is not a list, with the words kept as they are. The section leaves the goal body and `sections.goal.unknown` leaves `chiken.yaml`. Format 9 also allows `color` on goal and problem notes ([ADR-0055](adr/0055-give-goals-and-problems-a-color-from-the-palette.md)) and `images` on source notes ([ADR-0054](adr/0054-keep-images-of-the-material-of-a-source-in-the-data-folder.md)), which only adds
- From 9 to 10, splits the language of the data from the language of the screen ([ADR-0056](adr/0056-split-the-language-of-the-data-from-the-language-of-the-screen.md)). Renames `lang` at the top of `chiken.yaml` to `writtenIn`, in place. The screen follows `writtenIn` when `lang` is not set, so nothing looks different. A folder without `lang` changes only its format. Notes do not change
- From 10 to 11, splits what an export shows from how it is checked ([ADR-0060](adr/0060-keep-texts-for-an-audience-next-to-the-texts-and-name-the-checks.md)). Renames `rules` of `chiken.yaml` to `checks` and `rules` of exports to `checks`, in place. The texts that were in a rule set move next to the texts they stand in for: `lead` to each export that pointed to it, `areaSum` to `sumFor.<name>` of the areas in `areas.md`, and `priorityText` to `for.<name>` in `priority.md`. What is left in the set are `replace`, `drop` and `forbid`. The exports look the same. A text with nowhere to go (a lead no export pointed to, an area not in `areas.md`, `priorityText` without `priority.md`, which was not shown) is named in the output
- From 11 to 12, lets actions hold the tickets of another tool they stand for (`tickets` of actions and of `chiken.yaml`, [ADR-0069](adr/0069-let-an-action-hold-the-tickets-of-another-tool.md)). Only the format is rewritten
- From 12 to 13, lets a milestone be read with what it returns, what it keeps back and whose hands do the work (`cost` of problems, `reserve` and `draft` of milestones, `hand` of actions, [ADR-0071](adr/0071-read-a-milestone-with-what-it-returns-what-it-keeps-back-and-whose-hands.md)). Only the format is rewritten, so that an older chiken does not read a draft as decided or team work as the user's
- From 13 to 14, reads a milestone in two rows, the user's hands and the team's (`teamCapacity` and `reserveNote` of milestones, `outsideCost` and `risk` of problems, `due` of actions, [ADR-0073](adr/0073-read-a-milestone-in-two-rows-the-users-hands-and-the-teams.md)), and drops what no decision uses ([ADR-0074](adr/0074-drop-what-no-decision-uses.md)): moves `hours` of actions into their body as a line, and removes `idea` and `doing` from goals (a goal without status is open). `priority.md` is no longer read and is left for the user to delete
- From 14 to 15, drops the hands of actions and the team room of milestones ([ADR-0076](adr/0076-count-your-hands-only.md)): an action with `hand: team` becomes the user's own and is kept otherwise as it is, and `teamCapacity` is removed from milestones
- From 15 to 16, lets problems, approaches and actions keep where they came from (`lineage`, [ADR-0084](adr/0084-keep-where-an-item-came-from-and-split-and-merge-problems.md)). Only the format is rewritten, so that an older chiken does not stop on the new field
- From 16 to 17, lets goals and approaches hold end conditions ("Done when") and actions and approaches say which they move (`serves`, [ADR-0085](adr/0085-hold-end-conditions-and-what-moves-them.md)), and titles the content of a change action "What to change" ([ADR-0086](adr/0086-title-the-content-of-an-action-by-its-kind.md)): the heading "What to verify" of change actions is renamed, and the text is kept
- From 17 to 18, calls the "done when" heading of goals, approaches and actions by the user's word in a folder written in Japanese ([ADR-0089](adr/0089-call-the-done-condition-and-the-role-by-the-users-words.md)): the old default heading word is renamed, unless `sections.<kind>.until` in `chiken.yaml` sets it. A folder written in English changes only its format. It also lets the cost of a problem be `none` and a question hold `statusQuo` ([ADR-0090](adr/0090-close-what-tending-goals-still-left-open.md)), so that an older chiken does not stop on them
- From 18 to 19, keeps the highest number given to each kind of numbered ID in `lastIds` of `chiken.yaml` ([ADR-0096](adr/0096-keep-the-highest-number-given-to-each-kind-of-id.md)): writes the highest number of the notes there now, so that a number removed later is not given again. Numbers removed before the migration are not known and can still come back once

## History

To go back, use, in this order, the backups in `.chiken/history/<date and time>/`, the version history of the tool syncing the data folder (git or similar), and the file recovery of the editor.

## Limits

- Text cannot be changed in an exported HTML file. Change text in an editor, and links in edit mode or with the CLI
- Venue photos are assigned to sessions by shooting time, so photos without a shooting time cannot be assigned
- The shooting times of photos are kept in `thumbs/shots.json`, and are not read again unless the file size or modification time changes. When only the shooting time is fixed without retaking the photo, removing `thumbs/` makes them read again
- While in 0.x, the shape of the data folder may change. When it does, an ADR and the migration steps are written, and `chiken check` finds the old shape and shows how to fix it
