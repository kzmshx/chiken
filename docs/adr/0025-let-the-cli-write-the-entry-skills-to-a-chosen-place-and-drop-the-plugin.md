---
status: accepted
date: 2026-12-01
components:
  - cli
  - devtools
---

# Let the CLI write the entry skills to a chosen place, and drop the plugin

Drop the Claude Code plugin and the marketplace. The entry skills (`chiken-init`, `chiken-ingest`, `chiken-cli`) live in `agents/skills/` and go into the npm package, and `chiken skill install --to <target>` writes them to the location of an AI tool. The targets are `claude` (`~/.claude/skills/`) and `agents` (`~/.agents/skills/`). This supersedes [ADR-0022](0022-keep-the-claude-code-plugin-in-this-repository-at-the-cli-version.md) and [ADR-0024](0024-make-this-repository-the-plugin-marketplace.md), and revises how [ADR-0023](0023-have-the-cli-print-the-instructions-for-ai-and-keep-skills-as-entries.md) places the entries.

## Context and problem

With ADR-0023, `chiken agents` prints the instructions and the skills became entries only. The entries were still distributed in two ways: the plugin for Claude Code (with this repository as the marketplace since ADR-0024), and `chiken agents install` writing to `~/.agents/skills/` for other AI tools.

- The content of the entries was the same, but it was distributed in two ways. The plugin was an artifact separate from the CLI and needed its own marketplace and version management
- Because there were two ways, the target was fixed per tool so that two entries would not sit in the same location
- `chiken agents` was both the command that prints the instructions and an installer

## Decision

- The source of the entry skills is `agents/skills/<name>/SKILL.md`, in the npm package. SKILL.md is a common format across tools, so the content does not change by target
- `chiken skill install --to claude|agents` writes `chiken-<name>/SKILL.md` to the target. `--to` is required and can name both, separated by a comma. `chiken skill uninstall --to …` removes them, and `chiken skill ls` shows for each target whether they are installed and which are old
    - What it writes gets a mark, and if a skill with the same name and no mark exists, it writes nothing and stops. `uninstall` removes only the marked ones
    - It reports when they are also installed in the other target, since a tool that reads both may see two entries
    - When an entry differs from this version, `chiken agents` and `chiken skill ls` say to install it again
- `chiken agents [<topic>]` only prints the instructions
- Remove the plugin (`plugin/`) and the marketplace (`.claude-plugin/marketplace.json`). Stop raising the version in `plugin.json` with release-please

## Options considered

- **Separate commands per target (`chiken claude install`, `chiken agents install`)**: rejected. What is placed is the same and only the target differs, so it is a difference of value, not of command. More tools only add values to `--to`. It also fits the "noun verb" grammar of chiken (ADR-0017). Reconsider if tools come to need different content or formats
- **Make the noun `skills`**: rejected. `skill` matches the other nouns (`problem`, `source` and so on), which are all singular
- **Keep the plugin as the entry for Claude Code (the shape of 0.3.0)**: rejected. The same entries would be distributed in two ways, with two things to distribute
- **Drop the entry skills and lead to the instructions with `chiken help` and one line in the instruction file**: rejected. When asked without naming chiken, AI could not pick it

## Consequences

- There is one thing to distribute, the CLI. Users install the CLI and run `chiken skill install --to <target>` once
- In Claude Code, the call changes from `/chiken:ingest` to `/chiken-ingest`
- Those who had the plugin `chiken@chiken` remove it and then run `chiken skill install --to claude`. Entries installed with `chiken agents install` of 0.3.0 are treated as chiken's own as they are, and installing again renews them
