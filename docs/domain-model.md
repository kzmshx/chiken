# ドメインモデル

chiken が扱うものと、そのつながり。定義の正本は [schema/model.ts](../schema/model.ts)（zod）で、下の図・用語・値の決まりと JSON Schema は `pnpm diagram` がそこから書き出す。ファイルをまたぐ決まり（参照の切れ、前後の輪）は点検（node/root/check.ts）が確かめる。ファイルとしての置き方は [data-layout.md](data-layout.md)。

<!-- generated:start（pnpm diagram が書く。手で直さない） -->

## 図

```mermaid
classDiagram
  direction LR
  class Context["コンテキスト"] {
    名前
    説明?
  }
  class Area["領域"] {
    名前
    説明
  }
  class Milestone["マイルストーン"] {
    始まり
    終わり
    上限?
  }
  class Goal["Goal"] {
    種類 : improve / keep
    出どころ : self / ai
    状態 : idea / doing / done / dropped
    名前
    目指す姿?
    まだ分からないこと?
    グループ? : 一覧
  }
  class GoalLink["Goal のつながり"] {
    理由
    主か : はい / いいえ
  }
  class Problem["課題"] {
    出どころ : self / ai
    状態 : open / resolved / archived
    名前
    今の状態 : 一覧
    気にしていること? : 一覧
    自分の見立て? : 一覧
    課題と見た理由?
    グループ? : 一覧
  }
  class ProblemLink["課題のつながり"] {
    種類 : pre / ease / same
    理由
  }
  class Approach["アプローチ"] {
    出どころ : self / ai
    名前
    効きそうな理由?
    グループ? : 一覧
  }
  class ApproachLink["アプローチのつながり"] {
    種類 : pre / alt
    理由
  }
  class Session["セッション"] {
    日時
    何日目
    時刻
    呼び名
    題?
    登壇者?
    直接受け取ったか : はい / いいえ
    概要?
    持ち帰ったこと?
    資料の要点? : 一覧
    資料? : 一覧
  }
  class Slide["資料"] {
    題
    置き場所
    URL
  }
  class Source["インプット"] {
    名前
    題?
    まとまり?
    媒体?
    受け取り方? : live / watched / read / skimmed
    メモの種別? : research / plan / record
    役割? : strategy
    日時?
    受け取った日?
    概要?
    要点? : 一覧
    リンク? : 一覧
    URL?
    本文?
    グループ? : 一覧
  }
  class Insight["知見"] {
    本文
    話し手?
    種類 : fact / impression
    書き手 : self / external / ai
    確かめられること?
    前提?
    位置?
    グループ? : 一覧
  }
  class InsightLink["知見のつながり"] {
    行き先
    行き先のモデル : Goal / Problem / Approach / Action
    理由?
    理由の書き手?
  }
  class Action["アクション"] {
    種類 : study / try / change
    出どころ : self / ai
    状態 : idea / doing / done / dropped
    名前
    効きそうな理由?
    見積もり（SP）?
    使った時間?
    確かめること?
    終わりの条件?
    グループ? : 一覧
    詳細?
  }
  class ActionLink["アクションのつながり"] {
    種類 : pre / alt
    理由
  }
  class SourceLink["インプットのつながり"] {
    種類 : refer / same
    理由?
  }
  class VocabEntry["値"] {
    表示名
    アイコン? : presentation / file-text / video / podcast / book / graduation-cap / files / notebook-pen / messages-square / users / mic / monitor-play / newspaper / scroll-text / calendar / library / layers / wrench / flask-conical / lightbulb / globe / mail / image / code / circle-help
    継ぐ核の値?
  }
  Area "*" --> "0..1" Context : コンテキスト
  Goal "*" --> "0..1" Milestone : 工数
  GoalLink "*" --> "1" Goal : Goal
  GoalLink "*" --> "1" Problem : 課題
  Problem "*" --> "1" Area : 領域
  Problem "*" --> "0..1" Source : 気づいたインプット
  ProblemLink "*" --> "1" Problem : 前にある課題
  ProblemLink "*" --> "1" Problem : 後にある課題
  Approach "*" --> "1" Problem : 主な課題
  Approach "*" --> "*" Problem : あわせて進む課題
  ApproachLink "*" --> "1" Approach : 前のアプローチ
  ApproachLink "*" --> "1" Approach : 後のアプローチ
  Source "*" --> "0..1" Session : セッション
  Source "*" --> "0..1" Action : 結果を記録したアクション
  Insight "*" --> "1" Source : インプット
  InsightLink "*" --> "1" Insight : 知見
  Action "*" --> "0..1" Problem : 主な課題
  Action "*" --> "0..1" Approach : アプローチ
  Action "*" --> "0..1" Goal : Goal
  Action "*" --> "*" Problem : あわせて進む課題
  Action "*" --> "0..1" Milestone : マイルストーン
  ActionLink "*" --> "1" Action : 前のアクション
  ActionLink "*" --> "1" Action : 後のアクション
  SourceLink "*" --> "1" Source : 参照している側
  SourceLink "*" --> "1" Source : 参照されている側
```

