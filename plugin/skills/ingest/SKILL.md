---
name: ingest
description: カンファレンス・ミートアップ・記事・動画・文書・調べたことを chiken のデータフォルダに取り込む - インプットのノートを作り、資料を読んで要点と知見を書き、課題に結び、点検して書き出すまで
allowed-tools: Read, Write, Edit, Glob, Grep, Bash, WebFetch, WebSearch, Agent
argument-hint: "<イベント|記事|動画|文書|メモ> <URL・ファイル・名前>"
---

# chiken への取り込み

手順の本体は、chiken の CLI が自分の版に合わせて出す。このスキルは、その手順への入口だけを持つ。

1. データフォルダの `AGENTS.md` か、開いているプロジェクトのルールが CLI の呼び方を決めていれば、それに従う（以下の `chiken` を読み替える）
2. `chiken agents` で全体の決まりを読み、続けて `chiken agents ingest` で取り込みの手順を読んで、それに従う
3. `chiken` が見つからなければ、止まって利用者に入れ方を示す。`npm install -g @kzmshx/chiken`、または mise なら `mise use -g npm:@kzmshx/chiken@latest`（どちらも Node 22 以上）。npx で代わりに動かさない
4. `chiken agents` が知らない命令として止まったら、CLI が `agents` より前の版で古い。止まって利用者に上げ方を示す（npm なら `npm install -g @kzmshx/chiken@latest`、mise なら固定している版を上げる）
