---
status: accepted
date: 2026-11-30
components:
  - export
---

# Make a zip the default for exports handed to others

## Context and problem

A map handed to others comes with photos, and readers want their own AI to read its content too.

## Decision

- An export with `release` writes the map (index.html), the photos (assets/), the overall report (report.md), Markdown for each session, problem and action, and structured data (data/map.json and the JSON Schema of its shape, data/schema.json) into one folder, and `chiken release` makes it a zip

## Options considered

- **Bundle it into an executable**: rejected. It takes the work of building for each OS, and needs permission to run in the recipient's environment

## Consequences

- The recipient opens the zip and then opens index.html, or hands the report to AI
