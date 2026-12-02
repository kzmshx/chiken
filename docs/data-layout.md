# データフォルダの構造

chiken が読み書きするデータフォルダ（root）の決まり。語の意味は [glossary.md](glossary.md)、型の正本は [schema/model.ts](../schema/model.ts) と [schema/files.ts](../schema/files.ts)（JSON Schema は [schema/json/](../schema/json)）、判断の理由は [ADR-0002](adr/0002-データは決まった構造のMarkdownのフォルダに置く.md)・[ADR-0005](adr/0005-インプットを媒体とまとまりと受け取り方で持つ.md)・[ADR-0016](adr/0016-日時を1つにまとめ値の一覧を足せるようにする.md)。ここはファイルの置き方と書き方を決める。

データフォルダは、決まった構造を持つ Markdown のフォルダである。どこに置いてもよく、どのエディタで直してもよい。chiken はデータフォルダを読んで地図を組み立て、HTML と zip を書き出す。例は [examples/acme](../examples/acme) にある（テストに使う最小の例は [test/fixtures/root](../test/fixtures/root)）。

## ディレクトリ

```txt
<データフォルダ>/
├── chiken.yaml                設定
├── areas.md                   コンテキスト（context）と領域（area）
├── priority.md                どこから手を付けるかの AI の提案（任意）
├── problems/                  課題（1 件 1 ファイル）
│   └── P01 画面と API が分かれていない.md
├── actions/                   アクション（1 件 1 ファイル）
│   └── A001 1 画面だけ API に切り出す.md
├── sources/                   インプット（知見を拾った登壇・記事・動画・メモ）
│   ├── events/                まとまり: イベント（カンファレンス・ミートアップ・勉強会）
│   │   └── 2026-01 Example Conf/
│   │       ├── _index.md      まとまりの情報（まとめを含む）
│   │       ├── Talk One.md    登壇（ファイル名は何でもよい）
│   │       ├── notes/         このイベントについてのメモ（調べたこと・構想・記録）
│   │       └── assets/        会場の写真（任意）
│   ├── series/<名前>/         まとまり: 連載・チャンネル・番組
│   ├── books/<名前>/          まとまり: 本 1 冊（章ごとのノート）
│   └── items/<年>/            まとまりのないインプット（記事・動画・文書・メモ）
├── exports/                   書き出した HTML（chiken.yaml の exports の out）
└── .chiken/
    ├── history/               書き換える前のファイルのバックアップ（CLI と編集モードが書く）
    └── release/<名前>/        配る zip の中身（release を持つエクスポートを build が組み立て、release が zip にする）
```

- 構造の名前（フォルダと決まったファイル）は英語にする。中身のファイル名（課題の名前、インプットの題）は何語でもよい
- 課題とアクションのファイル名は「ID 名前.md」にする。つながりは ID で書くので、名前を変えてもつながりは切れない
- インプットのファイル名に決まりはない。並びは frontmatter の日時（`at`）で決める

## ID

| 対象 | 形 | 振り方 |
| :- | :- | :- |
| コンテキスト・領域 | 英小文字の短い名前（`acme`、`arch`） | 人が決める |
| 課題 | `P` と 2 桁以上の連番 | `chiken problem add` |
| アクション | `A` と 3 桁以上の連番 | `chiken action add` |
| まとまり | 英小文字と数字の短い名前（`conf`） | `_index.md` の `id` |
| インプット | まとまりの中は `<まとまり>/<短い名前>`（`conf/talk1`）、まとまりのないインプットは短い名前 | 短い名前は人が決める（`chiken source add --id`）。`--collection` を付けると前に `<まとまり>/` が付く |
| 知見 | インプットのノートの中だけの番号 `n`。外からは `<インプットの ID>#<n>`（`conf/talk1#1`） | `chiken insight add` |

- 消した ID は使い回さない
- 知見の番号をノートの中に閉じるのは、別のノートに同時に知見を足しても（同期を挟んだ複数の人や AI）番号が重ならないようにするため

## ファイルの中身

