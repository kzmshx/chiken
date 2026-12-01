---
status: accepted
date: 2026-12-01
components:
  - cli
  - devtools
---

# 入口のスキルは CLI が Claude Code の置き場所に置き、プラグインをやめる

Claude Code のプラグインとマーケットプレイスをやめる。入口のスキル（`chiken-init`・`chiken-ingest`・`chiken-cli`）は `agents/skills/` に置いて npm のパッケージに入れ、`chiken agents install` が Claude Code の置き場所（`~/.claude/skills/`）に書く。[ADR-0022](0022-Claude-Codeのプラグインを同じリポジトリに置きCLIと同じ版で出す.md) と [ADR-0024](0024-このリポジトリをプラグインのマーケットプレイスにする.md) を置き換え、[ADR-0023](0023-AI向けの手順をCLIが出しスキルは入口だけにする.md) の入口の置き方を改める。

## 背景と問題

ADR-0023 で、手順は `chiken agents` が出し、スキルは入口だけになった。そのあとも入口は 2 通りで配っていた。Claude Code にはプラグイン（マーケットプレイスは ADR-0024 でこのリポジトリ）、ほかの AI の道具には `chiken agents install` が `~/.agents/skills/` に書いた。

- 使っているのは Claude Code だけで、`~/.agents/skills/` を読む道具の利用者はいない
- プラグインは CLI とは別の成果物で、マーケットプレイスと版の管理が別に要る。入口は中身がほとんど変わらないので、別に配って更新する理由がない
- 2 通りあるために、同じ置き場所に入口が 2 つ並ばないよう書き先を分ける、という扱いが要っていた

## 決めたこと

- 入口のスキルの正本を `agents/skills/<名前>/SKILL.md` に置き、npm のパッケージに入れる
- `chiken agents install` は、既定で `~/.claude/skills/chiken-<名前>/SKILL.md` に書く（`--dir` で変えられる）。印のない同じ名前のスキルがあれば何も書かずに止め、`uninstall` は印のあるものだけを消す。入口がこの版と違えば、`chiken agents` が入れ直しを知らせる
- プラグイン（`plugin/`）とマーケットプレイス（`.claude-plugin/marketplace.json`）は消す。release-please で `plugin.json` の版を上げることもやめる
- ほかの AI の道具の置き場所には、使う人が出てきたときに書き先を足す

## 検討した案

- **プラグインを Claude Code の入口として残し、installer はほかの道具だけにする（0.3.0 の形）** : 採らない。使われていない道具のために仕組みを 2 つ持ち、配るものも 2 つになる
- **入口のスキルをなくし、`chiken help` と指示ファイルの 1 行で手順に辿らせる** : 採らない。名前を出さずに頼んだときに、AI が chiken を選べなくなる

## 結果

- 配るものは CLI 1 つになる。利用者は CLI を入れて `chiken agents install` を 1 回流す
- 呼び方は `/chiken:ingest` から `/chiken-ingest` に変わる
- プラグイン `chiken@chiken` を入れていた人は、外してから `chiken agents install` を流す
