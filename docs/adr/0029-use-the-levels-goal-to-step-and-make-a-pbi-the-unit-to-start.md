---
status: accepted
date: 2026-12-02
components:
  - domain
  - store
  - cli
  - export
  - problems
  - panel
---

# Use the levels Goal to Step and make a PBI the unit to start

This goes into format 4. The shape of the data and the names of the commands are written in "Data shape and commands" below.

## Context and problem

chiken had only two levels: problems and actions. There was no measure for the size of an action either, and in the author's data folder, sub-steps that took a few hours sat on the same level as plans that took a whole quarter. When 99 actions were fitted to three sizes of about 4h, 8h and 16h, 55 fitted and 41 were larger.

- **The current rules cannot tell them apart** : every action had "what to verify" and "done when". Having these two was no measure for evening out the size
- **It is not a list of units that can be started** : 96 of the 99 were still ideas, and the map had become a place to keep ideas for moves
- **It does not connect to the way work is done** : in the author's work, effort (SP) is allocated to goals each quarter, and PBIs (1 to 3 SP) are set and started within them. Without a level for goals, neither the outlook for the quarter nor which PBI served which goal was on the map

## Decision

Make the levels Goal → Problem → Approach → Action → Step. Goals and approaches are placed only when there is a need to bundle.

| Level | Term (key in `terms.ts`) | What it is | Size and count |
| :- | :- | :- | :- |
| Goal | `goal` | The next state, placed when deciding what to start, that bundles some problems. Not the ultimate ideal | Fewer than problems |
| Problem | `problem` | A problem as it is felt now, put into words as is | Any number |
| Approach | `approach` | A way that should move a problem forward. Held as a hypothesis and tested by the results of the actions under it | The sum of the SP of the actions under it |
| Action | `action` | A unit that can be started (a PBI) | 1 SP (about 4h), 2 SP (about 8h), 3 SP (about 16h) |
| Step | `step` | The "Steps" of an action body. Its progress is tracked in the tool that holds work tasks | Varies |

- **An action is a unit that can be started** : it can be started today (its prerequisites are done and no unanswered question remains), it fits in one PBI, its first move can be written, and its result can be written in one record. One over 3 SP is split. One under 1 SP whose result is not the basis of anything else is folded into the steps of another action
- **Goals are not drawn per problem** : many problems share one target state. A goal is drawn only when deciding what to start, and is not drawn out in full ("still unknown" may be written). A problem that no goal bundles stays as a problem as it is felt
- **A goal is either improve or keep** : an action with no problem in between can be placed only under a keep goal. This is allowed only when the trigger is set from outside (a deadline, a request, a fixed allocation) and no reason is needed to choose what to do
- **An approach is placed when two or more PBIs share the same hypothesis** : the actions under it are 0 (offered as an option but not split yet) or 2 or more. Both flows are allowed: raising an action over 3 SP and splitting it, and drawing options for a way from a problem. Approaches can also be linked to each other with "either one"
- **One main parent, the others "also"** : every level has exactly one main parent, and following main parents gives a tree. The sum of SP and the nesting on the screen follow this tree. Other parents are linked with an "also" line, and their SP is not added (the current shape of `problem` and `also` of an action is extended to every level)

| Level | Main parent | "Also" |
| :- | :- | :- |
| Action | Approach, Problem or Goal (keep goals only) | Other problems |
| Approach | Problem only | Other problems |
| Problem | Goal (optional) | Other goals |
| Goal | None | None |

- **The link from a problem to a goal is written on the problem side with a reason** : the reason is "why this stands in the way of this goal", and it differs for each pair of problem and goal. The "Why it is a problem" of the problem body stays as the basis of a problem that no goal bundles
- **Only actions hold numbers** : the estimate `sp` and the hours spent `hours`. Levels above look at the values added up along the tree of main parents
- **A quarter is a milestone** : actions hold `milestone`, and the list (IDs and periods) is in `chiken.yaml`. A goal holds a budget per milestone (`budget`), compared with the sum of the SP of the actions in that milestone
- **Status is written only for what a person decides** :
    - **Actions** : as now (`idea`, `doing`, `done`, `dropped`)
    - **Goals** : the same words as actions
    - **Problems** : two values, `open` and `resolved`, which say only whether the problem is still felt, and `parked` is removed (amends ADR-0015). The Japanese display name is the word for "resolved" (`problemStatus.resolved` in the catalog)
    - **Approaches** : no status is written. It is decided from the actions under it
- **The check reports mismatches** : it warns when there is an action in progress under a resolved problem or under an achieved or dropped goal, when the budget allocations of goals exceed the capacity of a milestone, and when an approach has only one action under it. Size warnings are reported only for actions that have a milestone
- **The screen switches by scene** : four scenes: plan (the `budget` of each goal and the SP of the candidates), now (what can start now, in progress, done without a record), map (nested frames and "also" lines, with content that changes with the zoom) and library (sources and insights)

### Data shape and commands

The source of truth for the shape is [data-layout.md](../data-layout.md) and `schema/`. Here are the choices made when building it.

