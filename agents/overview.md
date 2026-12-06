---
about: what chiken is, how to call the CLI, how to change data, what to protect, and the list of topics
---

# Guide for AI agents working with chiken (chiken {{version}})

chiken is a CLI. It keeps insights, problems and actions in a folder of Markdown files (the data folder) and exports how they connect as one HTML file. This guide matches chiken {{version}}, the version that is running now.

- Structure of the data folder: [data-layout.md](https://github.com/kzmshx/chiken/blob/v{{version}}/docs/data-layout.md)
- Meaning of terms: [glossary.md](https://github.com/kzmshx/chiken/blob/v{{version}}/docs/glossary.md)

If this guide and data-layout.md disagree, follow data-layout.md.

## Topics

`chiken agents <topic>` prints the guide for that topic.

{{topics}}

## Calling the CLI

- If the data folder's `AGENTS.md` or the rules of the open project say how to call the CLI, follow them
- The data folder is found in this order: `--folder <folder>`, the environment variable `CHIKEN_FOLDER`, then the nearest `chiken.yaml` from the current folder upward. If none is found, ask the user
- `chiken help` lists the commands. `chiken <noun> <verb> --help` shows usage and examples
- Read results with `--json`. Every command returns `{version, ok, data, error: {code, message}, check}`. Decide by `ok` and `error.code` (`not_found`, `rolled_back` and so on), not by the text of `message`
- A command that changes data returns in `check.findings` only the warnings that the change added. A warning `forbidden_word` means an export of the data folder stops on a word you wrote (a forbid word of its checks, such as a private term): rewrite that text, or the build fails
- If the data folder's format is old, `chiken check` stops. Show the user `chiken migrate --dry-run` first, then run `chiken migrate`
- If `chiken check` warns `schema_outdated`, the first line of `chiken.yaml` points editors at the schema of an older chiken. `chiken migrate` rewrites only that line when the format is current

## Levels

A data folder holds up to five levels: goal → problem → approach → action → step (ADR-0029). Goals and approaches are placed only when they are needed.

- **Goal** (`G01`): the next state that several problems are bound to. It is drawn when the user decides what to start, not for every problem. `improve` closes a gap with today, `keep` holds a good state
- **Problem** (`P01`): a concern as the user sees it now. Bind it to goals with `chiken link --from <goal> --to <problem> --reason <why it stands in the way of the goal>`. Its status is `open`, `resolved` (the concern is gone: solved, or the situation changed) or `archived` (no longer followed as a problem, whether or not the concern remains: merged into another problem, not a problem after all, or decided not to pursue). Only the user closes or reopens a problem
- **Approach** (`AP01`): a way that should move a problem forward, held as a hypothesis. Use one only when 2 or more actions share it. Its status comes from its actions
- **Action** (`A001`): a unit the user can start, one PBI of 1, 2 or 3 SP (about 4, 8 or 16 hours). Split anything larger. Steps are the "steps" section of its body
- **Question** (`Q01`, ADR-0053): what has to be decided or found out to go on, under a goal, a problem or an approach. Not a level: it holds no SP. A choice has approaches or actions as its options (`chiken action set <action> option <question>`, the same for approaches); a question of fact has none. What has to be finished before deciding: `chiken link --from <action or question> --to <question> --reason …`. An action that cannot start until a question is settled waits for it: `chiken link --from <question> --to <action> --reason …` (ADR-0081). Settle a choice with `chiken question set <question> chosen <option>,…` (the other options are then not chosen: their SP no longer adds up and they are not offered to start) and a fact with `chiken question set <question> status settled`, writing the answer in the body. Alternatives are always options of a question, never links between actions
- Every item has one main parent: an action has one of `problem`, `approach` or `goal` (a `keep` goal only, for work with no problem that comes from outside, such as a renewal), an approach has a `problem`, a problem's first goal is its main goal. Other parents are "also" links. SP and hours add up along the main parents only. If unsure which parent is main, ask where the user wants to count the SP of that milestone
- When the user decides what to start under a goal, size its actions with `chiken agents size` (split large actions through an approach with `chiken action promote`, fold small ones with `chiken action fold`)
- Sizes and milestones: `chiken action set <action> sp 2`, `chiken action set <action> milestone 2027Q1` (add milestones with `chiken milestone add --id 2027Q1 --start 2027-01-01 --end 2027-03-31`; `chiken milestone ls` shows each one's SP and the goals' budgets), `chiken goal set <goal> budget 2027Q1:12`. A milestone may have a capacity (the SP the user can use in it, `chiken milestone set 2027Q1 capacity 36`); goal budgets are a plan taken from it, not what a goal needs to be achieved, and a goal without a budget takes nothing. A goal's status never follows its points: it stays in progress until the user says it is achieved. `chiken milestone ls` shows the capacity, the allocations and what remains
- Planning a quarter (ADR-0071, ADR-0073): keep SP back for interrupts not known yet with `chiken milestone set 2027Q1 reserve 7` and say what for with `chiken milestone set 2027Q1 reserveNote "…"` (interrupts already known are actions, under a keep goal). While laying out a quarter the user has not taken yet, mark it `chiken milestone set 2027Q1 draft true`; the user takes it by setting `draft false`, never you. chiken counts your hands only (ADR-0076): every action is the user's, and work the user leaves to others is not kept in chiken. Write the hours a week the team loses to a problem with `chiken problem set <problem> cost 8-20` (a number or a range; a wave dash or a tilde, as in `3~9`, reads the same as the hyphen) and its grounds (what was counted, how often) in the "why it is a problem" section with `chiken problem set <problem> why "…"` (it rewrites the whole section; `--why` of `problem add` writes it when adding); leave it out when the problem loses no time that can be counted per week, rather than writing 0 (the check warns `zero_cost`); a problem with `risk` or `outsideCost` and no `cost` is not listed as not filled in (`noCost`). Hours people outside the team lose go in `outsideCost` (same form), never added to `cost`; how bad the incidents a problem lets happen are goes in `risk` (`high`, `medium` or `low`, with what happened and how often in the same section). An action the user expects done before the next milestone starts gets `chiken action set <action> due 2027-01-20`. Hours spent are not kept in chiken: they live in the tracker. Past interrupts live in the tracker: read them there and show them to the user. `milestone ls` and `shape --milestone` list the actions left in earlier milestones (carry-over): ask the user whether to move them

## Changing data

- Use the CLI to assign IDs, create note skeletons, add insights and link things. Do not edit IDs or links in frontmatter by hand. If you edit by hand, run `chiken check`
- The CLI checks the data folder after each change and rolls the change back if it added errors. With `--dry-run`, it only shows the files and lines that would change
- A change that would drop links other items hold to an item it removes (insight links, the order between actions, goal links and so on) is rolled back too, listing each link with its reason (`link_dropped` in `check.findings`). Do not add `--force` on your own: show the list to the user. `rm --into <ID>` moves the insight links to another item with their reasons; `--force` drops what is listed
- For comma-separated fields (`also`, `groups`), add `--add` to add a value and `--remove` to remove one (`chiken action set <action> also <problem> --add`). Without them, the value is replaced
- For many changes, write one command per line as JSON in a file. Check it with `chiken apply <file> --dry-run`, then run `chiken apply <file>`. It runs as one transaction. If any step fails, everything is rolled back. The created IDs are listed in the result (`data.results` with `--json`, the same shape with `--dry-run`). Do not guess numbers: to use an ID made in the same file, name it on the entry that makes it with `"as": "$goal"` (`{"cmd": "goal add", "flags": {…}, "as": "$goal"}`) and write `$goal` in the later entries (`{"cmd": "action add", "flags": {"goal": "$goal", …}}`); it is replaced by the ID made

## Rules to keep

- Before you write names, body sections, insights or reasons, read `chiken agents write`. It says how to write each item
- **Do not add new goals, problems, approaches, actions or questions on your own** : show them to the user as candidates and add only the ones they accept. If the user leaves a scope to you, list what you added in your report. A goal is the user's own words; an AI draft has `origin: ai` until the user takes it
- `--origin` is required for `chiken goal add`, `chiken problem add`, `chiken approach add`, `chiken action add` and `chiken question add`. Use `self` for what the user raised and `ai` for what the AI raised
- For goals, problems, approaches, actions and questions with `origin: self`, the name is the user's own words, and so are a problem's sections for the current state, concerns and own view (`sections.problem.now`, `concern`, `own`; their words follow `writtenIn`, and `sections` in `chiken.yaml` can rename them). Do not rewrite them, in whatever language the user wrote them
- An insight with `author: self` must come only from the user's own notes
- Do not remove the `private` group or delete forbidden words just to let an export for others pass. Do not send exports or zips anywhere unless the user asks
- If chiken itself gets in the way (a bug, a missing feature, unclear docs), follow `chiken agents feedback`. Never file an issue without the user's explicit agreement, and never put the contents of the data folder in it

## Common commands

- Check: `chiken check`
- To see what is missing around one goal (open problems with no action, actions without grounds, SP or milestone, done actions with nothing after them, open questions), read `chiken show <goal> --gaps --json`. It is narrower than `shape`
- To grasp the whole map, do not open the screen (`chiken serve`, an exported HTML) or read the files one by one: read `chiken dump --json` (every goal, problem, approach, action and question with their fields, and every link; `--insights` adds sources and insights, `--text` the texts of the body). Open single items with `chiken show` only to look closer. The JSON is `{version, ok, data}`; `data.items` holds one array per kind (`goals`, `problems`, `approaches`, `actions`, `questions`), and `data.links` holds every link once as `{type, from, to, kind, reason}` (an action's needs are links of type `action` whose `to` is the action), with `data.milestones` and `data.areas` beside them. Each milestone in `data.milestones` carries its ledger, the same object as `chiken milestone ls --json` (capacity, reserve, budgets, used, remaining, the goals with SP, budget, returns and noCost, team, carry-over), so there is no need to call `milestone ls` as well. A question gives its parent once, as `parent: {type, id}`
- When planning a milestone, read `chiken shape --milestone <milestone> --json` first: whether it is a draft, the actions left in earlier milestones (carry-over) and those of them expected done before it starts (`ending`), goals over budget, ideas held back and by what, actions without SP, problems with no goal, actions of 3 SP, the chains of prerequisites not done with their depth, and pre links another chain already makes. It also lists goals budgeted more than the SP of the actions of the user (`budgetOverSp`: ask whether the budget is still needed). The ledger in `milestone ls --json` and `dump --json` counts, for each goal, the larger of its budget and its SP against the capacity (`used`), what each goal's returns wait on (`waitsOn`: open questions) and carry-over expected done before the milestone (`ending`) and open questions with no input under goals with SP in the milestone (`openQuestions`: SP is planned while the way is undecided and nothing is set to decide it). Names changed in 0.31.0 (ADR-0074): the sum of the budgets of goals is `budgets` (was `allocated`), and the problems of a goal without `cost` are `noCost` (was `unpriced`); a goal's `status` is only `done` or `dropped` (open when absent) and actions have no `hours`. A deep chain or a redundant link is material to review with the user, not an error: do not remove links on your own
- When an action stands for a ticket in another tool (a Backlog PBI such as `INF-5768`), write its key in `tickets` (`chiken action set <action> tickets INF-5768 --add`). chiken keeps only the key: read the status from that tool. To go from a ticket to the map, `chiken show INF-5768` lists the actions that hold it, and `chiken check` warns when two actions hold the same ticket (`ticket_shared`)
- List problems: `chiken problem ls --json`. Show one: `chiken show <ID> --json`. Show the insights linked to it: `chiken show <ID> --insights`
- Export to HTML: `chiken build`. Open it in the browser: `chiken serve` (edit from the screen; add `--view` to only look)
- Change an action's status: `chiken action set <action> status doing` (`idea`, `doing`, `done`, `dropped`)
- Link problems to problems, approaches to approaches, actions to actions, or sources to sources: `chiken link --from <earlier> --to <later> --kind … --reason …`. Bind a problem to a goal: `chiken link --from <goal> --to <problem> --reason …`. Between actions (and between approaches) the only kind is `pre`; `ease` is for problems, and alternatives are options of a question. To change the kind or the reason of a link, run `chiken link` again on the same two items: it rewrites the link, so do not unlink first
- List questions: `chiken question ls --json`. Add one: `chiken question add --name … --problem <problem> --origin …`
- Link an insight to what it supports: `chiken tag <source>#<n> <goal|problem|approach|action|question…> [--reason …]`. The meaning follows the target: a reason to aim for a goal, a clue for a problem, grounds for an approach, action or question. Unlink with `chiken untag`. When adding an item, `--grounds <source>#<n>=<reason>,…` links insights to it with their reasons in the same write (a reason written for an item with `--origin ai` is marked as by AI)
