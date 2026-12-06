---
about: when the user asks to tend a goal, or a goal has grown by addition - read it with all its texts, propose per item what to detail, split, merge, group, move, relink, settle or drop, show a table first, then write only what the user takes
---

# Tend a goal (chiken {{version}})

The general rules are in `chiken agents`. Read them first if you have not, especially "Levels" and "Rules to keep".

A map grows by addition: each session adds problems, actions and questions, and few are detailed, split, merged or relinked afterwards. Tending a goal is the repair: read everything under it, body by body, and put each item where it belongs. Tend one goal at a time.

You propose; the user decides. Never rewrite the name of an item with `origin: self`, nor a problem's "now", "concern" and "own view" sections: propose the change and let the user write it.

## When to tend

- The user asks to tend, tidy or review a goal
- `chiken check` warns `problem_wide` (a problem holds many actions directly; they may belong to separate concerns) or `answer_missing` (a question was settled with nothing written under its answer). Name the goal these items are under and ask the user whether to tend it
- While doing other work, you find a goal grown by addition: many actions right under one problem, actions that repeat each other, bodies with only a name. Say so; do not start tending without the user

## 1. Read the goal with all its texts

- `chiken dump --goal <goal> --json --text`: the goal, the problems bound to it, their approaches, actions and questions, with every body section and the links among them. Add `--insights` when insights, merging them or their reasons are in question
- Read the bodies, not the names. A name tells what an item is called; the body tells why it is there, what it verifies and when it is done
- `chiken check --json` for the warnings on these items, and `chiken show <ID>` for an item whose links reach outside the goal (links to items outside it are not in the dump)

## 2. Show a table first

One row per item that needs something, with what you propose and why in one line. Items that need nothing are not listed. Do not change anything yet.

- **detail**: the body lacks what the item needs. A problem without "why it is a problem" (what it costs, how often), or without the user's own view (ask the user; do not write it); an action without "what to verify" or "done when"; an approach without "why it may work". Propose the text, written as in `chiken agents write`
- **split**: one item holds several things. A problem whose actions fall into separate concerns (often the one `problem_wide` names): propose the new problems and which actions move to each. An action larger than 3 SP: follow `chiken agents size`
- **merge**: two items say the same thing. Two problems or actions: propose which one stays, and remove the other with `rm --into <the one that stays>` so the insight links move with their reasons. Two insights of the same source: `chiken insight merge <keep> <drop>`
- **group**: two or more actions right under a problem share a way. Propose the approach (name and "why it may work") and the actions that go under it
- **move or unbind**: the item does not advance this goal's state. Propose the problem or goal it serves, or unbinding it from this goal. A problem bound only by an also link that the goal does not need is unbound, not deleted
- **relink**: the order is in the prose but not in the structure ("after A012", "once Q03 is decided"), or the prose points elsewhere ("moved to A132", "see P07"). Propose the link with its reason, or the move the prose describes
- **settle**: a question that is settled with nothing under its answer (`answer_missing`), or one whose answer is already written elsewhere (a done action's record, a note). Propose the answer text, or the options to mark as chosen
- **drop**: an idea no longer meant (overtaken, done another way, out of the goal). Propose dropping it; the user decides

Order the rows by what unblocks the most: splits and moves first (they decide where the rest goes), then groups, merges and relinks, then details, settles and drops.

## 3. Write only what the user takes

Write the rows the user takes as commands, one per line, in a file, and check it with `chiken apply <file> --dry-run` first. Name what a row creates with `"as"` and use it in later rows (`chiken agents`, "Changing data").

- detail: `["problem", "set", "<problem>", "why", "…"]` for "why it is a problem"; other sections are edited in the body of the note under their heading, then `chiken check`
- split a problem: `["problem", "add", "--name", …, "--area", …, "--now", …, "--origin", "ai"]`, `["link", "--from", "<goal>", "--to", "<new problem>", "--reason", …]`, then `["action", "set", "<action>", "problem", "<new problem>"]` for each action that moves
- merge: `["action", "rm", "<action>", "--into", "<action that stays>"]` (the same for problems and approaches), `["insight", "merge", "<keep>", "<drop>"]`
- group: `["approach", "add", "--name", …, "--problem", "<problem>", "--why", …, "--origin", "ai"]`, then `["action", "set", "<action>", "approach", "<approach>"]` for each action (setting the approach removes the problem as the main parent)
- move or unbind: `["action", "set", "<action>", "problem", "<problem>"]`, `["link", "--from", "<goal>", "--to", "<problem>", "--reason", …]`, `["unlink", "--from", "<goal>", "--to", "<problem>"]`
- relink: `["link", "--from", "<earlier>", "--to", "<later>", "--kind", "pre", "--reason", …]`
- settle: write the answer under its heading in the body of the question, then `["question", "set", "<question>", "status", "settled"]`, or `["question", "set", "<question>", "chosen", "<option>,…"]` for a choice
- drop: `["action", "set", "<action>", "status", "dropped"]`, `["question", "set", "<question>", "status", "dropped"]`. Only the user closes a problem (`chiken problem set <problem> status archived`)

New problems, approaches and actions you propose get `--origin ai`. A reason you write for an insight link gets `--by ai`. If a removal stops with `link_dropped`, show the listed links to the user; do not add `--force` on your own.

## 4. Report

Show `chiken dump --goal <goal>` (the tree) before and after, and `chiken check`: `problem_wide` and `answer_missing` on the items you tended should be gone. List what the user left open (rows not taken, sections only the user can write).
