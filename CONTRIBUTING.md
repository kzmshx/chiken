# Contributing

## Running locally

To run from a clone, use [mise](https://mise.jdx.dev/) (it installs Node) and pnpm. The layout is described in [CLAUDE.md](CLAUDE.md). The example data folder is [examples/acme](examples/acme) (the smallest example, used by the tests, is `test/fixtures/root`).

```sh
mise install && pnpm install
pnpm chiken --folder examples/acme build
pnpm lint && pnpm test
```

## No real data

chiken is a tool that reads and exports the data folders of its users, and the repository holds no data.

- Do not commit insights, problems or actions of your own or of your employer, exported HTML, venue photos, or zips to hand out
- Write examples and tests with made-up names (Acme and Example Conf in `test/fixtures/root`)
- The working place that assembles the screen template (`.cache/`) and what is made before publishing to npm (`templates/`, `dist/`) are excluded in `.gitignore`

## Leak check

`tools/check/leaks.ts` (`pnpm leaks`) checks that the files of the repository contain no words that must not be published.

- The words live outside the repository. Locally in `.leakwords` at the root of the repository (one word per line, a regular expression when it starts with `re:`. Excluded in `.gitignore`), and in CI in the secret `LEAK_PATTERNS` (separated by newlines)
- Even without words, it stops local home paths (`/Users/<name>/`) and the shapes of secret keys
- `pnpm install` installs the pre-commit hook (`tools/hooks/pre-commit`), which checks the changes about to be committed
- Before publishing, or to check that nothing is in the history, run `pnpm leaks --history`
- CI also checks secret values (tokens, keys) with gitleaks

## How to change

1. Pass `pnpm lint` and `pnpm test`
2. Write an ADR for changes that involve a decision (`.claude/rules/adr.md`)
3. Commit with Conventional Commits (`.claude/rules/commits.md`)

## Publishing to npm

Releases go out with release-please and npm trusted publishing. No local `npm publish` is needed.

1. Write the PR title in Conventional Commits and merge with squash (`feat` gives a minor, `fix` a patch. While in 0.x, breaking changes are also minor)
2. release-please opens a PR that bumps the version and the CHANGELOG. Check its contents and merge it
3. A GitHub Release is made, and `publish.yml` builds the screen template and the CLI and puts them on npm as a draft (`npm stage publish`, with provenance)
4. Open the draft on the npm site (npmjs.com), or run `npm stage approve <id>`, and approve with two-factor authentication to publish. Once published, check with `npx -y @kzmshx/chiken@<version> --help`

The workflows are not allowed to `npm publish`, so even if a workflow or a dependency is taken over, no version goes out without approval. `publish.yml` builds and packs with no write permission and checks that the tag and the version in `package.json` agree; only the packed file it tried goes on to the job that stages it on npm.

- A failure of a moment (the registry, the network): run the failed jobs again with `gh run rerun --failed <run>`
- To put a released version up again from its tag: `gh workflow run publish.yml -f tag=vX.Y.Z`. It never builds from main

The instructions for AI (`agents/<topic>.md`) and the entry skills (`agents/skills/`) go into the npm package. `chiken agents` prints the instructions with the version filled in, and `chiken skill install --to claude|agents` puts the entry skills where AI tools look for them. A test (`test/agents.test.ts`) checks that the commands and options written in the instructions and entry skills exist in the CLI (ADR-0023, ADR-0025).

To cut a specific version, write `Release-As: x.y.z` in the squash body. The `package` job of CI installs the package for each PR and runs it through `init`, `check`, `build` and `release`.
