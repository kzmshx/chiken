---
status: accepted
date: 2026-12-01
components:
  - cli
  - data
  - devtools
---

# AI 向けの手順を CLI が出し、スキルは入口だけにする

> 入口の置き方（Claude Code ではプラグイン、ほかの道具には `~/.agents/skills/`）は、[ADR-0025](0025-入口のスキルはCLIが書く先を選んで置きプラグインをやめる.md) で改めた。手順を `chiken agents` が出すことは、この ADR のままとする。

AI 向けの手順を CLI のパッケージに入れ、`chiken agents [<主題>]` で動いている版に合わせて出す。Claude Code のプラグインのスキルは、その手順への入口だけを持つ。Claude Code 以外の AI の道具には、`chiken agents install` が共通の置き場所に同じ入口を書く。[ADR-0022](0022-Claude-Codeのプラグインを同じリポジトリに置きCLIと同じ版で出す.md) のうち、スキルが手順の本体を持ち、同じ版の CLI を npx で呼ぶところを改める。プラグインをこのリポジトリに置き、CLI と同じ版で出すことは ADR-0022 のままとする。

## 背景と問題

ADR-0022 では、スキルが手順を持ち、`npx -y @kzmshx/chiken@<版>` で同じ版の CLI を呼んだ。次の問題があった。

- **npx が auto mode で止められる** : Claude Code の auto mode の判定は、任意のパッケージを取ってきて動かせる npx を止めることがある。実際に `npx -y @kzmshx/chiken@0.2.4 …` が 2 回止められ、mise で入れた `chiken` は通った
- **スキルのない操作が覆えない** : スキルは init と ingest だけで、書き出し、状態の変更、つながり、配る地図といった頼み方では、AI が CLI の版も呼び方も知らない
- **入口と CLI を別々に上げると、ずれる** : マーケットプレイスの自動更新でプラグインが上がり、CLI は利用者が固定した版のまま残ることがある
- **Claude Code 以外の AI の道具に届かない** : スキルの形式（SKILL.md）は共通の規格で、Codex・GitHub Copilot・Cursor なども読む。プラグインという包みは Claude Code だけのもの

## 決めたこと

- CLI は、利用者が npm か mise で入れる。AI は `chiken …` を直接呼び、npx を通さない
- AI 向けの手順は `agents/<主題>.md` に置き、npm のパッケージに入れる。`chiken agents [<主題>]` が、動いている CLI の版を埋めて出す。主題は `overview`（全体の決まりと主題の一覧）・`init`・`ingest`・`record`・`share`
- 入口のスキルは `plugin/skills/` が正本で、中身は「いつ呼ぶか」の説明と、「`chiken agents <主題>` を読んで従う」だけにする。`cli` の入口を足し、取り込みと作成以外の操作を受ける
    - Claude Code では、プラグインとして入る
    - ほかの AI の道具には、`chiken agents install` が `~/.agents/skills/chiken-<名前>/SKILL.md` に書く。Claude Code の置き場所には書かないので、プラグインの入口と並ばない。書いたものには印を付け、印のない同じ名前のスキルがあれば何も書かずに止める。`uninstall` は印のあるものだけを消す
    - CLI が見つからないときと、`chiken agents` のない古い CLI のときは、入れ方・上げ方を示して止まる。npx で代わりに動かさない
- `chiken init` は、データフォルダに `AGENTS.md`（`chiken agents` を読め、の 1 行）と、それを読み込む `CLAUDE.md` を置く。前からあるデータフォルダに流すと、雛形のうちないものだけを置き、あるものは書き換えない。`AGENTS.md`・`CLAUDE.md` がもとからあって導線がなければ、末尾に足す。導線がないと点検が知らせる。chiken はこの 2 つを読まないので、形式の版には入れない（版を上げると、どのデータフォルダも移し替えるまで書き出せなくなる）
- スモークテストで、手順と入口に書いた命令とオプションが CLI のヘルプにあることを確かめる
- CI で、スモークテストとパッケージを入れて試すジョブを、Linux・macOS・Windows で流す

## 検討した案

- **ADR-0022 のまま（スキルが手順を持ち、npx で同じ版の CLI を呼ぶ）** : 採らない。auto mode で止まり、スキルのない操作では版がずれる
- **プラグインに CLI を同梱する（`bin/` に置くか、`${CLAUDE_PLUGIN_ROOT}` のパスで呼ぶ）** : 採らない。CLI が届くのは Claude Code だけで、`bin/` を置いたプラグインは claude.ai と Cowork に入らない。写真の縮小に使う sharp の機種ごとのバイナリを持てない
- **CLI がスキルの本体を書き出す（`chiken skills install`）** : 採らない。CLI を上げてから書き出し直すまで、スキルが古いまま残る。本体を `chiken agents` の出力に移せば、入口はほとんど変わらず、入れ直さずに済む
- **データフォルダの `package.json` で CLI の版を固定する** : 今は採らない。ノートのフォルダに `node_modules` を置くことになる。チームで同じデータフォルダを扱う形に進んだら考える

## 結果

- 手順は動いている CLI が出すので、入口と CLI を別々に上げても、手順と CLI の版はずれない。新しい機能は、CLI を上げるまで使えない
- 利用者は、CLI と入口（Claude Code ならプラグイン、ほかなら `chiken agents install`）の 2 つを最初に入れる。入口はほとんど変わらないので、更新は CLI だけで済む
- AI が手順を読むのに、`chiken agents` を呼ぶ 1 回が増える
- プラグインだけを入れて CLI を入れていない人は、npx で動いていたのが、入れ方を示されて止まるようになる
