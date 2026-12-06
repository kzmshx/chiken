---
about: when the user reviews a problem - read the insights linked to it, propose which ones are real clues with a one-line reason each and which ones to unlink, show a table first, then write only what the user takes, marking your reasons with --by ai
---

# Review a problem (chiken {{version}})

The general rules are in `chiken agents`. Read them first if you have not, especially "Levels".

Reviewing a problem means checking that it matters in light of the strategy, and which insights it rests on. An insight linked to a problem with a reason is a clue: someone checked why it supports the problem. One linked without a reason has not been checked yet. A problem often has dozens of insights and few reasons, so the review is about choosing the few real clues, writing why, and unlinking the ones that do not support it.

You propose; the user decides. A reason you write is marked `by: ai` (`--by ai`), and stays marked until the user rewrites it. Never write a reason without `--by ai`, and never remove the mark yourself.

## 1. Read the materials

- Which problems need a review: `chiken problem ls --sort unreasoned --json`. `grounds` are the clues (insights with a reason), `unreasoned` the insights not checked yet. Ask the user which problem to review if they have not said
- The problem: `chiken show <problem> --insights --json`. Read its goals and their reasons (why the problem stands in the way), its "now", "concern", "own view" and "why it is a problem" sections, and `strategy` in `chiken problem ls --json`
- The insights to check: `chiken insight ls --to <problem> --unreasoned --json`. Read each insight's text, `scope` (where it holds) and `kind` and `author` (a fact from outside, an impression of the user, or your own)

## 2. Show a table first

For each insight, say one of:

- a clue: it supports the problem. Give a one-line reason: why this insight tells us something about this problem (what it shows, or what it lets us try). Not a summary of the insight (`chiken agents write`, Reasons)
- unlink: it does not support this problem (it is about something else, or it only shares a word). Say why in a few words
- keep without a reason: it is related but you cannot say why it supports the problem; leave it for the user

Order the clues by how much they support the problem, strongest first. Say whether the problem still looks important in light of the strategy and its goals, and what is missing (no "why it is a problem", no strategy insight, no goal). If it no longer looks worth following (not a problem after all), you may propose archiving it (`chiken problem set <problem> status archived`); if it says the same as another problem, propose merging it into that one instead (`chiken problem merge <problem> --into <problem>`). The user decides. Do not change anything yet.

## 3. Write only what the user takes

Write the rows the user takes as commands, one per line, in a file, and check it with `chiken apply <file> --dry-run` first:

- `["tag", "<insight>", "<problem>", "--reason", …, "--by", "ai"]` for each clue
- `["untag", "<insight>", "<problem>"]` for each insight to unlink
- `["problem", "set", "<problem>", "status", "archived"]` only if the user takes archiving the problem

If the user rewrites a reason, write their words without `--by ai`. Their reason replaces the mark.

## 4. Report

Show `chiken problem ls --json` for the problem (`grounds` before and after) and `chiken check`, and tell the user that the problem's detail panel (`chiken serve`) shows the clues first, with your reasons marked as AI.
