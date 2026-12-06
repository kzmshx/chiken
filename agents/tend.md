---
about: when the user asks to tend a goal, or a goal has grown by addition - read it with all its texts, propose per item what to detail, split, merge, group, move, relink, settle or drop, show a table first, then write only what the user takes
---

# Tend a goal (chiken {{version}})

The general rules are in `chiken agents`. Read them first if you have not, especially "Levels" and "Rules to keep".

A map grows by addition: each session adds problems, actions and questions, and few are detailed, split, merged or relinked afterwards. Tending a goal is the repair: read everything under it, body by body, and put each item where it belongs. Tend one goal at a time.

You propose; the user decides. Never rewrite the name of an item with `origin: self`, nor a problem's "now", "concern" and "own view" sections: propose the change and let the user write it.

## When to tend

- The user asks to tend, tidy or review a goal
- `chiken check` warns `problem_wide` (a problem holds many actions directly; they may belong to separate concerns), `answer_missing` (a question was settled with nothing written under its answer), `settled_open_input` (a question was settled while an action it needs is still to do), `no_end_moved` (actions to do under a goal move none of its end conditions), `end_unmoved` (an end condition of a goal or approach nothing moves), `one_option` (an open choice with one option), `serves_outside` (an item moves an end condition of a goal or approach it is not under) or `active_undecided` (an action in progress that was not chosen in its question, or waits for a question still open: settle the question, or set the action back to idea). Name the goal these items are under and ask the user whether to tend it
- While doing other work, you find a goal grown by addition: many actions right under one problem, actions that repeat each other, bodies with only a name. Say so; do not start tending without the user

## 1. Read the goal with all its texts

- `chiken dump --goal <goal> --json --text`: the goal, the problems bound to it, their approaches, actions and questions, with every body section and the links among them. Add `--insights` when insights, merging them or their reasons are in question
- Read the bodies, not the names. A name tells what an item is called; the body tells why it is there, what it verifies and when it is done
- `chiken check --json` for the warnings on these items, and `chiken show <ID> --text` for an item whose links reach outside the goal (links to items outside it are not in the dump)
- Read the settled questions first, with their answers. An answer often decides more than its question: the end conditions of the goal, which actions it needs, where the work branches. Those decisions are what the rest of the table follows

## 2. Show a table first

One row per item that needs something, with what you propose and why in one line. Items that need nothing are not listed. Do not change anything yet.

