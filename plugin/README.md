# chiken

[chiken](https://github.com/kzmshx/chiken) を Claude Code から使うためのプラグインです。chiken は、知見・課題・アクションを Markdown のフォルダに置き、つながりをたどれる地図を 1 枚の HTML に書き出す CLI です。

## 入れる

先に CLI を入れます（Node 22 以上）。

```sh
npm install -g @kzmshx/chiken
# mise で管理するなら
mise use -g npm:@kzmshx/chiken@latest
```

そのうえでプラグインを入れます。

```sh
/plugin marketplace add kzmshx/claude-plugins
/plugin install chiken@kzmshx
```

## スキル

どのスキルも入口だけを持ち、手順の本体は CLI が自分の版に合わせて出します（`chiken agents`）。CLI を上げれば、手順も上がります。

| スキル | すること |
| :- | :- |
| `/chiken:init [<フォルダ>]` | データフォルダの雛形を作り、コンテキスト（組織・プロジェクト）と領域を決め、点検と書き出しまで通す |
| `/chiken:ingest <種類> <URL・ファイル・名前>` | カンファレンス・記事・動画・文書・調べたことをインプットとして取り込み、要点と知見を書いて課題に結ぶ |
| `/chiken:cli` | それ以外の操作。点検、書き出し、編集モード、課題とアクションの状態やつながり、試した結果の記録、人に配る地図 |

CLI が見つからないときや、`chiken agents` のない古い CLI のときは、スキルは入れ方・上げ方を示して止まります。

## データフォルダ固有の決まり

データフォルダの `AGENTS.md`（`chiken init` が作る）に、CLI の呼び方（clone から動かすなど）、自分のメモの引き方、見せたくないものの扱いなどを書けます。スキルはそれに従います。

## ライセンス

MIT
