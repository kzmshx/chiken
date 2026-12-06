---
about: when the user sets the next states to aim for, propose goals from the strategy insights and the problems the user feels strongly about - show a table first, then write only the proposals the user takes as goal ideas
---

# Propose goals (chiken {{version}})

The general rules are in `chiken agents`. Read them first if you have not, especially "Levels".

A goal is the next state that several problems are bound to, drawn when the user decides what to start. It is not the ultimate ideal. You propose goals; the user decides. A proposal is a goal with `origin: ai` (a goal proposal). A goal has no status while open, and `done` or `dropped` once closed; whether it is worked on is read from the milestone (a budget or actions in the current one, ADR-0074). The user takes a proposal by putting it to work in a milestone, and closes the ones they do not take. Do not set the status yourself, and never change the origin: a goal you proposed stays `origin: ai` after the user takes it (ADR-0036).

## 1. Read the materials

- The strategy: `chiken insight ls --strategy --json`. These are insights from sources marked `role: strategy` (an organization's policy, a roadmap). If there are none, ask the user whether a source states the strategy, and mark it with `chiken source set <ID> role strategy` only if they agree
- Which parts of the strategy have a goal yet: an insight whose `to` has no goal has none
- The goals so far: `chiken goal ls --json`
- The problems bound to no goal: `chiken problem ls --unbound --sort strategy --json`. Read `strategy` (strategy insights linked to the problem) and `downstream` (problems after it). Read what the user feels strongly about in each problem's "concern" (`chiken show <problem>`)

## 2. Show a table first

Group the problems into a few proposals. For each proposal, show:

- the name: the next state, in a short sentence (what will be true), not an activity (`chiken agents write`, Goals)
- `improve` (closes a gap with today) or `keep` (holds a good state)
- the strategy insights it serves, with a one-line reason each
- the problems it binds, with a one-line reason each (why the problem stands in the way)
- the state to aim for, and what is not known yet (each becomes a question under the goal)

Prefer proposals that serve a part of the strategy with no goal yet, and problems with many problems after them. Say which strategy insights and problems no proposal covers. Do not change anything yet.

## 3. Write only what the user takes

Write the rows the user takes as commands, one per line, in a file, and check it with `chiken apply <file> --dry-run` first:

- `{"cmd": "goal add", "flags": {"name": …, "kind": "improve", "origin": "ai", "grounds": "<strategy insight>=<reason>,…", "state": …}, "as": "$g1"}`. `--grounds` links the strategy insights to the new goal in the same write, each with its reason, so the link does not count as one without a reason; the reasons are marked as by AI because the goal has `--origin ai`
- `["question", "add", "--name", …, "--goal", "$g1", "--origin", "ai"]` for each thing not known yet
- `["link", "--from", "$g1", "--to", "<problem>", "--reason", …]` for each problem

The new goal's ID is not known before `goal add` runs: name it with `"as"` and write the name in the later lines (`chiken agents`, "Changing data"). If the user edits a proposal, write their words, and keep `--origin ai` only when the goal is still your proposal; a goal the user wrote is `--origin self`.

## 4. Report

Show `chiken goal ls` and `chiken check`, and tell the user that the goal page of the plan scene (`chiken serve`) shows the strategy, goals and problems linked in three columns.