- **IDs and folders** : goals are `G01` (`goals/`) and approaches are `AP01` (`approaches/`). Only `levelOf` in `schema/tree.ts` gets the level from an ID, not the first letter (because `AP` and `A` overlap)
- **How the main parent is written** : an action writes exactly one of `problem`, `approach` and `goal`. They are not merged into one `parent`. Merging them would need a migration that rewrites every `problem` of existing actions, and reading the YAML would not tell what it points to. Writing one with `action set` removes the other two
- **The main goal of a problem** : the first of `goals: [{id, reason}]` is the main one, and no marker field is added. Link with `link --from <goal> --to <problem> --reason … [--main]`, and `--main` puts it first
- **Between approaches** : held with the same `needs` (`pre`, `alt`) as actions
- **The goal body** : "Target state" (`state`) and "Still unknown" (`unknown`). Links to outside documents are written in the body, and no field is added
- **Reading the tree** : four functions are in `schema/tree.ts` and shared by the check, the report and the screen: follow main parents, add up SP and hours, decide the status of an approach, and decide the current milestone
- **The current milestone** : the one that contains today. If none, the next one to start (to plan before the quarter)
- **Capacity and budget** : a milestone holds the cap of SP that can be used in the period (`capacity`). The budget of a goal (`budget`) is the amount intended for that goal (a plan), taken from the capacity. A budget is not an estimate of what reaching the goal needs, so the status of a goal does not depend on its budget or milestones, and the points spent on a goal are seen as the sum of the actions under it. A goal with no budget written is not allocated anything. The check reports only when the total of allocations exceeds the capacity. `no_budget`, which reported "a goal in progress has no budget for the current quarter", was removed so that not allocating can be chosen (2026-12-02)
- **Commands** : `add`, `ls`, `set`, `rename` and `rm` of `goal` and `approach`. `add` of actions takes `--approach`, `--goal`, `--sp` and `--milestone`. The `budget` of a goal is written with `goal set G01 budget 2027Q1:12`
- **The raise command** : `action promote <action> [--name …]`. A new approach takes over the name, why it may work, the basis and the problem, and the original action becomes the first PBI, keeping its ID, status, links and records. The original action is not removed because the `action` of records and `needs` point to the original ID. Splitting is not its own command and is done with `action add --approach` (the number, names and sizes of the parts are for a person to decide, and packing them into the arguments of one command would make its shape heavy)
- **The fold command** : `action fold <action> --into <action>`. The body is copied into the "Steps" section of the target under a sub-heading of the name and the original ID (`### <name> (<original ID>)`), without dropping text or diagrams. The basis, `needs`, the `action` of records and wiki links move to the target, and links that would now point to itself are removed. Folding an action with `origin: self` needs `--force`
- **Instructions for AI** : `chiken agents size`. Under a goal decided to be started, it shows a table of keep, split, fold and raise to a goal, and only the rows the user takes are run with `apply`
- **JSON version** : raised to 3, because `problem` of an action is no longer required
- **Check codes** : `parent_count` and `keep_only` (errors), `approach_one_action`, `no_sp`, `active_under_closed` and `over_capacity` (warnings)

## Options considered

- **Make an action "a unit closed by one pair of what to verify and done when"** : not taken. Every action already meets it, and it cannot even out the size
- **Represent a plan with an umbrella action, or with actions hanging from it through `needs`** : not taken. It stretches actions to the size of a plan
- **Bundle plans with `groups`** : not taken. `groups` decides what is shown, and appears as badges in exports for an organization
- **Write a target state per problem** : not taken. A target state cannot be drawn out in full for every problem, and problems and target states are many to one
- **Treat a goal as a problem** : not taken. A goal bundles problems, and some goals are not troubles (renewing a contract, for example)
- **Keep target states only outside chiken** : not taken. The insights behind the choice of moves drop off the map, and the outlook for the quarter cannot be shown
- **Do not bundle the split PBIs, or lower them to small problems** : not taken. Without bundling, why it may work and the basis are scattered over the PBIs. Lowering them to problems means rewriting ways as obstacles, which becomes made-up writing
- **Use the words Ideal, Solution or Hypothesis** : not taken. Ideal reads as an ideal drawn out in full. Solution does not fit "study" actions or candidate branches. Hypothesis is confused with other things that are hypotheses too, such as "what to verify" of an action. The closest way of thinking is Toyota Kata (set the next target condition, and explore beyond the knowledge threshold by experiment)

## Consequences

- The unit that can be started is decided by size, and the outlook for the quarter (`budget` and the sum of SP) and looking back (`hours`) can be done on the map
- Two levels are added. The data format, the migration, the commands, the screen and the instructions for AI grow. Both are levels placed only when needed, but if the line is not kept, they get put over everything and become heavy
- Choosing one main parent is a decision every time. When in doubt, choose by "where do I want to count the SP of that quarter"
- Goals and budgets are held both in the author's goal documents and in chiken. chiken holds only the name, a link to the document and `budget`
- Existing data can be moved just by raising the format version (every added field is optional). Sizes are evened out only under a goal decided to be started. The commands for that (raise an action to an approach and split it, fold it into the steps of another action) are added
