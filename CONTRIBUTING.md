# Contributing

## 実データを入れない

chiken は、使う人のデータフォルダを読んで書き出す道具で、リポジトリにはデータを置かない。

- 自分や勤め先の知見・課題・アクション、書き出した HTML、会場の写真、配る zip をコミットしない
- 例やテストは架空の名前で書く（`test/fixtures/root` の Acme、Example Conf）
- 書き出しの作業場所（`.cache/`）と、npm に出す前に作るもの（`templates/`・`dist/`）は `.gitignore` で外してある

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

1. `package.json` の `version` を上げる
2. `npm publish`（`prepack` で `pnpm package` が流れ、画面の雛形と CLI を組み立てる）
3. `npx @kzmshx/chiken@<版> --help` で入ったかを確かめる

CI の `package` ジョブが、パッケージを入れて `init`・`check`・`build`・`release` まで通す。
