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

## Claude Code と使う

```sh
/plugin marketplace add kzmshx/claude-plugins
/plugin install chiken@kzmshx
```

`/chiken:init` でデータフォルダを作り、`/chiken:ingest` で登壇や記事を取り込みます。新しい課題やアクションは候補として見せるだけで、勝手には足しません。プラグインはこのリポジトリの [plugin/](plugin/) にあり、CLI と同じ版で出します。スキルは自分と同じ版の CLI を `npx` で呼び、同じ版の文書を読みます。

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
