---
name: cli
description: chiken のデータフォルダ（chiken.yaml のあるフォルダ）を CLI で扱う - 点検、地図の書き出しと編集モード、課題とアクションの追加・状態の変更・つながり、知見と課題の結び付け、試した結果の記録、人に配るエクスポートと zip。取り込みと新しいデータフォルダは、それぞれ ingest と init のスキル
allowed-tools: Read, Write, Edit, Glob, Grep, Bash
---

# chiken のデータフォルダを扱う

手順の本体は、chiken の CLI が自分の版に合わせて出す。このスキルは、その手順への入口だけを持つ。

1. データフォルダの `AGENTS.md` か、開いているプロジェクトのルールが CLI の呼び方を決めていれば、それに従う（以下の `chiken` を読み替える）
2. `chiken agents` で全体の決まりと主題の一覧を読み、頼まれたことに合う主題があれば `chiken agents <主題>` も読んで、それに従う（試した結果の記録は `record`、人に配る地図は `share`）
3. `chiken` が見つからなければ、止まって利用者に入れ方を示す。`npm install -g @kzmshx/chiken`、または mise なら `mise use -g npm:@kzmshx/chiken@latest`（どちらも Node 22 以上）。npx で代わりに動かさない
4. `chiken agents` が知らない命令として止まったら、CLI が `agents` より前の版で古い。止まって利用者に上げ方を示す（npm なら `npm install -g @kzmshx/chiken@latest`、mise なら固定している版を上げる）
