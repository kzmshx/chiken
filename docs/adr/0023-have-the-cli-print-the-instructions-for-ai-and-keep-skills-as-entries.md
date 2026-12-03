---
status: accepted
date: 2026-12-01
components:
  - cli
  - store
  - devtools
---

# Have the CLI print the instructions for AI, and keep skills as entries only

> How the entries are placed (the plugin for Claude Code, `~/.agents/skills/` for other tools) was revised in [ADR-0025](0025-let-the-cli-write-the-entry-skills-to-a-chosen-place-and-drop-the-plugin.md). That `chiken agents` prints the instructions stays as in this ADR.

Put the instructions for AI in the CLI package, and have `chiken agents [<topic>]` print them for the running version. The skills of the Claude Code plugin hold only an entry to those instructions. For AI tools other than Claude Code, `chiken agents install` writes the same entries to a common location. This revises the part of [ADR-0022](0022-keep-the-claude-code-plugin-in-this-repository-at-the-cli-version.md) where the skills hold the body of the instructions and call the CLI of the same version through npx. Keeping the plugin in this repository and releasing it at the version of the CLI stay as in ADR-0022.

## Context and problem

In ADR-0022, the skills held the instructions and called the CLI of the same version with `npx -y @kzmshx/chiken@<version>`. That had these problems.

- **npx is blocked in auto mode.** The classifier of Claude Code's auto mode may block npx, which can fetch and run any package. `npx -y @kzmshx/chiken@0.2.4 …` was actually blocked twice, while `chiken` installed with mise passed
- **Operations without a skill are not covered.** There were skills only for init and ingest. For requests such as exporting, changing a status, links or maps to hand out, AI knew neither the CLI version nor how to call it
- **Raising the entries and the CLI separately makes them drift.** The auto-update of the marketplace raises the plugin, while the CLI may stay at the version the user pinned
- **It does not reach AI tools other than Claude Code.** The skill format (SKILL.md) is a common standard, read by Codex, GitHub Copilot, Cursor and others. The plugin wrapper is for Claude Code only

## Decision

- Users install the CLI with npm or mise. AI calls `chiken …` directly, not through npx
- The instructions for AI live in `agents/<topic>.md` and go into the npm package. `chiken agents [<topic>]` prints them with the version of the running CLI filled in. The topics are `overview` (the overall rules and the list of topics), `init`, `ingest`, `record` and `share`
- The source of the entry skills is `plugin/skills/`. They hold only a description of when to call them and "read and follow `chiken agents <topic>`". A `cli` entry is added to take operations other than ingest and creation
    - In Claude Code, they install as a plugin
    - For other AI tools, `chiken agents install` writes them to `~/.agents/skills/chiken-<name>/SKILL.md`. It does not write to the location of Claude Code, so they do not sit next to the entries of the plugin. What it writes gets a mark, and if a skill with the same name and no mark exists, it writes nothing and stops. `uninstall` removes only the marked ones
    - When the CLI is not found, or is an old CLI without `chiken agents`, the entry shows how to install or upgrade it and stops. It does not run through npx instead
- `chiken init` puts an `AGENTS.md` (one line telling to read `chiken agents`) and a `CLAUDE.md` that includes it into the data folder. Run on an existing data folder, it adds only the scaffold files that are missing and does not rewrite existing ones. If `AGENTS.md` or `CLAUDE.md` already exists without the pointer, it appends the pointer at the end. The check reports a missing pointer. chiken does not read these two files, so they are not part of the format version (raising the version would stop every data folder from exporting until it is migrated)
- The smoke test checks that the commands and options written in the instructions and the entries exist in the CLI help
- CI runs the smoke test and a job that installs and tries the package on Linux, macOS and Windows

## Options considered

- **Keep ADR-0022 (the skills hold the instructions and call the CLI of the same version through npx)**: rejected. It stops in auto mode, and the versions drift for operations without a skill
- **Bundle the CLI in the plugin (put it in `bin/`, or call it by a path under `${CLAUDE_PLUGIN_ROOT}`)**: rejected. The CLI would reach only Claude Code, and a plugin with `bin/` does not install into claude.ai and Cowork. It also cannot carry the per-platform binaries of sharp, used to shrink photos
- **Have the CLI write out the skill bodies (`chiken skills install`)**: rejected. Between upgrading the CLI and writing them out again, the skills stay old. Moving the bodies into the output of `chiken agents` leaves the entries almost unchanged, so nothing needs reinstalling
- **Pin the CLI version with a `package.json` in the data folder**: rejected for now. It would put `node_modules` in a folder of notes. Consider it if things move toward a team sharing one data folder

## Consequences

- The running CLI prints the instructions, so even if the entries and the CLI are raised separately, the instructions and the CLI version do not drift. New features cannot be used until the CLI is upgraded
- Users install two things first: the CLI and the entries (the plugin for Claude Code, `chiken agents install` otherwise). The entries rarely change, so updates need only the CLI
- AI makes one more call, to `chiken agents`, to read the instructions
- Those who installed only the plugin and not the CLI used to run through npx; now they are shown how to install it and stop
