# chiken

[chiken](https://github.com/kzmshx/chiken) のデータフォルダを作り、知見を取り込むための Claude Code プラグインです。chiken は、知見・課題・アクションを Markdown のフォルダに置き、つながりをたどれる地図を 1 枚の HTML に書き出す CLI です。

## 入れる

```sh
/plugin marketplace add kzmshx/claude-plugins
/plugin install chiken@kzmshx
```

CLI は npm の `@kzmshx/chiken` です（Node 22 以上）。入れていないか版が違えば、スキルが同じ版を `npx` で呼びます。

## スキル

| スキル | すること |
| :- | :- |
| `/chiken:init [<フォルダ>]` | データフォルダの雛形を作り、コンテキスト（組織・プロジェクト）と領域を決め、点検と書き出しまで通す |
| `/chiken:ingest <種類> <URL・ファイル・名前>` | カンファレンス・記事・動画・文書・調べたことをインプットとして取り込み、要点と知見を書いて課題に結び、点検して書き出す |

## データフォルダ固有の決まり

データフォルダに `AGENTS.md` を置くと、スキルはそれを読んで従います。CLI の呼び方（clone から動かすなど）、自分のメモの引き方、見せたくないものの扱いなどを書けます。

## 対応する CLI

プラグインは chiken のリポジトリの `plugin/` にあり、CLI と同じ版で出します。スキルは、自分と同じ版の CLI（`npx -y @kzmshx/chiken@<版>`）と、同じ版の文書を使います。

## ライセンス

MIT