frontmatter には機械が読む項目だけを置き、人が読む文章は本文に置く。本文の決まった見出しは chiken が読む（見出しの言葉の既定はデータフォルダの `lang` で決まり、`chiken.yaml` の `sections` で変えられる。読まない `##` 見出しは点検で知らせる）。このページにない項目は点検で警告する。ただし、ノートを書くほかの道具がよく使う項目（`tags`・`aliases`・`summary`・`date`・`created`・`cssclasses`・`publish`）は、読まずにそのまま残し、警告もしない。見せる範囲に関わる項目（`groups`・`include`・`exclude`・`rules`）に似た綴りと、`chiken.yaml` の `exports`・`rules` の中の知らない項目はエラーにする（隠すつもりのものが出てしまうため）。

### areas.md

```yaml
---
contexts:                 # コンテキスト（context）: 課題が属する組織やプロジェクト。1 つのデータフォルダに複数置ける
  - id: acme
    name: Acme
areas:                    # 領域: 課題の分類。並びの順が画面の並びと色の順になる
  - id: arch
    name: アーキテクチャ
    context: acme
    sum: 画面と API の分け方。
---
```

### priority.md（任意）

`text` を、課題の側のホームに「どこから手を付けるか（AI の提案）」として出す。`up` と `down` は今は画面に出さない。

```yaml
---
up: [P01]                 # 先に手を付けたい課題
down: [P03]               # 後に回してよい課題
text:                     # 画面に出す文
  - P01 から始めると、P02 の持ち主が決めやすくなる。
---
```

### 課題（problems/）

```markdown
---
id: P02
area: db
origin: ai                # self（自分が感じているもの）/ ai（AI の提案）
status: open              # open（向き合っている）/ resolved（片付いた）/ parked（寝かせている）。書かなければ open
before:                   # この課題の前にある課題（前後のつながりは後の課題の側に書く）
  - {id: P01, kind: ease, reason: API が分かれると、テーブルの持ち主が決めやすい}   # pre（前提になる）/ ease（進めると楽になる）/ same（似た構造）
groups: [private]         # グループ（任意。英小文字・数字・ハイフン）。エクスポートの include・exclude で絞る
found: conf/talk1         # 気づいたインプット（任意）
updated: 2026-01-10
---

# 大きいテーブルの変更でロックが起きる

## 今の状態
- …
## 気にしていること（任意）
## 自分の見立て（任意）
## なぜ課題と見たか（任意）
```

本文の見出しは `lang: ja` の既定の言葉である。`lang: en` のデータフォルダでは、課題は `Now`・`Concerns`・`My view`・`Why it is a problem`、アクションは `What to verify`・`Done when`・`Why it may work`・`Steps` が既定になる（[ADR-0028](adr/0028-画面とレポートを翻訳の仕組みに載せ既定を日本語にする.md)）。

### アクション（actions/）

```markdown
---
id: A002
kind: study               # study（調べる）/ try（試す）/ change（変える）
origin: ai
status: doing             # idea（候補）/ doing（進行中）/ done（済み）/ dropped（やめた）。書かなければ idea
problem: P02              # 主な課題
also: [P01]               # あわせて進む課題（任意）
needs:                    # 前に要るアクション（任意）
  - {id: A001, kind: pre, reason: 検証環境の作り方を先に決める}   # pre（前に要る）/ alt（どちらか）
basis: [article1#1]       # 根拠の知見
groups: [private]         # グループ（任意）
updated: 2026-01-10
---

# オンラインのスキーマ変更を試す

## 確かめること             <!-- verify -->
## 終わりの条件             <!-- until -->
## 効きそうな理由           <!-- why -->
```

本文に「## 手順」を書くと詳細のあるアクションになり、本文全体が詳細として画面に出る（形は [action-template.md](action-template.md)）。

試した結果は、アクションの本文ではなく、メモの記録（`medium: note`、`type: record`）に `action: <アクションの ID>` を書いて残し、分かったことをそのノートの知見（書き手は自分、種類は事実）にする。画面はアクションの詳細の「結果」に出し、知見はほかの課題やアクションの根拠にも使える（[ADR-0015](adr/0015-アクションと課題に状態を持たせ試した結果を知見にする.md)）。済み・やめたアクションと片付いた課題は薄く出し、絞り込みで外せる。

### まとまり（_index.md）

まとまり（collection）は、インプットをまとめるフォルダで、核の種類はイベント・連載・本の 3 つ（`chiken.yaml` の `vocab` で足せる）。フォルダの直下に `_index.md` を置く。

