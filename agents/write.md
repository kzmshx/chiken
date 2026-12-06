---
about: how to write each kind of item - names, body sections, insights, reasons and source notes - before you add or change them
---

# How to write each item (chiken {{version}})

The general rules are in `chiken agents`. Read them first if you have not.

These rules are for what you write. Names and sections with `origin: self` and insights with `author: self` are the user's own words: do not rewrite them to fit these rules. When the user edits what you proposed, write their words as they are.

## For everything

- Write in the language of the data folder (`writtenIn` in `chiken.yaml`; `ja` when not set. `lang` is only the language of the screen). In Japanese, use the plain form (the da / de-aru style), not the polite form (desu / masu)
- One item says one thing. If you find two, make two items
- Keep ticket numbers, internal abbreviations and IDs out of names. Put them in the body or the insight text, where they can be explained
- Say what you know as it is. Do not add evaluation words (important, simple, powerful) that a reader cannot check
- Body headings are the words chiken reads ("Answer", or what `sections` in `chiken.yaml` sets), alone. A note on a heading (a date, whose reading it is) goes in the first line of the text under it; a heading with a note is not read and its text does not show

## Goals

- Name: the state that will be true once it is reached, in one sentence ("Web engineers release schema changes without incidents", "Vulnerability notices reach only the owners they affect"). Not an activity ("Improve releases")
- Target state (`state`): how the user will see that the state holds
- Done when (`until`): the end conditions, as a numbered list (`1. …`). Each one is a state that can be checked, not an activity. Do not renumber them once actions point to them (`G04#1`)
- What is not decided yet is not written in the goal. Each becomes a question under it (Questions)

## Problems

- Name: the trouble as it is now, stated as a state ("No one owns the tables", "DDL on busy tables causes lock failures"). Leave out the solution and wishes ("We should…", "Want to…")
- Now (`now`): facts that can be observed, one per line
- Why it is a problem (`why`): what it costs or blocks, and for whom. When the problem has `cost`, its grounds go here (what was counted and how often). When it loses no time that can be counted per week, write `cost none` (`chiken problem set <problem> cost none`), not 0, and say here what it costs instead (`risk`, `outsideCost`, or what it blocks). Rewrite it with `chiken problem set <problem> why "…"` (every section is written the same way: `chiken <kind> set <ID> <section> "…"`)

## Approaches

- Name: the way that should move the problem, as a hypothesis in one sentence ("Run DDL with short waits and retries")
- Why it may work (`why`): the insights it rests on, and why you expect it to work
- Done when (`until`): when the approach is over, as numbered end conditions, which the actions under it move. Write the end here, not in an action named like the approach
- Which end conditions of its goal it moves: `chiken link --from <approach> --to <goal>#<n> --reason "…"`
- When every action under an approach waits for the same question, write the wait once on the approach: `chiken link --from <question> --to <approach> --reason "…"`. Its actions then wait as if each listed it. Keep it on the action when only that action needs the answer (see Actions below)

## Questions

- Name: what has to be decided or found out, as a question ending in a question mark ("Where should DDL run?", "Does the reader lose its connection during a long ALTER?"). One question. A choice names what is chosen, not the options
- Criteria (`criteria`): what the options are compared by, one per line. Leave it out for a question of fact
- Answer (`answer`): what was decided or found out, and why, written when it is settled. For a choice, the options taken also go in `chosen`
- Status quo (`statusQuo`, a field): when keeping things as they are is one of the ways, write what staying as is means ("Keep running DDL by hand"). It counts as an option, so one option and the status quo make a choice
- Put the question where the fork is: under the problem when the options move one problem, under the goal when they span problems, under the approach when it is a choice inside one way

## Actions

- Name: one piece of work that can be started, ending in a verb ("Measure where the time of one release goes", "Try one screen on the new front end"). One target. Up to about 40 characters in Japanese or 12 words in English. If it holds two pieces of work, split it (`chiken agents size`)
- Content (`verify`): one section whose heading follows the kind. For study and try, "What to verify": the question the action answers. For change, "What to change": what is changed, not a question ("The DDL job and its lock settings"). `action set <A> verify|change …` writes it under the heading of the kind
- Done when (`until`): a state someone else can see
- Why it may work (`why`, only directly under a problem): as for approaches
- Its role, the end condition of its approach or goal it moves, is a link, not a section: `chiken link --from <action> --to <approach or goal>#<n> --reason "…"`. The reason says how it moves the condition
- Size: 1, 2 or 3 SP. There is no 0.5: a piece smaller than 1 SP (one lookup, a one-line fix) goes into one action with nearby work of the same problem, as its steps. Listed apart, each is counted as 1 SP and the milestone looks heavier than the work (`chiken agents size`)
- Where it came from (split off, folded, promoted) is kept by the commands in `lineage`. Do not write it in any section, nor who else takes over part of the work: that is the role of the other action
- An action that cannot start until a question is settled waits for it: `chiken link --from <question> --to <action> --reason "…"` writes the question into its `needs`. The reason says what the action needs from the answer ("The retries depend on how short the waits can be"). Use it when the action is done whichever way the question goes. When the action is one of the ways the question chooses between, make it an option instead (`chiken action set <action> option <question>`); do both only if it is an option of one question and waits for another

## Insights

- One insight is one fact or one impression. Do not put a fact and an impression in the same insight (`--kind fact|impression`)
- Write it so that it reads on its own, without the source: who or what, where, and what happened
- Up to about 120 characters in Japanese or 40 words in English. If it is longer, it probably says two things: split it
- What is not decided yet, what to do next and your own proposals are not insights. Show them to the user as candidate problems or actions
- Put the situation it held in (scale, team shape, tools) in `--scope` and where it is in the source (slide number, video time, section) in `--cite`, not in the text

## Reasons

A reason goes on the link from an insight to what it supports (`chiken tag … --reason`), and on the link from a goal to a problem (`chiken link --from <goal> --to <problem> --reason`).

When an insight is grounds for one end condition of a goal or approach rather than for the whole of it, link it to the condition (`chiken tag <source>#<n> G04#3 --reason …`). It still counts among the grounds of the goal, and the condition lists it under what moves it.

- One line. Say what the insight tells us about this item (what it shows, or what it lets us try), or why the problem stands in the way of the goal
- Not a summary of the insight. If the reason only repeats the insight, leave it out and let the user decide

## Source notes

Follow the "Source notes" section of data-layout.md for the fields.

- `sum` (summary): 1 to 2 sentences that state objectively what the source is about. Write it for memos (research and so on) too. Used in lists and reports. In the detail of a source without a body, it is shown together with the key points as the summary
- `points` (key points): required for every source that has a link. 4 to 6 lines, one fact per line. Keep each line short (about 55 characters in Japanese, about 15 to 20 words in English). Order them as main claim, then mechanism, then numbers. Write only what the material says. Do not mix in evaluation or how it applies to the user. Used in lists and reports. Not shown in the detail of a source that has a body
- `take` (takeaway): only when the user has their own notes. In 1 to 2 sentences, across the insights, state what this source meant to the user. Do not list the insights again. When you quote the user, quote their words verbatim, in the language they wrote them, and keep them apart from your own sentences
- Body: shown as is in the notes tab of the source detail (ADR-0021). Write what you learned from the materials and what you researched, under separate headings. For a source without a link (a study group with no materials, for example), the body is the memo itself. The title line is not shown on screen, so do not repeat the title, date and speakers in the first paragraph
