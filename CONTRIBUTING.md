# Contributing

## 実データを入れない

chiken は、使う人のデータフォルダを読んで書き出す道具で、リポジトリにはデータを置かない。

- 自分や勤め先の知見・課題・アクション、書き出した HTML、会場の写真、配る zip をコミットしない
- 例やテストは架空の名前で書く（`test/fixtures/root` の Acme、Example Conf）
- エクスポートの作業場所（`.cache/`）と、npm に出す前に作るもの（`templates/`・`dist/`）は `.gitignore` で外してある

## 漏洩の検査

`tools/leaks.ts`（`pnpm leaks`）が、リポジトリのファイルに公開してはいけない語が入っていないかを確かめる。

- 語はリポジトリの外に置く。手元ではリポジトリの直下の `.leakwords`（1 行 1 語、`re:` で始まると正規表現。`.gitignore` で外してある）、CI ではシークレット `LEAK_PATTERNS`（改行区切り）
- 語がなくても、手元のホームのパス（`/Users/<名前>/`）と秘密の鍵の形は止める
- `pnpm install` で pre-commit の hook（`tools/hooks/pre-commit`）が入り、コミットしようとしている変更を確かめる
- 公開の前や、履歴に入っていないかを確かめたいときは `pnpm leaks --history`
- CI は gitleaks で秘密の値（トークン・鍵）も確かめる

## 変更の流れ

1. `pnpm lint` と `pnpm test` を通す
2. 判断を伴う変更は ADR を書く（`.claude/rules/adr.md`）
3. Conventional Commits でコミットする（`.claude/rules/commits.md`）

## npm に出す

release-please と npm の trusted publishing で出す。手元での `npm publish` は要らない。

1. PR の題を Conventional Commits で書いて squash でマージする（`feat` で minor、`fix` で patch。0.x のうちは破壊的な変更も minor）
2. release-please が、版と CHANGELOG を上げる PR を作る。中身を確かめてマージする
3. GitHub Release ができ、`publish.yml` が画面の雛形と CLI を組み立てて、npm に下書き（`npm stage publish`、provenance つき）として置く
4. npm のサイト（npmjs.com）で下書きを開くか、 `npm stage approve <id>` で、2 段階認証つきで承認すると公開される。公開されたら `npx -y @kzmshx/chiken@<版> --help` で確かめる

ワークフローに `npm publish` を許していないので、ワークフローや依存が乗っ取られても、承認なしには版が出ない。置き直すときは `gh workflow run publish.yml`

AI 向けの手順（`agents/`）は npm のパッケージに入り、`chiken agents` が版を埋めて出す。Claude Code のプラグイン（`plugin/`）は手順への入口だけを持ち、release-please が `plugin.json` の版を CLI と同じに上げる。スモークテストが、手順と入口に書いた命令とオプションが CLI にあることを確かめる。このリポジトリがマーケットプレイスを兼ね（`.claude-plugin/marketplace.json`）、`plugin/` を指している。CI が `claude plugin validate` でマーケットプレイスとプラグインを確かめる（ADR-0022・ADR-0023・ADR-0024）。

版を指定して切るときは、squash の本文に `Release-As: x.y.z` を書く。CI の `package` ジョブが、PR ごとにパッケージを入れて `init`・`check`・`build`・`release` まで通す。
