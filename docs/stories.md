# ストーリー

使う人が、いつ、何を決めるために、どの段とつながりを見るか。1 つのストーリーは、決める作業の 1 つにあたる。機能と画面を足すときの道標にする（ADR-0033）。

正本は [architecture/stories.ts](../architecture/stories.ts)。見るもの・判断の材料などはドメインモデル（[schema/model.ts](../schema/model.ts)）の名前と項目で書き、地の文の語は `{Problem}` の形で埋め込む。モデルで名前を変えると型の誤りになり、言い換え（「問題」「タスク」など）は `pnpm arch` が止める。下の表は `pnpm arch` が書き出す。場面は [ADR-0031](adr/0031-画面を計画と着手と地図とライブラリの4つの場面にする.md) の分け方。

<!-- stories:start（pnpm arch が書く。手で直さない） -->

## 一覧

| ID | 決める作業 | どんなとき | 前に済んでいるもの | 今の場面 | 関わる判断 |
| :- | :- | :- | :- | :- | :- |
| S01 | Goal を立てる | 上の構想と、強く感じている課題から、次に目指す姿を決めたいとき | — | **空き** | — |
| S02 | 課題を Goal に束ねる | Goal を立てたあとに、その障壁になっている課題を集めるとき | S01 | 地図 | — |
| S03 | 課題の優先を決める | 課題どうしの前後を俯瞰して、どれから解くかを決めたいとき | S02 | 地図 | — |
| S04 | 課題を解く重さを見積もる | 優先を決めるのに、課題の中のアプローチとアクションの大きさが要るとき | — | 地図 | — |
| S05 | アクションをマイルストーンに入れる | 着手する Goal が決まったあとに、その中のアクションを検討してマイルストーンに振るとき | S03、S04 | 計画 | — |
| S06 | マイルストーンを俯瞰する | マイルストーンに入れたアクションが、どの Goal にどれだけ振られているかを見るとき | S05 | 計画 | — |
| S07 | 今日やるアクションを選ぶ | 前に要るアクションが済んで、今始められるものから 1 つ選ぶとき | S05 | 着手 | — |
| S08 | Goal の進み具合を見る | Goal の中の課題・アプローチ・アクションが、どこまで進んだかを見るとき | S05 | 計画 | — |
| S09 | 課題をレビューする | 課題が上の構想に照らして大事か、どの知見を手がかりにしているかを確かめるとき | S02 | 地図 | — |
| S10 | 知見を読み返す | 取り込んだインプットから拾った知見を、課題を考える手がかりとして読み返すとき | — | ライブラリ | — |

## 見るものと判断の材料

| ID | 見るもの | まとめ方 | 判断の材料 | 見せないもの |
| :- | :- | :- | :- | :- |
| S01 | Goal（`Goal`）<br>課題（`Problem`）<br>知見（`Insight`） | 領域（`Area`） | 課題の気にしていること（`Problem.concern`）<br>知見の本文（`Insight.text`） | アクション（`Action`）<br>アクションのつながり（`ActionLink`） |
| S02 | Goal（`Goal`）<br>課題（`Problem`）<br>Goal のつながり（`GoalLink`）<br>課題のつながり（`ProblemLink`） | Goal（`Goal`） | Goal のつながりの理由（`GoalLink.reason`）<br>課題のつながりの種類（`ProblemLink.kind`） | アクションのつながり（`ActionLink`） |
| S03 | 課題（`Problem`）<br>課題のつながり（`ProblemLink`） | Goal（`Goal`） | Goal のつながり（`GoalLink`）<br>課題のつながりの種類（`ProblemLink.kind`）<br>アクションの見積もり（SP）（`Action.sp`） | アクションのつながり（`ActionLink`） |
| S04 | 課題（`Problem`）<br>アプローチ（`Approach`）<br>アクション（`Action`）<br>アクションのつながり（`ActionLink`） | 課題（`Problem`） | アクションの見積もり（SP）（`Action.sp`）<br>アプローチの効きそうな理由（`Approach.why`） | — |
| S05 | Goal（`Goal`）<br>アクション（`Action`）<br>マイルストーン（`Milestone`） | Goal（`Goal`） | マイルストーンの上限（`Milestone.capacity`）<br>Goal の工数（`Goal.budget`）<br>アクションの見積もり（SP）（`Action.sp`）<br>アクションのつながり（`ActionLink`） | — |
| S06 | マイルストーン（`Milestone`）<br>Goal（`Goal`）<br>アクション（`Action`） | Goal（`Goal`） | マイルストーンの上限（`Milestone.capacity`）<br>Goal の工数（`Goal.budget`）<br>アクションの見積もり（SP）（`Action.sp`）<br>アクションの状態（`Action.status`） | アクションのつながり（`ActionLink`） |
| S07 | アクション（`Action`）<br>アクションのつながり（`ActionLink`） | Goal（`Goal`） | アクションの状態（`Action.status`）<br>アクションのつながりの種類（`ActionLink.kind`）<br>アクションのマイルストーン（`Action.milestone`） | — |
| S08 | Goal（`Goal`）<br>課題（`Problem`）<br>アプローチ（`Approach`）<br>アクション（`Action`） | Goal（`Goal`） | アクションの状態（`Action.status`）<br>アクションの見積もり（SP）（`Action.sp`）<br>アクションの使った時間（`Action.hours`）<br>課題の状態（`Problem.status`） | アクションのつながり（`ActionLink`） |
| S09 | 課題（`Problem`）<br>知見（`Insight`）<br>インプット（`Source`）<br>Goal のつながり（`GoalLink`） | Goal（`Goal`） | Goal のつながりの理由（`GoalLink.reason`）<br>課題の課題と見た理由（`Problem.why`）<br>知見の手がかりになる課題（`Insight.problems`） | アクション（`Action`） |
| S10 | インプット（`Source`）<br>知見（`Insight`）<br>インプットのつながり（`SourceLink`） | インプットのまとまり（`Source.collection`） | 知見の種類（`Insight.kind`）<br>知見の書き手（`Insight.author`）<br>インプットの受け取り方（`Source.taken`） | — |

## 空き

今それを支える場面がないストーリー。

- S01 Goal を立てる

## どのストーリーからも参照されないもの

ドメインモデルにあるが、どのストーリーも見ない・材料にしないもの。ストーリーが足りないか、モデルに要らないものがあるかを見る。

- コンテキスト（`Context`）
- アプローチのつながり（`ApproachLink`）
- セッション（`Session`）
- 資料（`Slide`）
- 値（`VocabEntry`）

<!-- stories:end -->
