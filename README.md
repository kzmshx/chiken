# chiken

カンファレンスや記事で拾った知見を、自分が向き合っている課題とつないで、1 枚の HTML の地図にする CLI です。知見を紹介するときはインプットから、課題を説明するときは課題から、どちらからでも根拠までたどれます。chiken 自体はデータを持たず、自分の Markdown のフォルダを読んで書き出します。

![課題のマップと、選んだ課題の詳細](docs/images/map.png)

## 使い方

Node 22 以上があれば、clone せずに使えます。

```sh
npx @kzmshx/chiken init my-map    # データフォルダの雛形を作る
cd my-map
npx @kzmshx/chiken check          # 点検する
npx @kzmshx/chiken build          # exports/all.html に書き出す
npx @kzmshx/chiken serve --edit   # 手元の編集画面でつながりを直す
```

書き出した HTML はブラウザで開くだけで読め、サーバーは要りません。よく使うなら `npm install -g @kzmshx/chiken` で入れておくと、`chiken` だけで呼べます。

## データフォルダ

```txt
my-map/
├── chiken.yaml    設定（題、書き出すもの）
├── areas.md       コンテキスト（勤め先やプロジェクト）と、課題を分ける領域
├── problems/      課題（1 件 1 ファイル）
├── actions/       アクション（1 件 1 ファイル）
└── sources/       インプット（登壇・記事・動画・メモ）。知見はノートの中に並べる
```

どれも Markdown で、どのエディタで直してもかまいません。ID を振る、つながりを付けるといった操作は CLI に任せると、書き換えたあとに点検し、壊れていたら元に戻します。例は [examples/acme](examples/acme) にあります。

## AI と使う

CLI を入れます（Node 22 以上）。

```sh
npm install -g @kzmshx/chiken
# mise で管理するなら
mise use -g npm:@kzmshx/chiken@latest
```

AI 向けの手順は、CLI 自身が出します（`chiken agents`）。手順は動いている CLI の版に合わせてあるので、CLI を上げれば手順も上がります。AI の道具には、手順へ導く入口のスキル（`chiken-init`・`chiken-ingest`・`chiken-cli`）を CLI から置きます。

```sh
chiken skill install --to claude   # Claude Code（~/.claude/skills/）
chiken skill install --to agents   # Codex・GitHub Copilot・Cursor・Gemini CLI など（~/.agents/skills/）
```

Claude Code では、`/chiken-init` でデータフォルダを作り、`/chiken-ingest` で登壇や記事を取り込みます。それ以外の操作（書き出し、状態の変更、つながり、配る地図）は `/chiken-cli` が受けます。入口が CLI の版と合わなくなると、`chiken agents` と `chiken skill ls` が入れ直しを知らせます。新しい課題やアクションは候補として見せるだけで、勝手には足しません。`chiken init` で作ったデータフォルダには `AGENTS.md` が入るので、入口を入れていない AI でも手順に辿れます。

## 詳しく

- [docs/data-layout.md](docs/data-layout.md) : ファイルの書き方、CLI の命令と `--json` の形、見せる相手ごとに絞る設定
- [docs/glossary.md](docs/glossary.md) : 語の意味
- [docs/adr/](docs/adr/README.md) : 判断の記録

## 開発

clone して動かすときは、[mise](https://mise.jdx.dev/)（Node と、構造のモデルの検査に使う CUE を入れる）と pnpm を使います。決まりは [CONTRIBUTING.md](CONTRIBUTING.md)、構成は [CLAUDE.md](CLAUDE.md) にあります。

```sh
mise install && pnpm install
pnpm chiken --root examples/acme build
pnpm lint && pnpm test
```

## ライセンス

[MIT](LICENSE)
