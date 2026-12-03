# <img src="src/favicon.svg" width="36" alt="" align="top"> chiken

chiken builds a map from a folder of Markdown notes: what you learned from talks, articles and research, the problems you face, and the next actions you can start, each traceable to its evidence.

![The problem map and the details of a selected problem](docs/images/map.png)

## Quick start

```sh
npm install -g @kzmshx/chiken    # or: mise use -g npm:@kzmshx/chiken
chiken init my-map               # create a data folder
cd my-map
chiken check                     # check references and values
chiken build                     # write exports/all.html
chiken serve --edit              # fix links on screen
```

The exported HTML opens in any browser with no server. chiken needs Node 22 or later.

## Philosophy

- **Your notes stay yours.** chiken holds no data. Everything lives in a plain Markdown folder you can edit with any editor; chiken reads it and writes the map. [Data layout](docs/data-layout.md)
- **Evidence first.** Every action points to the insights behind it, and every insight to the talk, article or note it came from. [Glossary](docs/glossary.md)
- **From a target state to the next step.** Goals bind problems, approaches hold hypotheses, and actions are units you can start (1–3 SP). Draw goals and size actions only when you decide what to start. [ADR-0029](docs/adr/0029-use-the-levels-goal-to-step-and-make-a-pbi-the-unit-to-start.md)
- **People decide the status.** Points and milestones help you plan a quarter, but whether a goal is reached or a problem is gone is your call. [ADR-0029](docs/adr/0029-use-the-levels-goal-to-step-and-make-a-pbi-the-unit-to-start.md)
- **Share without leaking.** Groups and rules decide what an export shows, and forbidden words stop it. [ADR-0011](docs/adr/0011-decide-what-to-export-with-groups-and-rules.md)

## Working with AI

```sh
chiken skill install --to claude   # entry skills for Claude Code (--to agents for other tools)
chiken agents                      # the guide for AI tools, matched to this version
```

AI tools work through the CLI and its versioned JSON. What an AI adds is marked `origin: ai` until you accept it.

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md). Found a bug or missing something? Open an [issue](https://github.com/kzmshx/chiken/issues), or let your AI tool draft one with `chiken feedback` (it checks that nothing from your data folder is in it). Documentation index: [docs](docs/README.md).

## License

[MIT](LICENSE)
