# ストーリー

使う人が、いつ、何を決めるために、どの段とつながりを見るか。1 つのストーリーは、決める作業の 1 つにあたる。機能と画面を足すときの道標にする（ADR-0033）。

正本は [architecture/stories.ts](../architecture/stories.ts)。見るもの・判断の材料などはドメインモデル（[schema/model.ts](../schema/model.ts)）の名前と項目で書き、地の文の語は `{Problem}` の形で埋め込む。モデルで名前を変えると型の誤りになり、言い換え（「問題」「タスク」など）は `pnpm arch` が止める。下の表は `pnpm arch` が書き出す。場面は [ADR-0031](adr/0031-画面を計画と着手と地図とライブラリの4つの場面にする.md) の分け方。

<!-- stories:start (written by pnpm arch. Do not edit by hand) -->

## List

| ID | Deciding task | When | Needed first | Scene now | Decisions |
| :- | :- | :- | :- | :- | :- |
| S01 | Set a Goal | When deciding the next state to aim for, from the strategy above and each Problem felt strongly | — | Plan | [ADR-0034](adr/0034-%E7%9F%A5%E8%A6%8B%E3%81%AE%E3%81%A4%E3%81%AA%E3%81%8C%E3%82%8A%E3%82%92%E3%81%A9%E3%81%AE%E3%83%A2%E3%83%87%E3%83%AB%E3%81%AB%E3%82%82%E7%90%86%E7%94%B1%E3%81%A4%E3%81%8D%E3%81%A7%E7%B5%90%E3%81%B9%E3%82%8B1%E3%81%A4%E3%81%AE%E5%BD%A2%E3%81%AB%E3%81%99%E3%82%8B.md)<br>[ADR-0036](adr/0036-Goal%E3%82%92%E7%AB%8B%E3%81%A6%E3%82%8B%E3%83%9A%E3%83%BC%E3%82%B8%E3%82%92%E8%A8%88%E7%94%BB%E3%81%AE%E5%A0%B4%E9%9D%A2%E3%81%AB%E7%BD%AE%E3%81%8D%E6%A7%8B%E6%83%B3%E3%81%8B%E3%82%89Goal%E3%81%A8%E8%AA%B2%E9%A1%8C%E3%81%B8%E7%B7%9A%E3%81%A7%E3%81%A4%E3%81%AA%E3%81%90.md)<br>[ADR-0037](adr/0037-%E7%B7%A8%E9%9B%86%E3%83%A2%E3%83%BC%E3%83%89%E3%81%AEGoal%E3%81%AE%E3%83%9A%E3%83%BC%E3%82%B8%E3%81%A7%E7%B7%9A%E3%82%92%E4%BC%B8%E3%81%B0%E3%81%97%E3%81%A6Goal%E3%82%92%E7%AB%8B%E3%81%A6%E8%AA%B2%E9%A1%8C%E3%82%92%E6%9D%9F%E3%81%AD%E3%82%8B.md) |
| S02 | Bundle each Problem into a Goal | After setting a Goal, when gathering each Problem that stands in its way | S01 | Plan | [ADR-0036](adr/0036-Goal%E3%82%92%E7%AB%8B%E3%81%A6%E3%82%8B%E3%83%9A%E3%83%BC%E3%82%B8%E3%82%92%E8%A8%88%E7%94%BB%E3%81%AE%E5%A0%B4%E9%9D%A2%E3%81%AB%E7%BD%AE%E3%81%8D%E6%A7%8B%E6%83%B3%E3%81%8B%E3%82%89Goal%E3%81%A8%E8%AA%B2%E9%A1%8C%E3%81%B8%E7%B7%9A%E3%81%A7%E3%81%A4%E3%81%AA%E3%81%90.md)<br>[ADR-0037](adr/0037-%E7%B7%A8%E9%9B%86%E3%83%A2%E3%83%BC%E3%83%89%E3%81%AEGoal%E3%81%AE%E3%83%9A%E3%83%BC%E3%82%B8%E3%81%A7%E7%B7%9A%E3%82%92%E4%BC%B8%E3%81%B0%E3%81%97%E3%81%A6Goal%E3%82%92%E7%AB%8B%E3%81%A6%E8%AA%B2%E9%A1%8C%E3%82%92%E6%9D%9F%E3%81%AD%E3%82%8B.md) |
| S03 | Decide the priority of each Problem | When looking over the order between each Problem and the others to decide which to solve first | S02 | Map | [ADR-0035](adr/0035-%E8%AA%B2%E9%A1%8C%E3%81%AE%E5%84%AA%E5%85%88%E3%82%92%E6%B1%BA%E3%82%81%E3%82%8B%E6%9D%90%E6%96%99%E3%82%92%E3%81%A4%E3%81%AA%E3%81%8C%E3%82%8A%E3%81%8B%E3%82%89%E5%87%BA%E3%81%97%E6%A7%8B%E6%83%B3%E3%81%AE%E3%82%A4%E3%83%B3%E3%83%97%E3%83%83%E3%83%88%E3%81%AB%E5%8D%B0%E3%82%92%E4%BB%98%E3%81%91%E3%82%8B.md) |
| S04 | Estimate the weight of solving a Problem | When deciding priority needs the size of each Approach and Action under a Problem | — | Map | — |
| S05 | Put an Action into a Milestone | After the Goal to start on is decided, when weighing each Action under it and assigning it to a Milestone | S03, S04 | Plan | — |
| S06 | Look over a Milestone | When seeing which Goal each Action in a Milestone goes to, and how much | S05 | Plan | — |
| S07 | Pick an Action for today | When the Action needed first is done, and one is picked from what can start now | S05 | Now | — |
| S08 | See the progress of a Goal | When seeing how far each Problem, Approach and Action under a Goal has come | S05 | Plan | — |
| S09 | Review a Problem | When checking whether a Problem matters in light of the strategy above, and which Insight it takes as grounds | S02 | Map | [ADR-0034](adr/0034-%E7%9F%A5%E8%A6%8B%E3%81%AE%E3%81%A4%E3%81%AA%E3%81%8C%E3%82%8A%E3%82%92%E3%81%A9%E3%81%AE%E3%83%A2%E3%83%87%E3%83%AB%E3%81%AB%E3%82%82%E7%90%86%E7%94%B1%E3%81%A4%E3%81%8D%E3%81%A7%E7%B5%90%E3%81%B9%E3%82%8B1%E3%81%A4%E3%81%AE%E5%BD%A2%E3%81%AB%E3%81%99%E3%82%8B.md)<br>[ADR-0038](adr/0038-%E8%AA%B2%E9%A1%8C%E3%81%AE%E3%83%AC%E3%83%93%E3%83%A5%E3%83%BC%E3%82%92%E7%90%86%E7%94%B1%E3%81%AE%E3%81%82%E3%82%8B%E7%9F%A5%E8%A6%8B%E3%81%AE%E3%81%A4%E3%81%AA%E3%81%8C%E3%82%8A%E3%81%A7%E8%A1%A8%E3%81%97AI%E3%81%AE%E7%90%86%E7%94%B1%E3%81%AB%E5%8D%B0%E3%82%92%E4%BB%98%E3%81%91%E3%82%8B.md)<br>[ADR-0039](adr/0039-%E8%AA%B2%E9%A1%8C%E3%81%AE%E7%8A%B6%E6%85%8B%E3%82%92%E9%96%89%E3%81%98%E3%82%8B%E6%93%8D%E4%BD%9C%E3%81%A8%E6%88%BB%E3%81%99%E6%93%8D%E4%BD%9C%E3%81%AB%E3%81%97%E8%A9%B3%E7%B4%B0%E3%81%AE%E6%AC%84%E3%82%92%E8%A1%A8%E7%A4%BA%E3%81%AE%E4%B8%8A%E3%81%A7%E7%9B%B4%E3%81%99.md) |
| S10 | Reread an Insight | When rereading each Insight picked up from an ingested Source, as help for thinking about a Problem | — | Library | — |

