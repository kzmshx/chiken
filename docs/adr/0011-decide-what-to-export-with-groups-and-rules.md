---
status: accepted
date: 2026-11-30
components:
  - export
  - store
  - domain
---

# Decide what to export with groups and named rules

## Context and problem

[ADR-0004](0004-export-separately-for-oneself-and-for-the-organization.md) split exports into two, "for oneself" and "for the organization", and put `share: self` on what must not go out to the organization. In use, the following problems came up.

- Levels such as "shown to the team but not outside the company" or "drafts are not shown even to oneself" cannot be expressed
- `audience: self` of an export (for oneself) and `share: self` of an item (not for the organization) use the same `self` with nearly opposite meanings
- In an export for the organization the display words change (the word for "me" becomes "participant"), so the two side by side look like different things
- One `audience` mixed removing items, removing by taken, replacements and stop words, display words, and making a zip

## Decision

- Problems, actions, sources and insights can have `groups` (a list of free names: lowercase letters, digits and hyphens). The groups of a source also apply to its insights
- Each export writes `include` (keep only what has one of them) and `exclude` (remove what has one of them). This follows the same idea as tag selection in test frameworks
- Replacements (`replace`), words that drop the sentence they are in (`drop`) and words that stop the export if they remain (`forbid`) are kept as named sets in `rules` of `chiken.yaml`, and an export points to one with `rules: <name>`. Replacements of texts such as the home description also go in the rules
- `firsthand`, which removes the insights of sources taken as "slides or summary only", is set per export as before
- Only exports with `release` are made into a zip
- The display words are the same in every export
- `audience` and `share` are removed. If they remain, the check stops and shows how to migrate (`share: self` becomes `groups: [private]`, with `exclude: [private]` in the export)
- Edit mode is a screen for editing, so it does not remove anything by groups, rules or taken

## Options considered

- **Add values to `share` (`self`, `team`, `org` and so on)**: rejected. It assumes the levels line up in one row, and cannot narrow sideways, such as "remove only this topic"
- **Add only a hidden mark (`hidden: true`)**: rejected. With one mark, what is shown cannot differ between exports
- **Name it `tags`**: rejected. The CLI's `tag` already means "link an insight to a problem"

## Consequences

- Export levels can be written without adding kinds of items. The confusion between `audience: self` and `share: self` disappears together with the structure
- A misspelled group lets out what was meant to be removed. The check reports a group in `include` or `exclude` of an export that no item has
- Existing data folders need to move `share: self` to `groups: [private]` and `org` in `chiken.yaml` to `rules`
