---
status: accepted
date: 2026-11-30
components:
  - cli
  - server
---

# CLI を「名詞 動詞」の形にそろえ、JSON を版付きの約束にする

0.2 で入れる。今の書き方は 0.x の間は別名として動かし、1.0 で外す。

> 別名は 1.0 を待たず、0.6.0 で外した。使っているのが作者と 1 つの環境だけで、その環境の呼び方は 0.4.0・0.5.0 の移し替えで新しい書き方に直したため。残すと、命令の読み替えと案内の分だけ CLI の入口が二重になる。

## 背景と問題

CLI を一番多く使うのは AI（Claude Code のスキル）である。今の CLI は次の点で迷いやすく、壊しやすく、結果を確実に読めない。

- 命令の形が混ざっている（`new problem` と `source add`、`ls problems` と `insight set`）
- `link <後> <前>` の引数の順が、表示の矢印（前 → 後）と逆
- `--json` の形が命令ごとに違い、エラーは日本語の文だけで返り、`build --json` は普通の文を返す
- 終了コードは成功と失敗の 2 つしかない
- 課題のつながりは `up`・`down`、アクションのつながりは `from`・`to` と、同じものの名前がそろっていない
- 書き換えを試す手段（dry-run）と、複数の書き換えをまとめて流す手段がない

## 決めたこと

文法:

- 種類ごとの命令は「名詞 動詞」にする。`problem add|ls|set|rename|rm`、`action add|ls|set|rename|rm`、`source add|ls|set|rm|mv`、`insight add|ls|set|merge|rm`、`collection add|ls`、`area add|ls`
- `problem add`・`action add` は `--origin`（`self` か `ai`）を省けない。AI が足したものを自分のものと取り違えないため（0.1 の `new` は省くと `ai`）
- 種類をまたぐ命令は名詞を付けない。`show`・`search`・`link`・`unlink`・`tag`・`untag`・`check`・`build`・`release`・`serve`・`init`・`migrate`・`apply`
- つながりは `link --from <前> --to <後>` と名前付きで渡す（今の順で書いても黙って逆にならず、エラーになる）
- 今の書き方は 0.x の間は別名として動かし、使うと新しい書き方を案内する

JSON:

- `--json` はすべての命令で同じ封筒を返す: `{version, ok, data, error: {code, message, id, file}, check: {rolledBack, findings: [{code, level, id, file, message}]}}`
- エラーと点検の結果に、英語の安定したコードを付ける。文（`message`）は人が読むためのもので、変わりうる
- 終了コード: 0 成功、1 使い方の誤り、2 見つからない、3 点検で止めて戻した、4 ほかの書き換えと競合した
- つながりの名前は `from`（前）・`to`（後）にそろえる
- 封筒の `version` が変わらない限り形を壊さないと、README と docs に書く

AI が安全に使うための機能:

- 書き換える命令はすべて `--dry-run` を受け付け、変わるファイルと中身を見せて書かない
- `apply <ファイル>`（JSON か NDJSON）で、複数の書き換えを 1 回のトランザクション（1 回の lock と 1 回の点検）で流す。途中で失敗したらすべて戻す
- 同じ命令を繰り返しても安全にし、変化がなければ `changed: false` を返す
- 命令ごとのヘルプ（`chiken problem add --help`）に使い方の例を載せる

## 検討した案

- **今の「動詞 名詞」のまま足していく** : 採らない。すでに形が混ざっていて、命令が増えるほど覚えにくい
- **JSON を約束にしない** : 採らない。スキルが出力を読むので、形が変わるとスキルが黙って壊れる
- **`link` の位置引数の順だけを入れ替える** : 採らない。今の順で書いた命令が、黙って逆のつながりを作る

## 結果

- スキルは文ではなくコードで判断でき、`--dry-run` と `apply` で大きな取り込みを安全に流せる
- 別名を 0.x の間残すので、今のスキルと手順はすぐには壊れない
- `docs/data-layout.md` の CLI の節と、プラグインのスキルを書き直す必要がある
