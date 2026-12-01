---
name: ingest
description: カンファレンス・ミートアップ・記事・動画・文書・調べたことを chiken のデータフォルダに取り込む - インプットのノートを作り、資料を読んで要点と知見を書き、課題に結び、点検して書き出すまで
allowed-tools: Read, Write, Edit, Glob, Grep, Bash, WebFetch, WebSearch, Agent
argument-hint: "<イベント|記事|動画|文書|メモ> <URL・ファイル・名前>"
---

# chiken への取り込み

このスキルは chiken の CLI と同じリポジトリで、同じ版として出している。CLI と文書は次の版を使う。

<!-- x-release-please-start-version -->
- CLI: `npx -y @kzmshx/chiken@0.2.3`
- 文書: [data-layout.md](https://github.com/kzmshx/chiken/blob/v0.2.3/docs/data-layout.md)（データフォルダの構造）、[glossary.md](https://github.com/kzmshx/chiken/blob/v0.2.3/docs/glossary.md)（語の意味）
<!-- x-release-please-end -->

**取り込む前に data-layout.md を読む**。このスキルと食い違ったら data-layout.md に従う。データフォルダがまだなければ `/chiken:init` で作る。

## ステップ 0: 前提を確かめる

1. `date` で今日の日付を取る
2. CLI を用意する
   - データフォルダの `AGENTS.md`（手順 4）か、開いているプロジェクトのルールが CLI の呼び方を決めていれば、それに従う
   - そうでなければ `chiken --version` を見る。上と同じ版ならそれを使い、違う版か動かなければ、以下の `chiken` を上の npx に読み替える
   - npx が版を見つけられない（`ETARGET`・`E404`）ときは、npm での公開を待っているところなので、少し置いて流し直す。ほかの版に落とさない
   - データフォルダの形式が古いと `chiken check` が止めるので、そのときは `chiken migrate --dry-run` を見せてから `chiken migrate` を流す
3. データフォルダを決める。`--root <フォルダ>`、環境変数 `CHIKEN_ROOT`、今いるフォルダから上に `chiken.yaml` を探す、の順。見つからなければ利用者に聞く
4. データフォルダに `AGENTS.md` があれば読み、そこに書いた決まり（CLI の呼び方、利用者のメモの引き方など）を、このスキルより優先する。データフォルダを開いているプロジェクトのルール（`.claude/rules/` など）も同じ
5. ID を振る・ノートの枠を作る・知見を足す・つながりを付けるのは、すべて CLI で行い、frontmatter の ID やつながりを手で直さない。CLI は書き換えたあとに点検し、エラーが増えたら書き換えを戻す
6. CLI の結果は `--json` で読む。どの命令も `{version, ok, data, error: {code, message}, check}` を返すので、`ok` と `error.code`（`not_found`・`rolled_back` など）で判断し、`message` の文では判断しない。書き換えの命令は、その書き換えで増えた警告だけを `check.findings` に返す。使い方は `chiken <名詞> <動詞> --help`
7. 課題の一覧を手元に置く: `chiken problem ls --json`。中身は `chiken show <ID> --json`、課題に結ばれた知見の中身は `chiken show <ID> --insights`

## ステップ 1: インプットの形を決める

インプットは 1 つの読める単位（登壇 1 本、記事 1 本、メモ 1 枚）で、媒体・まとまり・受け取り方の 3 つの軸で表す。

| 取り込むもの | まとまり | 媒体 | 置き場所 |
| :- | :- | :- | :- |
| カンファレンス・ミートアップ・勉強会 | `sources/events/<YYYY-MM> <名前>/`（`_index.md` に `kind: event`、`type: conference` など） | 登壇は `talk`、そのための調べものは `note` | 登壇はまとまりの直下、メモは `notes/` |
| インタビュー・会議 | なし（続くものはまとまりにしてよい） | `interview`・`meeting` | `sources/items/<年>/` |
| 連載・チャンネル・番組 | `sources/series/<名前>/` | `article`・`video`・`podcast` | まとまりの直下 |
| 単発の記事・動画・文書 | なし | `article`・`video`・`doc` | `sources/items/<年>/` |
| どのまとまりにも属さない調べもの | なし | `note`（`--type research`） | `sources/items/<年>/` |

- まとまりは `chiken collection add --id <短い名前> --name … --kind event|series|book [--type conference|meetup|study|webinar] [--dates YYYY-MM-DD,…] [--url …]` で作る
- ノートの枠は `chiken source add <媒体> --id <短い名前> --title … --taken live|watched|read|skimmed [--collection <まとまり>] [--at <日時>] [--taken-at <受け取った日>] [--url …] [--org …] [--who …] [--file <ファイル名>]` で作る
  - `--taken` は note 以外で必須
  - `--at` はインプットそのものの日時（登壇なら開始、記事なら公開）。時刻を書くなら時差も書く（`2026-11-26T10:40+09:00`）。時刻が分からなければ日付だけにし、偽の時刻を書かない。イベントの中で時刻のある `--at` を付けた登壇が、セッションになる
  - 録画を後で観た、記事を後で読んだときは、受け取った日を `--taken-at` に書く
  - 媒体やまとまりの種類にない値（ワークショップなど）は、`chiken.yaml` の `vocab` に足してから使う（data-layout.md の「設定」）
- 受け取り方は利用者に確かめる。その場で聴いた（`live`）、録画を観た（`watched`）、全文を読んだ（`read`）、資料や要約だけ（`skimmed`）。人に配るエクスポートは `firsthand` で `skimmed` の知見を外せるので、取り違えない
- イベントは、公式のタイムテーブルから登壇の一覧（日・時刻・題・登壇者・会社）を取って枠を作る

## ステップ 2: 資料を読む

公開されている資料をできるだけ全部読む。多いときはサブエージェントに分け、1 体あたり 10 本前後にする。

- スライドの共有サービスは、ページの HTML に全スライドの文字が入っていることが多い（Speaker Deck はページを取って文字を抜けば全枚読める）。画像だけで文字が取れないときは、そう書く
- ログインが要る資料は、リンクを `slides` に残すが、中身の根拠にしない
- 動画は文字起こしを取れるなら取る。取れなければ、概要欄と資料だけで書いたと明記する
- 同じ登壇者の別の発表の資料を、その発表の資料として扱わない（題・日付・イベント名で確かめる）
- 何を読んだか、いつ取ったかを、ノートの本文に書く

## ステップ 3: ノートを書く

frontmatter の項目は data-layout.md の「インプットのノート」に従う。

- `points`（要点）: リンク先のあるインプットは必ず書く。4〜6 行、1 行 55 字前後、1 行に 1 つの事実。中心の主張、仕組み、数字の順にする。資料に書かれていることだけを書き、評価や当てはめを混ぜない。一覧とレポートで使い、本文のあるインプットの詳細には出ない
- `sum`（概要）: 1〜2 文。何の話かを客観的に書く。メモ（調べたことなど）にも書く。一覧とレポートで使い、本文のないインプットの詳細では要点と合わせて「要約」として出る
- 本文: インプットの詳細の「ノート」のタブに、そのまま出る（ADR-0021）。資料から分かったこと、調べたことを見出しを分けて書く。リンク先のないインプット（資料のない勉強会など）は、本文をメモそのものにする。題の行は画面に出ないので、冒頭の段落で題・日時・登壇者を繰り返さない。ほかのインプットのノートへの wiki リンクは、地図の中でそのインプットを開くリンクになる
- `take`（持ち帰ったこと）は、利用者のメモがあるときだけ書く。知見をまたいで、そのインプットが利用者にとって何だったかの結論を 1〜2 文で書き、知見を並べ直さない。利用者の言葉を引くときは原文のまま引き、AI の記述と地の文で混ぜない
- `notes`（所感）は書かない。利用者の所感は、ステップ 4 で所感の知見（`--kind impression --author self`）にする

## ステップ 4: 知見を抜き出して課題に結ぶ

1. 足す前に、結ぶ課題の知見を `chiken show <課題> --insights` で見て、ほかのノートに同じ事実がすでにないかを確かめる。課題の手がかりになる事実と所感を抜き出し、`chiken insight add <インプットの ID> --text … --kind fact|impression --author self|external|ai [--who …] [--problems P01,P02] [--verify …]` で足す。外から指すときは `<インプットの ID>#<n>`
   - `author: self` は利用者のメモから取ったものだけにする
   - `author: ai` は、資料をもとに AI が利用者の状況に当てはめて書いたもの
2. 課題との結び付きは、課題の「今の状態」と照らして決める。後から結ぶときは `chiken tag <インプットの ID>#<n> <課題…>`。迷ったら結ばずに、候補として利用者に見せる
3. **新しい課題とアクションは、勝手に足さない**。候補（`origin: ai`）として見せ、利用者が採ったものだけを `chiken problem add` / `chiken action add` で足す。`--origin` は省けない。利用者が出したものは `self`、利用者が「任せる」と言った範囲で AI が足すものは `ai` にし、足したものを報告に並べる。前後のつながりは `chiken link --from <前> --to <後> --kind … --reason …`
4. 既存のアクションの根拠になる知見は、`chiken action set <アクション> basis <足す知見> --add` で足してよい。今の根拠を書き写さない（`--add` なしでは置き換えになる）
5. 人に配りたくない知見やインプットには `chiken insight set <ID>#<n> groups private`（インプットは `chiken source set <ID> groups private`）を付ける
6. 講演が記事を紹介した、記事が論文を引いている、といったインプットどうしの関係は `chiken link --from <参照している側> --to <参照されている側> --kind refer` でつなぐ。同じ話題は `--kind same`
7. 書き換えが多いとき（イベント 1 つ分など）は、命令を 1 行 1 つの JSON に並べ、`chiken apply <ファイル> --dry-run` で変わるものを確かめてから `chiken apply <ファイル>` で流す。1 回のトランザクションで流れ、途中で失敗したらすべて戻る。作った ID は結果（`--json` なら `data.results`）に並ぶので、続く命令はそれを使い、番号を推測しない

## 試した結果を記録する

利用者がアクションを試して結果を話したら、結果をメモの記録に残し、分かったことを知見にする。

1. `chiken source add note --id <短い名前> --title … --type record --action <アクション> --at <日付>` で記録の枠を作り、本文に経緯を書く
2. 分かったことを `chiken insight add <記録の ID> --text … --kind fact --author self --problems …` で足す。利用者の言葉から取ったものだけを `self` にする
3. アクションの状態を `chiken action set <アクション> status done`（やめたなら `dropped`、続けるなら `doing`）にする。課題が片付いたかは利用者に聞き、片付いたなら `chiken problem set <課題> status resolved`

## ステップ 5: 点検して書き出す

1. `chiken check` を流す。エラーは直してから進む。警告（どの課題にも結ばれていない知見、chiken が読まない見出しなど）は報告に書く
2. `chiken build` で書き出す。規則（`chiken.yaml` の `rules`）を当てたエクスポートで、止める語が残って止まったら、その知見に `groups: [private]` を付けるか、規則の `replace` に言い換えを足すかを利用者に聞く
3. 配る zip が要るときだけ `chiken release <エクスポートの名前>` を流す

## ステップ 6: 報告

- 取り込んだインプット（まとまり、ノートの数）と、読んだ資料（全部読めた数、読めなかった数）
- 足した知見の数と、結んだ課題（課題ごとの件数）
- 候補として見せた新しい課題・アクション（足したものと、足していないもの）
- 確かめられなかったこと
- 点検の警告
