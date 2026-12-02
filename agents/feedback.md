---
about: when chiken itself gets in the way (a bug, a missing feature, unclear docs), draft an issue for its public repository and file it only after the user has read it
---

# Send feedback on chiken (chiken {{version}})

The general rules are in `chiken agents`. Read them first if you have not.

Use this when chiken itself is the problem: a command fails or behaves unexpectedly, something you or the user need is missing, or the guides and docs are wrong or unclear. Problems in the user's own data (a missing link, a wrong status) are not feedback; fix them with the CLI.

The repository is public, and an issue cannot be taken back. Its text must not contain anything from the user's data folder.

## 1. Look for an existing issue

If `gh` is available, search first: `gh issue list --repo kzmshx/chiken --state all --search "<words>"`. If the same issue exists, tell the user and stop (they may add a comment themselves).

## 2. Write the draft

- One issue per topic
- Describe what you ran, what you expected and what happened. Include the command, the `error.code` and the message from `--json`
- Never copy the data folder: no names of problems, goals, actions or sources, no insight text, no company or project names, no paths. Rewrite the case with made-up examples (Acme, Example Conf) or with the example data folder (`chiken init` in an empty folder)
- For a request, say what the user was trying to do and why the current commands were not enough

Write the body to a file and run `chiken feedback --kind bug|request|docs --title … --body-file <file>`. It adds the chiken version, the data folder format, Node and the OS, and lists any words from the data folder or the machine it finds in the draft.

## 3. Show it and file it only when the user says so

Show the user the whole draft, including what `chiken feedback` found. Rewrite it until nothing is found. File it only when the user explicitly agrees: run the same command with `--submit`. With `gh` installed and logged in, it files the issue under the user's account and prints its URL; otherwise it prints a prefilled issue URL for the user to open in a browser. Never submit on your own initiative, and never in a batch.
