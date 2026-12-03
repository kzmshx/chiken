---
name: ingest
description: Ingest a conference or meetup talk, article, video, document or research into a chiken data folder (where a knowledge base is kept) - create source notes, read the slides and materials, write key points and insights, link the insights to problems, then check and export it
allowed-tools: Read, Write, Edit, Glob, Grep, Bash, WebFetch, WebSearch, Agent
argument-hint: "<event|article|video|doc|memo> <URL, file or name>"
---

# Ingest into chiken

The chiken CLI prints the full guide for its own version. This skill only points to that guide.

1. If the data folder's `AGENTS.md` or the rules of the open project say how to call the CLI, follow them (and read `chiken` below accordingly)
2. Read the general rules with `chiken agents`, then read the ingest guide with `chiken agents ingest` and follow it
3. If `chiken` is not found, stop and show the user how to install it: `npm install -g @kzmshx/chiken`, or with mise, `mise use -g npm:@kzmshx/chiken@latest` (both need Node 22 or later). Do not run it through npx instead
4. If `chiken agents` fails as an unknown command, the CLI is older than the `agents` command. Stop and show the user how to upgrade (with npm, `npm install -g @kzmshx/chiken@latest`; with mise, raise the pinned version)
