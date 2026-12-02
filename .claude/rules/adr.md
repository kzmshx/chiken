---
paths:
  - "docs/adr/**"
  - "src/**"
  - "node/**"
  - "tools/**"
  - "schema/**"
  - "architecture/**"
---

# 判断の記録（ADR）

判断は `docs/adr/NNNN-<題>.md` に 1 判断 1 ファイルで残す。コードとのつなぎ方は [ADR-0001](../../docs/adr/0001-判断をADRとして残し構造のモデルとつなぐ.md)。

- **書くとき** : 採らなかった案があり、後から「なぜ今の形か」を問われうる判断。画面の細かな調整や不具合の修正には書かない
- **形** : frontmatter に `status`（proposed / accepted / superseded / deprecated）・`date`（判断した日）・`components`（関わる構成要素。`architecture/chiken.ts` の id）。任意で `stories`（関わるストーリー。`architecture/stories.ts` の id）、`commits`（関わるコミット）、覆したら `superseded-by`。本文は「背景と問題」「決めたこと」「検討した案」「結果」
- **構造のモデル** : ファイルを足したら、`architecture/chiken.ts` のどれかの構成要素の範囲に入れる。構成要素をまたぐ import を足すなら、依存してよい先に書く（意図して足すときだけ）
- **ストーリー** : 機能や画面を足すときは、`architecture/stories.ts` のどのストーリーのためかを確かめ、なければ足す。見るもの・判断の材料はドメインモデルの名前と項目で書き、地の文の語は `{Problem}` の形で埋め込む（ADR-0033）。公開リポジトリなので一般化して書く
- **覆すとき** : 古い ADR は書き換えず `status: superseded` と `superseded-by` にし、本文の先頭に後継の番号を書く
- **コードから引く** : `pnpm arch why <ファイル>` で、そのファイルが入る構成要素と、そこに関わる ADR の題・パス（と、書いてあればコミット）を出す。ファイルを直す前に一度引き、判断に反する変更なら ADR を先に直す
- **検査** : 変更したら `pnpm arch`（`pnpm lint` にも入っている）を流す。ずれていれば止まり、通れば `docs/architecture.md`・`docs/adr/README.md`・`docs/stories.md` を書き直す
- **公開リポジトリとして** : ADR に実データ（自分や勤め先の課題・知見の中身）を書かない。例は架空の名前で書く