## 用語

| もの | 意味 |
| :- | :- |
| コンテキスト | 課題が属する組織・プロジェクト（会社、個人の開発など）。1 つのデータフォルダに複数置け、領域はどれかのコンテキストに属する。知見はコンテキストをまたいで使える |
| 領域 | 課題の分類。アーキテクチャと API、データベースなど |
| マイルストーン | アクションが入る期間（四半期など）。chiken.yaml の milestones に並べる |
| Goal | 着手を決めるときに、いくつかの課題を束ねて置く次の姿。究極の理想ではない（ADR-0029） |
| Goal のつながり | 課題を Goal に束ねる。課題の側の goals に理由つきで書く |
| 課題 | コンテキストの中で、自分が感じるもの、または AI が提案するもの |
| 課題のつながり | 課題どうしの前後の関係。AI が推論したつながりも、採ったものとして扱う |
| アプローチ | 課題を前に進めるはずのやり方。仮説として持ち、下のアクションの結果で確かめる。2 つ以上のアクションが同じ仮説を共有するときに置く。状態と SP は下のアクションから決める（ADR-0029） |
| アプローチのつながり | アクションのつながりと同じ形。やり方の分岐は「どちらか」（alt）で表す |
| セッション | イベントのまとまりの中で、時刻のある日時を持つインプット（メモを除く。聴いていないものも含む） |
| 資料 | セッションの公開された資料（Speaker Deck など） |
| インプット | 知見が書かれている場所 |
| 知見 | インプットから受け取ったもの。事実・事例・数字（fact）と、自分の受け止め（impression、所感）がある |
| 知見のつながり | 知見が Goal・課題・アプローチ・アクションを支える。意味は行き先のモデルで決まる（Goal: 目指す理由、課題: 手がかり、アプローチ: 効きそうな理由の根拠、アクション: 根拠）。インプットのノートの知見の to に書く（ADR-0034） |
| アクション | 着手可能な単位（PBI）。課題に対して次にやること。調べる・試す・変える |
| アクションのつながり | やることの段取り。課題のつながりとは独立に持つ |
| インプットのつながり | 講演が記事を紹介した、記事が論文を引いている、同じ話題を扱う、など（ADR-0018）。参照している側のノートの refs に書く |
| 値 | 媒体やまとまりの種類の値。核の値と、chiken.yaml の vocab で足した値 |

## 値の決まり

