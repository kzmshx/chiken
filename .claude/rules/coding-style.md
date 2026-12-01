---
paths:
  - "src/**/*.ts"
  - "src/**/*.tsx"
  - "node/**/*.ts"
  - "tools/**/*.ts"
  - "test/**/*.ts"
---

# TypeScript / React の書き方

- 型は `schema/types.ts` に集める。データフォルダの形が変わったら、`schema/model.ts`（地図）と `schema/files.ts`（ファイル）を直し、`node/root/read.ts` をそろえる。`schema/types.ts` の地図の型は schema から作る。決まった値と表示名は `schema/vocab.ts` に置き、画面・CLI・レポートが同じものを使う。`node/` は `src/` を読まない
- 状態は `src/state.tsx` の 1 か所で持つ。表示ごとに選択や絞り込みを二重に持たない
- 見た目は Tailwind のクラスと `src/index.css` の CSS 変数で書く。色の値をコンポーネントに直接書かない（領域の色は `col(ci)` と `--c`）
- ボタン・チップ・バッジ・ID は `src/components/ui.tsx` の部品を使う。同じ見た目を別の場所で書き直さない
- アイコンは lucide-react を `ICON`（16px、線の太さ 2）で使う。アイコンと文字の間隔は `gap-1.5`
- 文言は日本語の一般語にする。個人用語やプロジェクトの愛称を画面の文言に入れない（データ側の文言はデータフォルダの記述が正）
- コメントは日本語で、なぜそう書くかだけを書く
- Node の側は、データフォルダの読み書きを `node/root/`、エクスポートを `node/export/` に置く。書き換えは必ず `node/root/tx.ts` のトランザクションを通す
- 例やテストに実データを書かない（CONTRIBUTING.md）
