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

## Don'ts

- Do not copy the contents of a data folder, photos or exported HTML into the repository and commit them (CONTRIBUTING.md)
- Do not mix several topics in one commit
- Run `git push` only after the user approves