| もの | 項目 | 値 | 意味 |
| :- | :- | :- | :- |
| Goal | 種類 | `improve` / `keep` | 改善（improve、今との差を埋める）か維持（keep、今のよい状態を保つ）か |
| Goal | 出どころ | `self` / `ai` | 自分（self）か AI の提案（ai）か |
| Goal | 状態 | `idea` / `doing` / `done` / `dropped` | 書かなければ候補（idea） |
| 課題 | 出どころ | `self` / `ai` | 自分（self）か AI の提案（ai）か |
| 課題 | 状態 | `open` / `resolved` / `archived` | 書かなければ向き合っている（open） |
| 課題のつながり | 種類 | `pre` / `ease` / `same` | 前提になる（pre）・進めると楽になる（ease）・似た構造（same） |
| アプローチ | 出どころ | `self` / `ai` | 自分（self）か AI の提案（ai）か |
| アプローチのつながり | 種類 | `pre` / `alt` | 前に要る（pre）・どちらか（alt）。alt は向きを持たない |
| インプット | 受け取り方 | `live` / `watched` / `read` / `skimmed` | その場で聴いた（live）・録画を観た（watched）・全文を読んだ（read）・資料や要約だけ（skimmed） |
| インプット | メモの種別 | `research` / `plan` / `record` | 調べたこと（research）・構想のメモ（plan）・記録（record） |
| インプット | 役割 | `strategy` | 構想（strategy） |
| 知見 | 種類 | `fact` / `impression` | 事実（fact）か所感（impression）か |
| 知見 | 書き手 | `self` / `external` / `ai` | 自分（self）・外部の登壇者や資料や記事（external）・AI の提案（ai） |
| 知見のつながり | 行き先のモデル | `Goal` / `Problem` / `Approach` / `Action` | 読み込むときに、行き先の ID がどのモデルのものかで決める。画面とレポートは ID の形から読まず、これを読む |
| アクション | 種類 | `study` / `try` / `change` | 踏み込みの深さ: 調べる（study、判断の材料を作る）・試す（try、1 か所で小さく動かす）・変える（change、チームや本番の仕組みを変える） |
| アクション | 出どころ | `self` / `ai` | 自分（self）か AI の提案（ai）か |
| アクション | 状態 | `idea` / `doing` / `done` / `dropped` | 書かなければ候補（idea） |
| アクションのつながり | 種類 | `pre` / `alt` | 前に要る（pre）・どちらか（alt）。alt は向きを持たない |
| インプットのつながり | 種類 | `refer` / `same` | 参照している（refer、向きがある）・同じ話題（same、向きを持たない） |
| 値 | アイコン | `presentation` / `file-text` / `video` / `podcast` / `book` / `graduation-cap` / `files` / `notebook-pen` / `messages-square` / `users` / `mic` / `monitor-play` / `newspaper` / `scroll-text` / `calendar` / `library` / `layers` / `wrench` / `flask-conical` / `lightbulb` / `globe` / `mail` / `image` / `code` / `circle-help` | 値の一覧のアイコン（Lucide の名前） |

<!-- generated:end -->

## 決めたこと

- **出どころは 2 つ** : 課題もアクションも、自分が感じたものか、AI の提案か。AI が補ったり推測したりしたものは、すべて提案として扱う
- **課題のつながりは出どころを持たない** : 課題どうしの前後は推論を含むが、採ったものとして扱う
- **アクションは課題と N : N** : アクションは主な課題を 1 つ持ち、あわせて進む課題を持てる。一覧は主な課題の下に 1 回だけ並べ、あわせて進む課題は詳細の欄に出す
- **知見は事実と所感に分ける** : インプットの事実・事例・数字は事実（fact）、自分の受け止めは所感（impression）。書き手は自分・外部（登壇者・資料・記事）・AI の提案の 3 つ
- **アクションのつながりは 2 種類** : 前に要る（段取りの順序）と、どちらか（代わりの案）。課題のつながりとは独立に持つ
- **コンテキストは領域の上に置く** : 1 つのデータフォルダに複数のコンテキスト（組織・プロジェクト）を置き、領域はどれかのコンテキストに属する。知見はコンテキストをまたいで使える
- **見せる範囲はグループで決める** : 課題・アクション・インプット・知見にグループを付け、エクスポートごとに含めるグループと外すグループを指定する。インプットのグループはその知見にも効く（ADR-0011）
