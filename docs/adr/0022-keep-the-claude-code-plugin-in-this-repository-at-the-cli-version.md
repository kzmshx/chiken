---
status: superseded
superseded-by: ADR-0025
date: 2026-12-01
components:
  - cli
  - devtools
---

# Keep the Claude Code plugin in this repository and release it at the version of the CLI

> Superseded by [ADR-0025](0025-let-the-cli-write-the-entry-skills-to-a-chosen-place-and-drop-the-plugin.md). The plugin and the marketplace are dropped, and the CLI writes the entry skills to a chosen place (chiken skill install).

Move the Claude Code plugin (`/chiken:init` and `/chiken:ingest`) from the marketplace repository (`kzmshx/claude-plugins`) to `plugin/` in this repository. The plugin is released at the same version as the CLI, and its skills use the CLI and the docs of their own version.

## Context and problem

The plugin was in another repository and had its own version. The skills called the CLI with `npx -y @kzmshx/chiken@^0.2` and read the docs from main on GitHub. These gaps arose.

- **The skills do not know new features.** 0.2.3 added `set --add` and `show --insights`, but the skill still added grounds by copying all the current grounds. Making it use them meant fixing and releasing the skill in another repository
- **The version check covers one side only.** The skill only checked whether the CLI was older than 0.2. A local 0.2.2 or earlier without `--add`, or a version whose shape had changed, was used as is
- **The docs and the CLI drift apart.** The docs are read from main, so even with an old local CLI, the explanation of the new shape is read
- The local plugin once stayed at 0.1.0 and nearly handled a format 2 data folder with a `^0.1` CLI

## Decision

- Put the plugin in `plugin/`. The marketplace stays `kzmshx/claude-plugins`, with its entry as `git-subdir` (`url: kzmshx/chiken`, `path: plugin`). How to install it (`/plugin install chiken@kzmshx`) does not change
- The plugin version is the same as `package.json`. release-please rewrites `version` in `plugin/.claude-plugin/plugin.json` and the lines in the skills wrapped in `x-release-please-start-version` (the CLI version and the docs tag). release-please rewrites only one version per line, so write one version per line
- The skills use the CLI of the same version (`npx -y @kzmshx/chiken@<version>`) and the docs at the tag of the same version. The local `chiken` is used only when its `--version` is the same version. If `AGENTS.md` in the data folder or the project rules decide how to call it, follow them
- When npx cannot find the version, treat it as waiting for the npm publication, and wait a little without falling back to another version
- The smoke test checks that the versions of the plugin and the skills are the same as `package.json`, and that the `chiken …` commands and options written in the skills exist in the CLI help

## Options considered

- **Keep the other repository, write a version range (`^0.2.3`) in the skill, and test both ends**: rejected. Raising the lower bound of the range would have to be remembered in another repository every time the CLI changes. Checking that the commands of the skill exist in the CLI would also mean running both ends of the range
- **Add `chiken docs` to the CLI and serve the docs from the CLI**: rejected. Releasing at the same version aligns the docs just by pointing at the tag
- **Serve the skill body from the CLI (`chiken skill ingest` and so on)**: rejected. The skill description (what triggers it) stays in the plugin, so only the content would live somewhere else
- **Bundle the plugin in the npm package (the `npm` kind of marketplace source)**: rejected for now. The CLI and the plugin would be the same artifact, and the "waiting for publication" below would go away. But the docs do not say whether a version range is queried from npm again on each update, and it cannot be checked without publishing. Try it if `git-subdir` causes trouble

## Consequences

- A PR that fixes the CLI can fix and review the skills together, and the smoke test checks them against the CLI of the same commit
- Even a change to the wording of a skill goes through a CLI release (up to the npm approval). CLI versions with no change in content increase
- Between merging the release PR of release-please and approving on npm, the skills on main point to a version not yet published. Anyone who updates the plugin in that window stops because npx cannot find the version. The approval comes right after the merge, so this is a few minutes
- The plugin version number moves from 0.3.2, raised in claude-plugins, to the CLI version (0.2.x), so it looks lower. Claude Code updates whenever the version differs, so the update still arrives