```yaml
---
id: conf
kind: event               # event / series / book か、vocab で足した値
type: conference          # イベントの種別（conference / meetup / study / webinar。ほかの値はそのまま出す）
name: Example Conf
dates: [2026-01-08, 2026-01-09]   # 開かれた日。セッションの何日目は、この並びとセッションの at から数える
sessionMinutes: 45        # 登壇の長さ（写真の割り当てに使う）
photos: assets            # 写真のフォルダ（任意）。撮影時刻で登壇に割り当てる
url: https://…            # イベントのページ（任意）
summary:                  # まとめ（任意）。ホームと zip のレポートに出る
  title: Example Conf で学んだこと
  lead: …
  themes:
    - name: …
      sum: …
      items:
        - {name: …, sum: …, sessions: [conf/talk1]}
---
```

### インプットのノート

```markdown
---
id: conf/talk1
medium: talk              # talk / article / video / podcast / book / paper / doc / note / interview / meeting か、vocab で足した値
taken: live               # live（その場で聴いた）/ watched（録画を観た）/ read（全文を読んだ）/ skimmed（資料や要約だけ）。note には書かない
type: research            # note だけ。research（調べたこと）/ plan（構想のメモ）/ record（記録）
action: A002              # 記録だけ（任意）。結果を記録したアクション
refs:                     # ほかのインプットへのつながり（任意。ADR-0018）
  - {id: article1, kind: refer, reason: 講演の中で紹介した}   # refer（参照している。参照している側に書く）/ same（同じ話題。どちらに書いてもよい）。reason は任意
title: 画面を 1 つずつ移す
org: Example
who: Taro Example
at: 2026-01-08T10:00+09:00   # インプットそのものの日時（登壇なら開始、記事なら公開）。時刻を書くなら時差も書く。分からなければ日付だけ（2026-01-08）
takenAt: 2026-01-20       # 受け取った日（任意）。書かなければ at と同じ。録画を後で観た、記事を後で読んだとき
url: https://…            # 元の記事・動画・文書
groups: [private]         # グループ（任意）。このインプットのすべての知見にも効く
slides: [{label: …, host: Speaker Deck, url: https://…}]   # 資料などのリンク（任意）
sum: …                    # 概要（1〜2 文）。メモにも書く
take: …                   # 持ち帰ったこと。知見をまたいで、自分にとって何だったかの結論を 1〜2 文で（ADR-0020）
points: [ … ]             # 資料・記事・動画の要点。リンク先のあるインプットは書く。概要と合わせて「要約」として出る
insights:
  - n: 1
    text: …
    kind: fact            # fact（事実）/ impression（所感）
    author: external      # self（自分）/ external（登壇・資料・記事）/ ai（AI の提案）
    who: …                # 誰の言葉か（任意）
    problems: [P01]       # 手がかりになる課題
    verify: …             # 確かめられること（任意）
    groups: [private]     # グループ（任意）
---

# Talk One

（本文。自分のメモ、資料から分かったこと。インプットの詳細の「ノート」に出る）
```

- イベントのまとまりの中で、時刻のある `at` を持つインプット（メモを除く）が、画面のセッションになる。何日目は保存せず、まとまりの `dates` と `at` から数える（イベント 1 つに絞ったエクスポートでは、インプットのページを「セッション」と呼ぶ）
- 結果の記録や調べたことのようなメモ（`medium: note`）は、時刻を書いてもセッションにならない
- リンク先のないインプット（資料のない勉強会など）は、本文をメモそのものにする
- 本文は、インプットの詳細の主になる（[ADR-0021](adr/0021-インプットの詳細は本文を主にし知見とタブで切り替える.md)）。題の下の「ノート」と「知見」のタブで切り替え、ノートのタブに持ち帰ったことと本文を出す。本文のあるインプットでは、`sum` と `points` は詳細の欄に出さず、一覧と書き出しで使う。題の行（`# …`）は出さないので、見出しの行と冒頭の段落で、題・日時・登壇者を繰り返さなくてよい
- 本文の wiki リンクのうち、ほかのインプットのノートを指すもの（`[[sources/…/Talk Two]]`。データフォルダを置いたフォルダからのパスでもよい）は、地図の中でそのインプットを開くリンクになる。ほかの wiki リンクは名前だけになる
- URL だけの本文は、本文がないものとして扱う。本文のないインプットの詳細は、要約・持ち帰ったこと・知見を節で並べる
- 自分の所感は、知見（`kind: impression`、`author: self`）にする。形式 2 までの `notes`（所感）は、`chiken migrate` が所感の知見に移す

