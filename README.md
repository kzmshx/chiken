# <img src="src/screen/favicon.svg" width="36" alt="" align="top"> chiken

chiken turns a folder of Markdown notes into one HTML file that shows what you learned from talks, articles and research, the problems you face, and the next actions you can start, each traceable to its evidence.

![The problem map and the details of a selected problem](docs/images/map.png)

## Quick start

```sh
npm install -g @kzmshx/chiken    # or: mise use -g npm:@kzmshx/chiken
chiken init my-notes             # create a data folder
cd my-notes
chiken check                     # check references and values
chiken build                     # write exports/all.html
chiken serve                     # fix links on screen
```

The exported HTML opens in any browser with no server. chiken needs Node 22 or later.

## Philosophy

chiken keeps no data of its own. Your notes are a plain Markdown folder ([data layout](docs/data-layout.md)), you edit them in any editor, and chiken only reads them to write the HTML. The first line of `chiken.yaml` points editors at its schema, so editors with the YAML language server complete and check the settings.

Every action points to the insights behind it, and every insight to the talk, article or note it came from ([glossary](docs/glossary.md)). Goals bind problems, approaches hold the hypotheses, and an action is something you can start (1–3 SP). You don't have to draw goals or size actions up front; do it when you decide what to start. Points and milestones help you plan a quarter, but whether a goal is reached or a problem is gone stays your call ([ADR-0029](docs/adr/0029-use-the-levels-goal-to-step-and-make-a-pbi-the-unit-to-start.md)).

When you share an export, groups and checks decide what it shows, and a forbidden word stops the export ([ADR-0011](docs/adr/0011-decide-what-to-export-with-groups-and-rules.md), [ADR-0060](docs/adr/0060-keep-texts-for-an-audience-next-to-the-texts-and-name-the-checks.md)).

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
