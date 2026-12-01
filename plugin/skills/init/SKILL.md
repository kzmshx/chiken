---
name: init
description: chiken のデータフォルダを新しく作る - 置き場所と題を決め、雛形を作り、コンテキスト（組織・プロジェクト）と領域を聞いて areas.md に書き、点検と書き出しまで通す
allowed-tools: Read, Write, Edit, Bash
argument-hint: "[<フォルダ>]"
---

# chiken のデータフォルダを作る

手順の本体は、chiken の CLI が自分の版に合わせて出す。このスキルは、その手順への入口だけを持つ。

1. データフォルダの `AGENTS.md` か、開いているプロジェクトのルールが CLI の呼び方を決めていれば、それに従う（以下の `chiken` を読み替える）
2. `chiken agents` で全体の決まりを読み、続けて `chiken agents init` でデータフォルダを作るの手順を読んで、それに従う
3. `chiken` が見つからなければ、止まって利用者に入れ方を示す。`npm install -g @kzmshx/chiken`、または mise なら `mise use -g npm:@kzmshx/chiken@latest`（どちらも Node 22 以上）。npx で代わりに動かさない
4. `chiken agents` が知らない命令として止まったら、CLI が `agents` より前の版で古い。止まって利用者に上げ方を示す（npm なら `npm install -g @kzmshx/chiken@latest`、mise なら固定している版を上げる）
