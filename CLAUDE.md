# chiken Project Guide

イベントの登壇・記事・動画・調べたことから拾った知見を、課題に結び付けた地図にして書き出す道具。データは決まった構造の Markdown のフォルダ（データフォルダ）に置き、chiken はそれを読み書きして、1 枚の HTML と配る zip を書き出す。このリポジトリにデータは置かない（例は架空の `test/fixtures/root` だけ）。

## Quick Start

前提: mise（Node）、pnpm。

```bash
mise install && pnpm install
pnpm chiken --root test/fixtures/root check
pnpm chiken --root test/fixtures/root build
pnpm lint && pnpm test
```

### Development Workflow

1. 変更を加える前に、PDD で plan を立てユーザー承認を得る（`.claude/rules/local/pdd.md`。個人の overlay で、無ければ飛ばす）
2. 機能を改修するときは、どのストーリー（[docs/stories.md](docs/stories.md)、正本は `architecture/stories.ts`）のための変更かを先に確かめ、なければ足す。次に、ドメインモデルの修正とリファクタリングから入る。先に `schema/`（地図の形・ファイルの形・値の一覧）と、それを読むコードを新しいモデルに組み直し、`pnpm diagram` で図と JSON Schema を更新してから、機能を足す。機能を足しながらモデルを継ぎ足さない
3. `pnpm lint`（型と、コードの構成要素の境界）と `pnpm test`（例のデータフォルダの写しで CLI を流すテスト。1 つのファイルだけなら `node --import tsx --test test/<領域>.test.ts`）
4. 画面に触る変更は、例のデータフォルダで書き出し、すべてのページをライトとダーク、幅 1000・1280・1600 で撮って確かめる（`pnpm shots`。[.claude/rules/ui.md](.claude/rules/ui.md)）
5. Conventional Commits でコミット（[.claude/rules/commits.md](.claude/rules/commits.md)）

## Coding Guidelines (Quick Reference)

- [.claude/rules/commits.md](.claude/rules/commits.md) - コミットメッセージ形式
- [.claude/rules/coding-style.md](.claude/rules/coding-style.md) - TypeScript / React の書き方
- [.claude/rules/ui.md](.claude/rules/ui.md) - 画面の基準と、出す前の自己レビュー
- [.claude/rules/adr.md](.claude/rules/adr.md) - 判断の記録（ADR）と、コードとのつなぎ方
- [CONTRIBUTING.md](CONTRIBUTING.md) - 公開リポジトリとして守ること（実データを入れない、漏洩の検査）

No emojis in CLAUDE.md or `.claude/` files.

---

## 構成

```txt
node/                 Node の側（CLI・データフォルダの読み書き・エクスポート・編集モードのサーバー）
  cli.ts              CLI の入口（pnpm chiken）
  serve.ts            編集モードのサーバー（chiken serve --edit）
  root/               データフォルダを読む（read.ts）、書き換えのトランザクション（tx.ts）、点検（check.ts）、書き換えの命令（ops.ts）、雛形（init.ts）
  export/             エクスポート: Payload の組み立て（payload.ts）、範囲と書き換え（scope.ts）、写真（photos.ts）、
                      図の座標（flow.ts）、画面の雛形への差し込み（app.ts）と雛形の組み立て（template-build.ts）、エクスポート（build.ts）、
                      レポート（report.ts）、zip（release.ts）
  lib/                リポジトリの位置（paths.ts）
src/                  画面（React）。1 枚の HTML にビルドする
  App.tsx state.tsx edit.tsx   骨組み、画面の状態、編集モードの仕組み
  model/              型から画面が引きやすい形への組み直し（map.ts）、インプットの語彙（source.ts）、図の座標の型（flow.ts）
  views/              場面とページ（ホーム・計画・着手・地図の課題とアクション・ライブラリのインプットと知見。ADR-0031）
  components/         部品。panel/（詳細の欄）、graph/（マップの図）、ui.tsx（共通の部品）、controls.tsx（操作の部品の土台。React Aria を読むのはここだけ。ADR-0040）
schema/               データの定義（zod）。地図（model.ts）、ファイル（files.ts）、値の一覧（vocab.ts）、JSON Schema（json/）
architecture/         構造のモデル（model.ts・chiken.ts。コードの構成要素と依存してよい向き）とストーリー（stories.ts）。tools/arch.ts が検査し、docs/architecture.md と docs/stories.md を書き出す
tools/                開発の道具（arch.ts・bench.ts・diagram.ts・lang.ts・leaks.ts・logo.mjs・package.ts・shots.ts、hooks/）
test/                 領域ごとのテスト（<領域>.test.ts。共有の道具は helpers.ts）と、架空の例のデータフォルダ（fixtures/root、古い形式の fixtures/legacy）
docs/                 文書（docs/README.md に一覧）
agents/               AI 向けの手順（chiken agents が版を埋めて出す）と、入口のスキル（skills/。chiken skill install --to claude|agents が AI の道具の置き場所に置く）。npm のパッケージに入る
templates/ dist/      npm に出す前に pnpm package が作る（画面の雛形と、まとめた CLI。コミットしない）
```

## 常に効く前提

- **リポジトリに実データを入れない。** 自分や勤め先の知見・課題・書き出した HTML・写真をコミットしない。例は架空の名前（Acme、Example Conf）で書く。`pnpm leaks` と pre-commit の hook が、手元の `.leakwords` の語を止める
- **データフォルダの構造は使う人との約束。** 変えるときは ADR を書き、[docs/data-layout.md](docs/data-layout.md) と `test/fixtures/root` を直し、移し替えの手順を用意する
- **GitHub Actions の action は `.github/workflows/actions.lock` で固定する。** `uses:` には版のタグを書き、SHA は書かない。action を足す・上げるときは `gh actions-lock` を流して lock を書き直す。check が `gh actions-lock --verify` でずれを落とす
- **配るエクスポートは人に見せる。** グループでの除外、言い換え、外す語、止める語は `chiken.yaml` の `rules` と `node/export/scope.ts` が持つ（ADR-0011）。規則の当て方を変えたら `test/export.test.ts` の除外の確かめも直す

## Local Context

[CLAUDE.local.md](CLAUDE.local.md) が存在すれば読み込むこと。