## 設定（chiken.yaml）

```yaml
format: 3                        # データフォルダの形式の版（ADR-0019）。chiken migrate が書く
lang: ja                         # データフォルダを書く言葉（ja / en。任意で、既定は ja。ADR-0028）。本文の見出しの既定と、エクスポートの画面とレポートの言葉の既定を決める
name: chiken
title: 課題から見る知見          # 課題の側のホームの題
lead: …
linkBase: ..                     # wiki リンク（[[パス]]）のパスの起点。データフォルダからの相対で、既定はデータフォルダの 1 つ上
rules:                           # 名前を付けた書き換えの規則（ADR-0011）。エクスポートの rules で指す
  team:
    replace:                     # 言い換え。(?i) で始まると正規表現
      - [(?i)(?<!日)本人, 参加者]
    drop: [自分]                 # 含む文（知見・セッションの文・要点）を外す語
    forbid: [private/, file://]  # 含む文を外し、それでも HTML・データ・レポートに残っていたらエクスポートを止める語
    lead: …                      # ホームの説明の差し替え（任意）
    areaSum: {arch: …}           # 領域の説明の差し替え（任意）
    priorityText: [ … ]          # 「どこから手を付けるか」の文の差し替え（任意）
sections:                        # 本文の見出しの言葉（任意。ADR-0013・ADR-0027）。書かなかった項目は lang の既定
  problem:                       # 課題: now（今の状態）・concern（気にしていること）・own（自分の見立て）・why（なぜ課題と見たか）
    now: 今の状態
  action:                        # アクション: verify（確かめること）・until（終わりの条件）・why（効きそうな理由）・steps（手順。あると本文全体を詳細として出す）
    why: 効きそうな理由
vocab:                           # 媒体とまとまりの種類に値を足す（任意。ADR-0016）
  medium:
    - {id: workshop, label: ワークショップ, icon: wrench, base: talk}
  collection:
    - {id: course, label: 講座, icon: graduation-cap, base: series}
exports:
  - name: all
    title: chiken
    subtitle: すべてのインプット   # 題の下に出す小さな文（任意）
    problems: all                # all / linked（範囲のインプットの知見に結ばれた課題と、その知見を根拠にするアクションの課題だけ）
    out: exports/all.html
  - name: conf-team
    title: Example Conf の知見まとめ
    sources: [conf]              # まとまりかインプットの ID。省略はすべて
    contexts: [acme]             # コンテキストで絞る（省略はすべて）
    include: [conf-topic]        # このグループのどれかを持つものだけを残す（任意）
    exclude: [private]           # このグループのどれかを持つものを外す（任意）
    firsthand: true              # 自分で聴いた・観た・読んだインプットの知見だけ（受け取り方が skimmed のものを外す）
    body: false                  # インプットの本文を出すか（既定は出す）。規則があれば言い換えを当て、外す語を含む行を外す（ADR-0021）
    rules: team                  # 当てる規則（任意）
    start: sources               # 先に開く側（sources / problems）。既定は、sources を絞ったら sources
    lang: en                     # このエクスポートの画面とレポートの言葉（ja / en。任意で、既定は chiken.yaml の lang）。本文の見出しの読み方は変えない
    out: exports/conf-team.html
    release: {name: example-conf, title: …, version: 2026.01.10}   # zip にするとき（レポートと写真を添える）
```

## 編集の入口

| 誰が | 何を | 入口 |
| :- | :- | :- |
| 人 | 文章（課題の状態、アクションの詳細、インプットの本文） | いつものエディタで直接 |
| 人 | つながりと種類 | 編集モード（`chiken serve --edit`） |
| AI | 一覧・検索・追加・つながり・点検 | CLI（`chiken …`） |

### CLI

`chiken [--root <データフォルダ>] [--json] [--dry-run] [--force] <名詞> <動詞> …`（clone から動かすときは `pnpm chiken`。[ADR-0017](adr/0017-CLIを名詞と動詞の形にそろえJSONを版付きの約束にする.md)）。

