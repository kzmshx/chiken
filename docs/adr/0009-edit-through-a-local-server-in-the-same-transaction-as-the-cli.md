---
status: accepted
date: 2026-11-30
components:
  - server
  - cli
  - store
  - edit
---

# Edit through a local server, and write back in the same transaction as the CLI

## Context and problem

Links and kinds should be added and removed on the screen. AI does the same through the CLI. If the two entry points disagree on the rules, the data folder breaks.

## Decision

- `chiken serve --edit` opens the screen locally (127.0.0.1). The screen is the same as the export with editing parts added, and it reads the data from the server
- Writes go through the same transaction as the CLI (`node/root/tx.ts`). The files are backed up before writing, and restored if the check stops it
- Text is not edited on the screen but opened in the default editor of the OS
- The server embeds a token made at each start in the HTML, and the API compares it with a header. It answers only when opened with a local name (127.0.0.1, localhost), and returns no files other than photos (so that pages of other sites cannot operate it)

## Options considered

- **Edit text on the screen too**: rejected. It would mean building and maintaining a Markdown editor
- **Make it an editor plugin**: rejected. It would decide the user's editor

## Consequences

- People on the screen and AI through the CLI write the data folder through the same check
