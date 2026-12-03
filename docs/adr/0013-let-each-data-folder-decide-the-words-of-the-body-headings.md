---
status: accepted
date: 2026-11-30
components:
  - store
  - cli
---

# Let each data folder decide the words of the body headings

To go into 0.2. Until then, bodies are read by the Japanese headings.

## Context and problem

The sections of a problem (now, concerns, my view, why it is a problem) and of an action (what to verify, done when, why it may work, steps) are read from the Japanese headings of the body. Written in English, their content silently disappears, and the headings cannot be changed to one's own wording either. For other people to use chiken with their own data folders ("a personal tool that others can copy too"), the user has to be able to decide the language and the wording.

## Decision

- `sections` in `chiken.yaml` maps the fields chiken reads (`now`, `concern`, `own`, `why`, `check`, `done`, `reason`, `steps`) to the words of the body headings
- A data folder without `sections` is read with the current Japanese headings (current data folders keep working as they are)
- For now only Japanese is considered (decided on 2026-11-30). An English scaffold (`chiken init --lang en`) is added when people who use it in English appear
- The check reports `##` headings not in the mapping (so that content does not silently disappear). An action with details (one with the `steps` heading) shows its whole body, so it is not reported
- The rule that text goes in the body (ADR-0002) does not change

## Options considered

- **Move them to the frontmatter**: rejected. It does not depend on language, but long text would be written in YAML, which is hard to edit in an editor. All current files would also have to be migrated
- **Give chiken aliases for the headings**: rejected. chiken would have to change each time a language is added, and it does not suit people who want their own wording
- **Put a mark such as `{#now}` on the headings**: rejected. GitHub and Obsidian show the mark as is

## Consequences

- chiken holds only the field names, and the data folder holds the language and the wording
- The language of the screen labels (such as the label for now) remains a separate issue
