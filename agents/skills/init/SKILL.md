---
name: init
description: Create a new chiken data folder (where a knowledge base is kept) - choose its location and title, create the scaffold, ask for contexts (organizations, projects) and areas and write them to areas.md, then run check and export it
allowed-tools: Read, Write, Edit, Bash
argument-hint: "[<folder>]"
---

# Create a chiken data folder

The chiken CLI prints the full guide for its own version. This skill only points to that guide.

1. If the data folder's `AGENTS.md` or the rules of the open project say how to call the CLI, follow them (and read `chiken` below accordingly)
2. Read the general rules with `chiken agents`, then read the guide for creating a data folder with `chiken agents init` and follow it
3. If `chiken` is not found, stop and show the user how to install it: `npm install -g @kzmshx/chiken`, or with mise, `mise use -g npm:@kzmshx/chiken@latest` (both need Node 22 or later). Do not run it through npx instead
4. If `chiken agents` fails as an unknown command, the CLI is older than the `agents` command. Stop and show the user how to upgrade (with npm, `npm install -g @kzmshx/chiken@latest`; with mise, raise the pinned version)
