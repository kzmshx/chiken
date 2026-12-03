---
status: accepted
date: 2026-12-02
components:
  - cli
---

# Send feedback on chiken itself only after the user checks a draft

## Context and problem

chiken is used mainly by AI tools, and AI is often the first to notice a mistake in the CLI or a missing command. We want a way to send that back as an issue on this repository. But this repository is public.

- **Leaks** : if AI writes up the situation it got stuck in as is, the contents of the data folder (names of problems, text of insights, names of the employer or projects, paths) end up in a public issue. An issue cannot be taken back
- **It goes out under the user's name** : `gh` creates issues with the user's account. If AI sends them silently, public posts under the user's name pile up
- **Duplicates and noise** : the same problem may be sent many times

## Decision

- **The CLI gives the instructions** : put them in `chiken agents feedback`, and only point to them from the entry skill (ADR-0023). The instructions are: search existing issues, one topic per issue, write with fictional examples without copying the data folder, and show the full text to the user
- **Add a command that makes a draft** : `chiken feedback --title … (--body … | --body-file …) [--kind bug|request|docs] [--submit]`
    - Appends the chiken version, the data folder format, Node and the OS to the end of the body. No paths or contents
    - Searches the draft for and lists the stop words of the data folder (`forbid` of `rules`), the names of contexts, goals, problems, approaches, actions and collections, the title of the data folder, and the paths of the data folder and home
    - Without `--submit`, it only prints the draft and the words found
- **It is sent only after the user has read it** : `--submit` is added only when the user has read the draft and agreed (written in the instructions). If any words are found, it stops without sending, even with `--submit`
- **How it is sent** : if `gh` is installed and logged in, send with `gh issue create`. Otherwise, print an issue URL with the content filled in, and the user sends it from the browser. Labels are `feedback` and the default label for each kind (`bug`, `enhancement`, `documentation`)
- **The same shape for people** : add issue templates for bugs, requests and docs, with a note at the top not to copy the data folder

## Options considered

- **Write only instructions in which AI runs `gh issue create` directly** : not taken. There is nothing that checks for leaks, and if the instructions are skipped, the contents go out
- **Mask the words found and send** : not taken. There is no way to check that the masked result still makes sense, and phrases not in the word list remain. When words are found, the draft is rewritten instead
- **Provide an anonymous destination instead of issues** : not taken. The destination needs to be run, and there is no way to reply

## Consequences

- AI and people can send issues in the same shape. The version and the environment are always attached
- The word list is only names and stop words, so phrases in the text of insights and internal terms not in the list cannot be found. Following "do not copy" in the instructions remains a premise
- Getting the user's consent is a rule of the instructions, and the CLI treats whoever adds `--submit` as having agreed
