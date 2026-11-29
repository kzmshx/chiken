# chiken

<img src="src/favicon.svg" width="64" height="64" alt="" align="right" />

**chiken**（知見）は、イベントの登壇・記事・動画・調べたことから拾った知見を、自分が持つ課題に結び付けて地図にする道具です。課題どうしの前後、次にやるアクション、その根拠になった知見までをたどれる地図を、ブラウザで開くだけで読める 1 枚の HTML に書き出します。

- **データは Markdown** : 知見・課題・アクションは、決まった構造の Markdown のフォルダ（データフォルダ）に置きます。どのエディタでも直せ、同期の道具で共有できます。chiken はデータを持ちません
- **2 つの見方** : 何かで得た知見を中身に沿って紹介する（インプットから見る）ことと、自分が向き合う課題を説明して根拠までたどる（課題から見る）ことの両方に使えます
- **配る相手ごとに絞る** : 項目にグループを付けておき、書き出しごとに含めるグループと外すグループを決めます。人に配る書き出しには規則を当て、言い換え、決めた語を含む文を外し、それでも残っていれば書き出しを止めます
- **人と AI の入口** : 人は文章をエディタで、つながりを手元の編集画面で直し、AI は CLI で直します。どの入口も、書き換えたあとに点検し、壊れたら戻します

## クイックスタート

Node 22 以上があれば、clone せずに使えます。

```sh
npx @kzmshx/chiken init my-map     # データフォルダの雛形を作る
cd my-map
npx @kzmshx/chiken check           # 点検する
npx @kzmshx/chiken build           # exports/all.html に書き出す
npx @kzmshx/chiken serve --edit    # 手元で編集画面を開く（http://127.0.0.1:5178/）
```

よく使うなら `npm install -g @kzmshx/chiken` で入れると、`chiken` だけで呼べます。[CUE](https://cuelang.org/) を入れておくと、書き出す前に schema の検査も流れます。構造と書き方は [docs/data-layout.md](docs/data-layout.md)、小さな例は [test/fixtures/root](test/fixtures/root) にあります。

## データフォルダの形

```txt
<データフォルダ>/
├── chiken.yaml        設定
├── areas.md           コンテキスト（組織・プロジェクト）と領域
├── problems/          課題（1 件 1 ファイル）
├── actions/           アクション（1 件 1 ファイル）
└── sources/           インプット（events/・series/・books/・items/<年>/）。知見はファイルにせず、インプットのノートの frontmatter に並べる
```

## CLI

`chiken [--root <データフォルダ>] [--json] <命令>`。一覧・検索・追加・つながりの付け外し・名前の変更・まとめる・消す・点検・書き出し・zip・編集画面を扱います。命令の一覧は `chiken help`、詳しくは [docs/data-layout.md](docs/data-layout.md#cli)。

## 開発

clone して動かすときは、[mise](https://mise.jdx.dev/)（Node と CUE を入れる）と pnpm を使います。

```sh
mise install
pnpm install                                   # git の hook（tools/hooks）も有効にする
pnpm chiken --root test/fixtures/root build     # 例のデータフォルダを書き出す（その場で画面を組み立てる）
```

```sh
pnpm lint      # 型と、コードの構成要素の境界（architecture/）を検査する
pnpm test      # 例のデータフォルダで、点検・書き換え・戻し・書き出し・グループと規則での除外・編集画面の守りを確かめる
pnpm diagram   # schema/model.cue から docs/domain-model.md を書き直す
pnpm leaks     # 公開してはいけない語がリポジトリに入っていないかを確かめる（CONTRIBUTING.md）
pnpm package   # npm に出す形に組み立てる（templates/ と dist/cli.mjs）
```

語の意味は [docs/glossary.md](docs/glossary.md)、構成は [CLAUDE.md](CLAUDE.md)、判断の記録は [docs/adr/](docs/adr/README.md)、文書の一覧は [docs/README.md](docs/README.md)。

## ライセンス

[MIT](LICENSE)
