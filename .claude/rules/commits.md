# Commit Message Guidelines

## Format

**Conventional Commits** (always one line):

```
<type>(<scope>): <description>
```

- `type`: `feat` / `fix` / `refactor` / `chore` / `docs` / `style`
- `scope`: optional (`domain` / `operations` / `store` / `export` / `cli` / `server` / `i18n` / `ui` / `panel` / `graph` / `docs`)
- Imperative mood, lowercase start, no trailing period

Add a body only when needed, after a blank line. Write why it changed, not what changed.

## Changes to the format of the data folder

`docs`, `refactor`, `chore`, `test` and `ci` are left out of the changelog (`hidden` in `release-please-config.json`). A change of the agent guides (`agents/`) that changes what an AI does with the data folder reaches users, so write it as `fix` or `feat`, not `docs`.

A change that raises the format (a new `CURRENT_FORMAT`, with a migration) is breaking for its users: they have to migrate their data folder. Mark it so the changelog says it: `feat!: ...`, or a body line `BREAKING CHANGE: format N -> N+1, <what the migration rewrites>`. While in 0.x it still bumps the minor version (`bump-minor-pre-major` in `release-please-config.json`).

## Don'ts

- Do not copy the contents of a data folder, photos or exported HTML into the repository and commit them (CONTRIBUTING.md)
- Do not mix several topics in one commit
- Run `git push` only after the user approves
