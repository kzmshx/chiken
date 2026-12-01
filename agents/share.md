---
about: 人に配る地図を作る。エクスポートの範囲、見せたくないもの、言い換えの規則、配る zip
---

# 人に配る地図を作る（chiken {{version}}）

全体の決まりは `chiken agents` にある。先に読んでいなければ読む。エクスポートの項目は、data-layout.md の「設定」に従う。

## エクスポートを足す

`chiken.yaml` の `exports` に 1 つ足す。`name`・`title`・`out` のほかに、範囲を次の項目で決める。

- `sources` : まとまりかインプットの ID で絞る（省略はすべて）
- `contexts` : コンテキストで絞る
- `problems` : `all` か `linked`（範囲の知見に結ばれた課題だけ）
- `firsthand: true` : 自分で聴いた・観た・読んだインプットの知見だけにする（受け取り方が `skimmed` のものを外す）

## 見せたくないものを外す

- 配りたくない知見・インプット・課題・アクションに `groups: [private]` を付ける
    - 知見: `chiken insight set <インプット>#<n> groups private`（知見の `groups` は置き換えになるので、今の値があれば並べて書く）
    - インプット・課題・アクション: `chiken <source|problem|action> set <ID> groups private --add`
- エクスポートに `exclude: [private]` を書いて外す。特定のグループだけを残すなら `include`
- インプットの本文には、外した知見の中身や利用者のメモが残りうる。本文を配らないなら `body: false` を書く。グループで絞るエクスポートで `body` を書いていないと、点検で知らせる
- どれを `private` にするかは利用者が決める。AI は候補を見せる

## 言い換えの規則

`chiken.yaml` の `rules` に名前を付けて置き、エクスポートの `rules` で指す。

- `replace` : 言い換え（社内の呼び名を一般の語に、など）
- `drop` : 含む文を外す語
- `forbid` : 含む文を外し、それでも残っていたらエクスポートを止める語

## 書き出して確かめる

1. `chiken check` を流す。エラーは直してから進む
2. `chiken build <エクスポートの名前>` で書き出す
3. 規則を当てたエクスポートで、止める語が残って止まったら、その知見に `groups: [private]` を付けるか、規則の `replace` に言い換えを足すかを利用者に聞く。止める語を消して通さない
4. 書き出した HTML を `chiken serve --export <エクスポートの名前>` で開き、利用者に見てもらう

## 配る zip

エクスポートに `release: {name: …, title: …, version: …}` を書き、`chiken build` のあとに `chiken release <エクスポートの名前>` を流す。書き出した HTML と同じフォルダに `<name>-site.zip` ができる（地図・レポート・写真）。zip を送るのは利用者で、AI は送らない。