- データフォルダは `--root`、環境変数 `CHIKEN_ROOT`、今いるフォルダから上に `chiken.yaml` を探す、の順に決める
- 書き換える命令は、書き換える前のファイルを `.chiken/history/<日時>/` にバックアップし、書き換えた後に点検し、この書き換えで増えたエラーがあれば戻す（`--force` で残す。もとからあるエラーでは止めない）。書き換えは 1 つずつ流れる（`.chiken/lock`）。前からあるノートは、frontmatter のコメントと書き方（並びの順、1 行の並び）を残し、変えた項目だけを書き直す
- `--dry-run` は、データフォルダの写し（Markdown と設定）で本当に流し、変わるファイルと行を見せるだけで書かない。点検で戻されるかもそのまま分かる。同じ書き換えを繰り返しても安全で、変わらなければ `changed: false` を返す
- メッセージとヘルプは英語で出す（[ADR-0026](adr/0026-命令の表を1つにしCLIの言葉を英語にする.md)）
- 知らないオプションと余分な引数は止める。命令ごとの使い方と例は `chiken <名詞> <動詞> --help`、一覧は `chiken help`
- `problem add`・`action add` は `--origin`（`self` か `ai`）を省けない。AI が足したものを自分のものと取り違えないため

| 命令 | すること |
| :- | :- |
| `problem add --name … --area … --now … --origin self\|ai [--why …]` | 課題を足す。`--now` はカンマ区切りで複数 |
| `action add --name … --problem … --kind … --origin self\|ai [--basis …] [--also …] [--verify …] [--until …] [--why …]` | アクションを足す。本文の「確かめること」「終わりの条件」「効きそうな理由」を書く |
| `problem ls [--area …] [--status …]`・`action ls [--problem …] [--kind …] [--status …]`・`source ls [--collection …] [--medium …]`・`insight ls [--problem …] [--source …]`・`collection ls`・`area ls` | 一覧 |
| `problem set`・`action set`・`source set <ID> <項目> <値>` | frontmatter の項目を 1 つ変える。変えられる項目と値は `chiken <名詞> set --help` が出す（ファイルの定義 `schema/files.ts` の `SETTABLE` から作る）。値は書く前にファイルの定義で確かめる。並びの項目（`also`・`basis`・`groups`）はカンマ区切りで、値で置き換える。`--add` は今の値に足し、`--remove` は今の値から外す。値を空にすると外す |
| `problem rename`・`action rename <ID> <新しい名前>` | 見出しとファイル名を変え、データフォルダの中の wiki リンクを張り替える。`origin: self` は `--force` が要る |
| `problem rm`・`action rm <ID>`・`insight rm <インプット>#<n>` | 消し、指しているところも外す |
| `source add <媒体> --id <短い名前> --title … --taken … [--collection …] [--at …] [--taken-at …] [--type …] [--action …] [--url …] [--org …] [--who …] [--file …]` | インプットのノートの枠を作る。`--id` と `--taken`（note を除く）は必須。イベントの中で時刻のある `--at`（`2026-01-08T10:00+09:00`）を付けるとセッションになる。試した結果は `note --type record --action <アクション>`。概要・持ち帰ったこと・要点は frontmatter を直接書く |
| `source rm <インプット>`・`source mv <インプット> <新しい ID>` | インプットを消す、ID を変える（`<まとまり>/<短い名前>` にするとそのまとまりのフォルダへ、短い名前だけにすると `items/<年>/` へ移す）。知見を指しているところ（アクションの根拠、課題の気づいたインプット、まとまりのまとめ）も外す・付け替える |
| `collection add --id … --name … --kind … [--type …] [--dates …] [--url …] [--dir …]`・`area add --id … --name … --sum … [--context …]` | まとまり（`sources/<events\|series\|books>/<フォルダ>/_index.md`）と領域（`areas.md` の最後）を足す |
| `insight add <インプット> --text … --kind … --author … [--problems …] [--who …] [--verify …]`・`insight set <インプット>#<n> <項目> <値>`・`insight merge <残す> <消す>` | 知見を足す・直す・まとめる。`insight set` の項目は `kind`・`author`・`text`・`who`・`verify`・`groups` |
| `link --from <前> --to <後> --kind … [--reason …]`・`unlink --from … --to …` | 課題どうし（`pre`・`ease`・`same`）・アクションどうし（`pre`・`alt`）・インプットどうし（`refer`・`same`）のつながり。前 → 後の向きで渡し、インプットは参照している側を `--from` にする。課題とアクションは `--reason` が要る |
| `tag <インプット>#<n> <課題…>`・`untag …` | 知見を、手がかりになる課題に結ぶ |
| `show <ID> [--insights]`・`search <語>` | 1 件の中身と逆向きを含むつながり、名前と文章からの検索。`--insights` は、課題とインプットの知見を 1 行ずつ（本文は冒頭 60 字）出し、JSON では `insightList` に本文ごと入れる |
| `apply <ファイル>` | 書き換える命令を並べたファイル（JSON の配列か、1 行 1 つの NDJSON。1 つは引数の並び `["problem", "add", …]` か `{"cmd": "link", "args": […], "flags": {…}}`）を、1 回のトランザクションで流す。途中で失敗したらすべて戻す。結果には命令ごとの結果（足した命令なら作った ID）を並べる。`--dry-run` では、データフォルダの写しで流して変わるものを見せる |
| `check` | 点検 |
| `init [<フォルダ>] [--title …] [--lang ja\|en]`・`migrate [--offset +09:00]` | 雛形を作る、形式を移す（下の「形式の版」）。`--lang`（既定は `ja`）は、`chiken.yaml` に `lang` を書き、雛形の文（説明・コンテキスト・領域）をその言葉で書く。雛形には、AI の道具が手順へ辿れる `AGENTS.md`（`chiken agents` を読め、の 1 行）と、それを読み込む `CLAUDE.md` が入る。前からあるデータフォルダに流すと、雛形のうちないものだけを置き、あるものは書き換えない（`AGENTS.md`・`CLAUDE.md` に導線がなければ末尾に足す） |
| `agents [<主題>]` | AI 向けの手順を、この版に合わせて出す（ADR-0023）。主題を省くと全体の決まりと主題の一覧（`init`・`ingest`・`record`・`share`）。入口のスキルがこの版と違えば、入れ直しを知らせる |
| `skill install`・`skill uninstall --to claude\|agents`・`skill ls` | 入口のスキル（`chiken-init`・`chiken-ingest`・`chiken-cli`）を、AI の道具の置き場所に書く・消す・見る（ADR-0025）。`claude` は `~/.claude/skills/`、`agents` は `~/.agents/skills/`（Codex・GitHub Copilot・Cursor・Gemini CLI など）。`--to` は省けず、カンマ区切りで両方。中身は書く先によらず同じ。印のない同じ名前のスキルがあれば何も書かずに止める（`exists`）。`uninstall` は印のあるものだけを消す。ほかの書く先にも入っていれば知らせる |
| `build [<エクスポート>]`・`release [<エクスポート>]`・`serve [--edit] [--port 5178] [--export …]` | エクスポート、zip（書き出した HTML と同じフォルダに置く）、編集モード |

