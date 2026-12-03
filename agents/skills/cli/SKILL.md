---
name: cli
description: Work with a chiken data folder (a folder with chiken.yaml that keeps a knowledge base of sources, insights, problems and actions) through the chiken CLI - check it, export it as HTML and open edit mode, add problems and actions, change their status and link them, link insights to problems, record the result of trying an action, and build exports and zips to share with others. To ingest talks, articles or videos, use the ingest skill. To create a new data folder, use the init skill
allowed-tools: Read, Write, Edit, Glob, Grep, Bash
---

# Work with a chiken data folder

The chiken CLI prints the full guide for its own version. This skill only points to that guide.

1. If the data folder's `AGENTS.md` or the rules of the open project say how to call the CLI, follow them (and read `chiken` below accordingly)
2. Read the general rules and the list of topics with `chiken agents`. If a topic fits the request, also read `chiken agents <topic>` and follow it (`record` to record the result of trying an action, `share` to make a map for others, `size` to size the actions under a goal, `feedback` when chiken itself gets in the way)
3. If `chiken` is not found, stop and show the user how to install it: `npm install -g @kzmshx/chiken`, or with mise, `mise use -g npm:@kzmshx/chiken@latest` (both need Node 22 or later). Do not run it through npx instead
4. If `chiken agents` fails as an unknown command, the CLI is older than the `agents` command. Stop and show the user how to upgrade (with npm, `npm install -g @kzmshx/chiken@latest`; with mise, raise the pinned version)
