---
status: accepted
date: 2026-11-30
components:
  - export
  - shell
---

# Make an export one HTML file that does not open outside files

## Context and problem

An exported map is opened by oneself and also handed to people on the team. It should be readable just by opening it in a browser, without running a server.

## Decision

- Bundle the screen (React) and the data into one HTML file (vite-plugin-singlefile). Icons are embedded as data URIs too
- Only venue photos are large, so they are put in a folder next to the HTML and read by relative path. In a zip they are copied to `assets/`
- The map has no way to open files of the data folder or an editor (an export is for reading). Only edit mode opens the data folder
- Escape `<` in the embedded data, and output raw HTML inside Markdown as text

## Options considered

- **Export as a static site of several files**: rejected. The whole folder has to be handed over, and how to open it has to be explained

## Consequences

- Handing over one HTML file by mail or chat is enough to read it. Only when photos are included is it a zip