0.1 の書き方（`new problem`、`ls problems`、`set <ID> …`、`rename`、`rm`、`merge`、`link <後> <前>`）は受け付けない（0.6.0 で外した）。

#### JSON と終了コード

`--json` は、すべての命令で同じ封筒を返す。封筒の `version` が変わらない限り、形を壊さない。

```json
{
  "version": 2,
  "ok": false,
  "data": null,
  "error": { "code": "rolled_back", "message": "…" },
  "check": { "rolledBack": true, "findings": [{ "code": "cycle", "level": "error", "message": "…" }] }
}
```

- `data` は命令ごとの中身。書き換える命令は結果と `changed` を持ち、`--dry-run` では `planned`（変わるファイルの前後の中身）を持つ
- 書き換えが通ったとき、その書き換えで増えた警告があれば `check.findings` に入れる（`ok` は `true` のまま。もとからある警告は `chiken check` で見る）。件数を含む警告は、件数が変わると増えたものとして数える
- `--version` は、clone から動いているときは `commit`（短いコミット）と `dirty`（手元に変更があるか）も返す
- `error.code` と `findings[].code` は英語の安定した名前で、判断に使う。`message` は人が読む文で、変わりうる
- 版 2 では、`show` のアクションのつながりを、課題と同じ `before`（前のアクション）・`after`（後のアクション）にした（版 1 は `needs`・`enables`）
- 誤りの `code`: `usage`・`invalid`・`exists`・`not_found`・`rolled_back`・`check_failed`・`conflict`・`error`
- 終了コード: 0 成功、1 使い方や値の誤り、2 見つからない、3 点検で止めた（書き換えなら戻した）、4 ほかの書き換えと競合した
- `build` と `release` の進みの表示は、`--json` のときは標準エラーに出す

### 編集モード