- **detail**: the body lacks what the item needs. A goal without end conditions (a numbered "done when": `["goal", "set", "<goal>", "until", "1. …\n2. …"]`), or an action to do that moves none of them (`no_end_moved`: link it with `["link", "--from", "<action>", "--to", "<goal>#<n>", "--reason", …]`, or move it out of the goal); a problem with `cost`, `risk` or `outsideCost` but no "why it is a problem" (`no_why`: what was counted and how often, or what happened), or without the user's own view (ask the user; do not write it); an action without its content ("what to verify", or "what to change" for a change action) or "done when"; content under the heading of the other kind (`content_heading`: `chiken action set <action> verify "<text>"` writes it under the right heading and removes the other); an approach without "why it may work"; an open question without criteria; a choice with one option where keeping things as they are is the other way (write it: `["question", "set", "<question>", "statusQuo", "…"]`); a problem that loses no hours a week that can be counted (`["problem", "set", "<problem>", "cost", "none"]`, not 0). Propose the text, written as in `chiken agents write`. A "why it may work" that tells how the item was split or moved ("split from A012 on …"), or only what was done with it ("filed as a ticket", "put in a member's goals"), is history, not grounds: propose the grounds, and leave the history out of the body (the commands that split, merge, fold and promote keep it in `lineage`, shown by `chiken show`)
- **split**: one item holds several things. A problem whose actions fall into separate concerns (often the one `problem_wide` names): propose the new problems and which actions move to each. An action larger than 3 SP: follow `chiken agents size`
- **merge**: two items say the same thing. Propose which one stays. Two problems: merge the other into it (`problem merge`), which moves what is under and around it and keeps the merge in its lineage. Two actions: fold the other into its steps (`action fold`). Two approaches: move the actions, then `approach rm --into`. Two insights of the same source: `chiken insight merge <keep> <drop>`. The commands are in step 3
- **group**: two or more actions right under a problem share a way. Propose the approach (name and "why it may work") and the actions that go under it
- **move or unbind**: the item does not advance this goal's state. Propose the problem or goal it serves, or unbinding it from this goal. A problem bound only by an also link that the goal does not need is unbound, not deleted. An action whose also problem fits it better than its main parent moves there (`action set <action> problem <the also problem>`); the old parent can stay in also
- **lift**: an action named like its approach, whose "done when" is the end of the whole approach, is an umbrella, not a unit of work. Propose moving its end condition to the approach's "done when" and renaming the action to the first piece of work it stands for
- **relink**: the order is in the prose but not in the structure ("after A012", "once Q03 is decided"), or the prose points elsewhere ("moved to A132", "see P07"). Propose the link with its reason, or the move the prose describes
- **settle**: a question that is settled with nothing under its answer (`answer_missing`), or one whose answer is already written elsewhere (a done action's record, a note). Propose the answer text, or the options to mark as chosen
- **drop**: an idea no longer meant (overtaken, done another way, out of the goal). Propose dropping it; the user decides
- **branch**: an answer or the prose names a fork the map does not show ("if it ships in Q1 … if in Q2 …"). Propose a question for the fork, with the actions that wait for it

Order the rows by what unblocks the most: splits and moves first (they decide where the rest goes), then groups, merges and relinks, then details, settles and drops.

## 3. Write only what the user takes

Write the rows the user takes as commands, one per line, in a file, and check it with `chiken apply <file> --dry-run` first. Name what a row creates with `"as"` and use it in later rows (`chiken agents`, "Changing data").

- detail: `["<kind>", "set", "<ID>", "<section>", "…"]` rewrites a whole section of the body (goal: state, until; problem: why; approach: why, until; action: verify, until, why, steps; question: criteria, answer; a problem's now, concern and own are the user's on an owner's problem). Fields go the same way (`["problem", "set", "<problem>", "cost", "none"]`, `["question", "set", "<question>", "statusQuo", "…"]`). Read the section first with `chiken show <ID> --text` and write it whole
- split a problem: `["problem", "split", "<problem>", "--name", …, "--now", …, "--origin", "ai", "--actions", "<action>,…", "--approaches", "<approach>,…", "--questions", "<question>,…", "--links", "<problem>,…", "--goals", "<goal>=<reason>,…", "--cost", …]`. The new problem takes the goals of the problem with their reasons unless `--goals` narrows them (`<goal>=<reason>` gives the new problem a reason of its own; `""` binds none: the concern does not serve this goal) and its area unless `--area` gives another; `--cost`, `--outside-cost` and `--risk` are written on it as on `problem add`. It records where it came from, and takes the problem links named in `--links` and the insight links named in `--insight-links`. Look at the insight links of the problem with `chiken insight ls --to <problem>` and name the ones that belong to the new concern
- merge: `["problem", "merge", "<problem>", "--into", "<problem that stays>"]` moves everything under and around it and appends its body (if either problem is the user's, `origin: self`, it stops without `--force`: add it only on the row the user took); `["action", "fold", "<action>", "--into", "<action that stays>"]` folds an action into the steps of another; `["approach", "rm", "<approach>", "--into", "<approach that stays>"]` once its actions are moved; `["insight", "merge", "<keep>", "<drop>"]`
- group: `["approach", "add", "--name", …, "--problem", "<problem>", "--why", …, "--origin", "ai"]`, then `["action", "set", "<action>", "approach", "<approach>"]` for each action (setting the approach removes the problem as the main parent)
- move or unbind: `["action", "set", "<action>", "problem", "<problem>"]`, `["link", "--from", "<goal>", "--to", "<problem>", "--reason", …]`, `["unlink", "--from", "<goal>", "--to", "<problem>"]`
- relink: `["link", "--from", "<earlier>", "--to", "<later>", "--kind", "pre", "--reason", …]`
- settle: `["question", "set", "<question>", "answer", "…"]`, then `["question", "set", "<question>", "status", "settled"]` (settling stops without an answer), or `["question", "set", "<question>", "chosen", "<option>,…"]` for a choice. For `settled_open_input`, unlink the input the decision did without
- lift: `["approach", "set", "<approach>", "until", "1. …"]`, `["link", "--from", "<action>", "--to", "<approach>#<n>"]` for each action under it, then `["action", "rename", "<action>", "…"]` (an owner-named action needs the user)
- branch: `["question", "add", "--name", …, "--goal", "<goal>", "--origin", "ai"]`, then `["link", "--from", "<question>", "--to", "<action>", "--reason", …]` for each action that waits
- drop: `["action", "set", "<action>", "status", "dropped"]`, `["question", "set", "<question>", "status", "dropped"]`. Only the user closes a problem (`chiken problem set <problem> status archived`)

New problems, approaches and actions you propose get `--origin ai`. A reason you write for an insight link gets `--by ai`. If a removal stops with `link_dropped`, show the listed links to the user; do not add `--force` on your own.

## 4. Report

Show `chiken dump --goal <goal>` (the tree) before and after, and `chiken check`: `problem_wide`, `answer_missing` and `settled_open_input` on the items you tended should be gone. Then `chiken show <goal> --gaps` for what is still missing. List what the user left open (rows not taken, sections only the user can write).
