# Commit Message Guidelines

## Format

**Conventional Commits**（常に 1 行）:

```
<type>(<scope>): <description>
```

- `type`: `feat` / `fix` / `refactor` / `chore` / `docs` / `style`
- `scope`: 任意（`cli` / `root` / `export` / `serve` / `schema` / `ui` / `panel` / `graph` / `docs`）
- 命令形、小文字始まり、末尾にピリオドを付けない

本文が要る場合だけ空行を挟んで続ける。何を変えたかではなく、なぜ変えたかを書く。

## やらないこと

- データフォルダの中身・写真・書き出した HTML をリポジトリにコピーしてコミットしない（CONTRIBUTING.md）
- 複数の主題を 1 コミットに混ぜない
- `git push` はユーザー承認を得てから実行する
