---
status: superseded
superseded-by: ADR-0025
date: 2026-12-01
components:
  - devtools
---

# Make this repository the plugin marketplace

> Superseded by [ADR-0025](0025-let-the-cli-write-the-entry-skills-to-a-chosen-place-and-drop-the-plugin.md). The plugin and the marketplace are dropped, and the CLI writes the entry skills to a chosen place (chiken skill install).

Put `.claude-plugin/marketplace.json` at the root of this repository so that it doubles as a Claude Code plugin marketplace. Remove the chiken entry from `kzmshx/claude-plugins`. This revises the part of [ADR-0022](0022-keep-the-claude-code-plugin-in-this-repository-at-the-cli-version.md) that keeps the marketplace in `kzmshx/claude-plugins`.

## Context and problem

After ADR-0022 moved the plugin content into this repository, the chiken entry in `kzmshx/claude-plugins` only pointed to `plugin/` of this repository with `git-subdir`. It held neither content nor a version. Still, to install chiken, users had to add another repository as a marketplace.

## Decision

- Put `.claude-plugin/marketplace.json`, named `chiken`, with the entry `chiken` (`source: ./plugin`). Install with `/plugin marketplace add kzmshx/chiken` and `/plugin install chiken@chiken`
- The plugin version stays in `plugin/.claude-plugin/plugin.json` as before, and release-please raises it to the same version as the CLI
- Remove the chiken entry from `kzmshx/claude-plugins` and write `"chiken": null` in `renames`. Those who had `chiken@kzmshx` are told it was removed, and install it again from the new marketplace
- CI checks both the marketplace and the plugin with `claude plugin validate`

## Options considered

- **Keep the entry in `kzmshx/claude-plugins`**: rejected. The entry only points elsewhere, and all that remains is the work of making users add another repository. Reconsider if the plugins of kzmshx should be listed in one place

## Consequences

- Users can install both the CLI and the plugin by looking only at the chiken repository
- The plugin ID changes from `chiken@kzmshx` to `chiken@chiken`. Those who had it install it again, including `enabledPlugins` in their settings
- Adding the marketplace fetches this whole repository locally
