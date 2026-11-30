# chiken

<img src="src/favicon.svg" width="64" height="64" alt="" align="right" />

カンファレンスや記事で拾った知見を、自分が向き合っている課題とつないで、1 枚の HTML の地図にする CLI です。報告会で知見を紹介するときにも、頭の中にある課題の地図を人に説明するときにも、同じ地図を使えます。

![課題のマップと、選んだ課題の詳細](docs/images/map.png)

（[examples/acme](examples/acme) を書き出したものです。課題どうしの前後を線で結び、選んだ課題の前にある課題、アクション、手がかりになる知見を右に出しています）

## なぜ作ったか

知見を紹介するときと、自分の課題を説明するときでは、同じ材料を逆の向きからたどります。紹介ならインプット（登壇や記事）から、説明なら課題から。どちらの場面でも、最後は「その根拠はどこで聞いた話か」まで戻れる必要があります。chiken は、その両方を 1 枚の地図に入れておくための道具です。

chiken 自体はデータを持ちません。自分の Markdown のフォルダを読んで書き出すだけなので、ほかの人も、自分の課題とアクションを同じ見た目の地図にできます。

## クイックスタート

Node 22 以上があれば、clone せずに使えます。まず、データフォルダの雛形を作ります。

```sh
npx @kzmshx/chiken init my-map
cd my-map
```

`areas.md` に、課題が属するコンテキスト（勤め先やプロジェクト）と、課題を分ける領域を書いたら、点検して書き出します。

```sh
npx @kzmshx/chiken check     # エラー 0、警告 0
npx @kzmshx/chiken build     # exports/all.html ができる
```

`exports/all.html` はブラウザで開くだけで読めます。サーバーは要りません。つながりを画面から付け外ししたいときは、`npx @kzmshx/chiken serve --edit` で手元に編集画面を開きます。

よく使うなら `npm install -g @kzmshx/chiken` で入れると、`chiken` だけで呼べます。[CUE](https://cuelang.org/) を入れておくと、書き出す前に schema の検査も流れます。

## 書くもの

課題は 1 件 1 ファイルです。frontmatter に機械が読む項目を、本文に文章を書きます。

```markdown
---
id: P07
area: release
origin: self
before:
  - {id: P03, kind: pre, reason: テストが速くならないと、毎日は出せない}
---

# リリースの日を自由に選びたい

## 今の状態

- 週 1 回のまとめてのリリースだけ
```

知見はファイルにせず、インプット（登壇・記事・動画・メモ）のノートの frontmatter に並べ、どの課題の手がかりになるかを書きます。

```yaml
id: conf/talk3
medium: talk
taken: skimmed            # 資料だけ読んだ
insights:
  - {n: 1, text: E2E を 8 並列にし、落ちるテストを別の列に隔離して、40 分が 15 分になった。, kind: fact, author: external, problems: [P03, P07]}
```

ID の振り方、ファイルの置き場所、ほかの項目は [docs/data-layout.md](docs/data-layout.md) にあります。手で直してもかまいませんが、ID を振る、つながりを付ける、名前を変えるといった操作は CLI に任せると、書き換えたあとに点検し、壊れていたら元に戻してくれます。

```sh
chiken new problem --name リリースの日を自由に選びたい --area release --now "週 1 回のまとめてのリリースだけ" --origin self
chiken link P07 P03 --kind pre --reason "テストが速くならないと、毎日は出せない"
chiken tag conf/talk3#1 P07
```

## 見せる相手ごとに絞る

チームに配る地図に、個人のメモや社外に出せない話を入れたくないことがあります。そういうものには `groups: [private]` を付けておき、配る書き出しで外します。言い換えと、残っていたら書き出しを止める語は、名前を付けた規則にまとめます。

```yaml
rules:
  team:
    replace:
      - [社内の通称, 正式名]
    forbid: [private/]
exports:
  - name: all
    title: 自分用の地図
    out: exports/all.html
  - name: conf-team
    title: Example Conf の知見まとめ
    sources: [conf]
    exclude: [private]
    firsthand: true       # 自分で聴いた・観た・読んだものの知見だけ
    rules: team
    out: exports/conf-team.html
```

## AI と使う

CLI は、人より AI が叩くことを前提にしています。`chiken help` に命令の一覧があり、`--json` を付けると結果を JSON で返します。Claude Code なら、取り込みの手順をまとめたプラグインがあります。

```sh
/plugin marketplace add kzmshx/claude-plugins
/plugin install chiken@kzmshx
```

`/chiken:init` でデータフォルダを作り、`/chiken:ingest` で登壇や記事を取り込みます。資料を読んで要点と知見を書き、課題に結ぶところまでやりますが、新しい課題やアクションは候補として見せるだけで、勝手には足しません。

## できないこと

- 書き出した地図の上では、文章を直せません。文章はエディタで、つながりは編集画面か CLI で直します
- 会場の写真は撮影時刻でセッションに割り当てるので、時刻のない写真は割り当てられません
- zip を作る `chiken release` は `zip` コマンドを使います。Windows では試していません
- まだ 0.1 です。データフォルダの形を変えることがあり、そのときは移し替えの手順を書きます

## 開発

clone して動かすときは、[mise](https://mise.jdx.dev/)（Node と CUE を入れる）と pnpm を使います。

```sh
mise install
pnpm install                                   # git の hook（tools/hooks）も有効にする
pnpm chiken --root examples/acme build          # 例を書き出す（その場で画面を組み立てる）
pnpm lint && pnpm test
```

語の意味は [docs/glossary.md](docs/glossary.md)、構成は [CLAUDE.md](CLAUDE.md)、判断の記録は [docs/adr/](docs/adr/README.md)、貢献の決まりは [CONTRIBUTING.md](CONTRIBUTING.md) にあります。

## ライセンス

[MIT](LICENSE)