## What it sees and weighs

| ID | Sees | Grouped by | Weighs | Hides |
| :- | :- | :- | :- | :- |
| S01 | Goal (`Goal`)<br>Problem (`Problem`)<br>Insight (`Insight`)<br>Insight link (`InsightLink`)<br>Goal link (`GoalLink`) | Source (`Source`) | Role of Source (`Source.role`)<br>Text of Insight (`Insight.text`)<br>Reason of Insight link (`InsightLink.reason`)<br>Concerns of Problem (`Problem.concern`)<br>Reason of Goal link (`GoalLink.reason`) | Action (`Action`)<br>Action link (`ActionLink`) |
| S02 | Goal (`Goal`)<br>Problem (`Problem`)<br>Goal link (`GoalLink`)<br>Problem link (`ProblemLink`) | Goal (`Goal`) | Reason of Goal link (`GoalLink.reason`)<br>Kind of Problem link (`ProblemLink.kind`) | Action link (`ActionLink`) |
| S03 | Problem (`Problem`)<br>Problem link (`ProblemLink`) | Goal (`Goal`) | Reason of Insight link (`InsightLink.reason`)<br>Role of Source (`Source.role`)<br>Kind of Problem link (`ProblemLink.kind`)<br>SP estimate of Action (`Action.sp`) | Action link (`ActionLink`) |
| S04 | Problem (`Problem`)<br>Approach (`Approach`)<br>Action (`Action`)<br>Action link (`ActionLink`) | Problem (`Problem`) | SP estimate of Action (`Action.sp`)<br>Why it may work of Approach (`Approach.why`) | — |
| S05 | Goal (`Goal`)<br>Action (`Action`)<br>Milestone (`Milestone`) | Goal (`Goal`) | Capacity of Milestone (`Milestone.capacity`)<br>Budget of Goal (`Goal.budget`)<br>SP estimate of Action (`Action.sp`)<br>Action link (`ActionLink`) | — |
| S06 | Milestone (`Milestone`)<br>Goal (`Goal`)<br>Action (`Action`) | Goal (`Goal`) | Capacity of Milestone (`Milestone.capacity`)<br>Budget of Goal (`Goal.budget`)<br>SP estimate of Action (`Action.sp`)<br>Status of Action (`Action.status`) | Action link (`ActionLink`) |
| S07 | Action (`Action`)<br>Action link (`ActionLink`) | Goal (`Goal`) | Status of Action (`Action.status`)<br>Kind of Action link (`ActionLink.kind`)<br>Milestone of Action (`Action.milestone`) | — |
| S08 | Goal (`Goal`)<br>Problem (`Problem`)<br>Approach (`Approach`)<br>Action (`Action`) | Goal (`Goal`) | Status of Action (`Action.status`)<br>SP estimate of Action (`Action.sp`)<br>Hours spent of Action (`Action.hours`)<br>Status of Problem (`Problem.status`) | Action link (`ActionLink`) |
| S09 | Problem (`Problem`)<br>Insight (`Insight`)<br>Insight link (`InsightLink`)<br>Source (`Source`)<br>Goal link (`GoalLink`) | Goal (`Goal`) | Reason of Goal link (`GoalLink.reason`)<br>Why it is a problem of Problem (`Problem.why`)<br>Status of Problem (`Problem.status`)<br>Reason of Insight link (`InsightLink.reason`)<br>Reason author of Insight link (`InsightLink.by`)<br>Scope of Insight (`Insight.scope`) | Action (`Action`) |
| S10 | Source (`Source`)<br>Insight (`Insight`)<br>Source link (`SourceLink`) | Collection of Source (`Source.collection`) | Kind of Insight (`Insight.kind`)<br>Author of Insight (`Insight.author`)<br>Taken of Source (`Source.taken`) | — |

## Gaps

Stories that no scene supports now.

None

## Not referred to by any story

In the domain model, but no story sees or weighs it. See whether a story is missing or the model has something it does not need.

- Context (`Context`)
- Area (`Area`)
- Approach link (`ApproachLink`)
- Session (`Session`)
- Slides (`Slide`)
- Value (`VocabEntry`)

<!-- stories:end -->