`chiken serve --edit` で、画面を手元（127.0.0.1）で開く。詳細の欄で、課題の領域・出どころ、アクションの種類・主な課題・あわせて進む課題、つながり、根拠、知見の課題を付け外しし、名前を変えられる。画面は書き換えを CLI と同じ引数の並び（`["problem", "set", "P01", "status", "parked"]`）で送り、サーバーは CLI と同じ命令の表で確かめて、同じトランザクション（バックアップ、書き換え、点検、止まったら戻す）で流す。文章は「ファイルを開く」で OS の既定のエディタで開く。サーバーは起動するたびにトークンを作り、127.0.0.1 か localhost で開いたときだけ答える。

## 点検（chiken check）

エラー（書き換えの命令の後なら、書き換えを戻す）:

- ID の重なり・形の誤り、参照の切れ（課題・領域・コンテキスト・知見・アクション、記録の `action`、課題の `found`、インプットの `refs`）
- 自分を指す `refs` と、同じつながりの重なり
- 値の誤り（種類・出どころ・書き手・グループの名前・日時の形、`chiken.yaml` とエクスポートの `lang`）
- 古い形式の版（`chiken migrate` で移すまで書き出さない）
- `vocab` の誤り（核の値でない `base`、ない `icon`、`id` の重なり）
- ない規則を指すエクスポート
- 前後のつながりの輪（課題どうし、アクションどうし）
- データの定義（schema/model.ts）に合わない値と形（ID の形、決まった値、空でないはずの項目）

警告（知らせるだけ）:

- つながりも知見もない課題、アクションのない課題
- 根拠の知見がないアクション、「効きそうな理由」のないアクション
- どの課題にも結ばれていない知見
- エクスポートの `include`・`exclude` にあるのに、どの項目も持たないグループ（綴りの誤り）
- グループで絞るのに `body` を書いていないエクスポート（本文には、外した知見の中身が残りうる）
- 値の一覧にない媒体とまとまりの種類（画面では、その値のまま「その他」として出す）
- セッションの日が、まとまりの `dates` にない
- `action` を持つのに、メモの記録でないインプット
- 課題と、詳細のないアクションの本文にある、chiken が読まない `##` 見出し（中身が画面に出ないため）

## 形式の版

`chiken.yaml` の `format` が、データフォルダの形式の版である（今は 3。書いていなければ 0 とみなす）。

- 形式を変える版の chiken を入れたら、`chiken migrate --dry-run` で変わるファイルと行を見て、`chiken migrate` で移す。移し替えは 1 版ずつ順に流れ、ほかの書き換えと同じくバックアップを取り、点検でエラーが増えたら戻す
- 版が古いと点検がエラーにし、移すまでは書き出さない。chiken より新しい版のデータフォルダは読まずに止める（chiken を上げる）
- 0 から 1 では、版を書き、`share: self` を `groups: [private]` に、`chiken.yaml` の `org` を `rules.team` に、エクスポートの `audience` を `exclude` と `rules` に移す
- 1 から 2 では、インプットの `day`・`time`・`date` を `at` にまとめ（何日目はまとまりの `days` で日付に直し、時刻には時差を付ける）、まとまりの `days` を `dates` にまとめ、課題の `session` を `found` にする。移せなかったノートは名前を出すので、`at` を手で書く
- 2 から 3 では、項目の名前を英語の正の語にそろえる（[ADR-0027](adr/0027-データの項目の名前を英語の正の語にそろえる.md)）。`chiken.yaml` の `sections` を課題（`problem`）とアクション（`action`）に分け、アクションの `check` を `verify`、`done` を `until`、`reason` を `why` にする。インプットの `taken_at` を `takenAt` にし、`notes`（所感）を所感の知見（`kind: impression`、`author: self`）に移す。本文の見出しの言葉は変わらない

## 履歴

戻すときは、`.chiken/history/<日時>/` のバックアップ、データフォルダを同期している道具（git など）のバージョン履歴、エディタのファイルの復元の順に使う。

## 制約

- 書き出した地図の上では文章を直せない。文章はエディタで、つながりは編集モードか CLI で直す
- 会場の写真は撮影時刻でセッションに割り当てるので、撮影時刻のない写真は割り当てられない
- 0.x のうちは、データフォルダの形を変えることがある。変えるときは ADR と移し替えの手順を書き、`chiken check` が古い形を見つけて直し方を示す
