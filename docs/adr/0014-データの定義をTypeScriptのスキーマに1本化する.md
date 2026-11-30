---
status: accepted
date: 2026-11-30
components:
  - schema
  - model
  - data
  - devtools
---

# データの定義を TypeScript のスキーマに 1 本化し、CUE をやめる

0.1.5 で入れた。[ADR-0006](0006-ドメインモデルをCUEで定義する.md) を置き換える。

## 背景と問題

ドメインモデルは `schema/model.cue` と `check.cue` に書き、`cue vet` で検査してきた。npm で入れた環境には CUE がないので検査が飛ばされ、点検の結果が環境で変わっていた。0.1.3 で値と形の決まりを `node/root/check.ts` にも書いて結果をそろえたが、同じ決まりが 2 か所にあり、この先ずれていく。型（`src/types.ts`）も別に手で合わせている。

## 決めたこと

- データの定義（データフォルダの各ファイルの項目、組み立てた地図、`chiken.yaml`）を、TypeScript のスキーマのライブラリ（zod か valibot。0.2 の作業で決める）で 1 か所に書く
- 1 つの定義から次を作る
  - 実行時の検査（どの環境でも同じ結果）
  - TypeScript の型
  - JSON Schema（エディタの frontmatter の補完と警告、ほかの道具とスキルが読む形）
  - ドメインモデルの図と用語の表（日本語の名前はスキーマの説明として持つ）
- ファイルをまたぐ決まり（参照の切れ、前後の輪）は `check.ts` に置く
- `schema/*.cue` は外す。構造のモデル（`architecture/*.cue`、`pnpm arch`）は開発の道具なので CUE のまま残し、mise の CUE もそのために残す
- 定義は `schema/model.ts`（地図）、`schema/files.ts`（データフォルダの各ファイルの項目）、`schema/vocab.ts`（決まった値の一覧。画面も使うので zod を読まない）に分ける。JSON Schema は `schema/json/` に書き出し、npm のパッケージにも入れる

## 検討した案

- **`check.ts` を正本にし、CUE を図のためだけに残す** : 採らない。同じ決まりを 2 か所に書く形が続く
- **CUE を wasm で同梱する** : 採らない。パッケージが大きく遅くなり、型と JSON Schema は別に用意することになる

## 結果

- 検査・型・JSON Schema・図が 1 つの定義から出るので、ずれない
- `schema/model.cue`・`check.cue`・図を作る道具（`tools/diagram.ts`）の作り直しが要る
- zip に入れていた `model.cue` は、JSON Schema（`data/schema.json`）に置き換えた
- 点検の値と形のメッセージは、定義の日本語の名前と説明から作る（例: 「インプット conf/talk1 の受け取り方（taken）の値が違う: liev（live / watched / read / skimmed）」）
