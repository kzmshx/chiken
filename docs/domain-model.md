# ドメインモデル

chiken が扱うものと、そのつながり。定義の正本は [schema/model.ts](../schema/model.ts)（zod）で、下の図・用語・値の決まりと JSON Schema は `pnpm diagram` がそこから書き出す。ファイルをまたぐ決まり（参照の切れ、前後の輪）は点検（node/root/check.ts）が確かめる。ファイルとしての置き方は [data-layout.md](data-layout.md)。

<!-- generated:start (written by pnpm diagram. Do not edit by hand) -->

## Diagram

```mermaid
classDiagram
  direction LR
  class Context["Context"] {
    Name
    Summary?
  }
  class Area["Area"] {
    Name
    Summary
  }
  class Milestone["Milestone"] {
    Start
    End
    Capacity?
  }
  class Goal["Goal"] {
    Kind : improve / keep
    Origin : self / ai
    Status : idea / doing / done / dropped
    Name
    Target state?
    Still unknown?
    Groups? : list
  }
  class GoalLink["Goal link"] {
    Reason
    Main : yes / no
  }
  class Problem["Problem"] {
    Origin : self / ai
    Status : open / resolved / archived
    Name
    Now : list
    Concerns? : list
    My view? : list
    Why it is a problem?
    Groups? : list
  }
  class ProblemLink["Problem link"] {
    Kind : pre / ease / same
    Reason
  }
  class Approach["Approach"] {
    Origin : self / ai
    Name
    Why it may work?
    Groups? : list
  }
  class ApproachLink["Approach link"] {
    Kind : pre / alt
    Reason
  }
  class Session["Session"] {
    Date and time
    Day
    Time
    Name
    Title?
    Speaker?
    Firsthand : yes / no
    Summary?
    Takeaway?
    Key points of the slides? : list
    Slides? : list
  }
  class Slide["Slides"] {
    Label
    Host
    URL
  }
  class Source["Source"] {
    Name
    Title?
    Collection?
    Medium?
    Taken? : live / watched / read / skimmed
    Note type? : research / plan / record
    Role? : strategy
    Date and time?
    Taken at?
    Summary?
    Key points? : list
    Links? : list
    URL?
    Body?
    Groups? : list
  }
  class Insight["Insight"] {
    Text
    Speaker?
    Kind : fact / impression
    Author : self / external / ai
    What can be checked?
    Scope?
    Cite?
    Groups? : list
  }
  class InsightLink["Insight link"] {
    To
    Model at the other end : Goal / Problem / Approach / Action
    Reason?
    Reason author?
  }
  class Action["Action"] {
    Kind : study / try / change
    Origin : self / ai
    Status : idea / doing / done / dropped
    Name
    Why it may work?
    SP estimate?
    Hours spent?
    What to verify?
    Done when?
    Groups? : list
    Details?
  }
  class ActionLink["Action link"] {
    Kind : pre / alt
    Reason
  }
  class SourceLink["Source link"] {
    Kind : refer / same
    Reason?
  }
  class VocabEntry["Value"] {
    Display name
    Icon? : presentation / file-text / video / podcast / book / graduation-cap / files / notebook-pen / messages-square / users / mic / monitor-play / newspaper / scroll-text / calendar / library / layers / wrench / flask-conical / lightbulb / globe / mail / image / code / circle-help
    Base value?
  }
  Area "*" --> "0..1" Context : Context
  Goal "*" --> "0..1" Milestone : Budget
  GoalLink "*" --> "1" Goal : Goal
  GoalLink "*" --> "1" Problem : Problem
  Problem "*" --> "1" Area : Area
  Problem "*" --> "0..1" Source : Found in
  ProblemLink "*" --> "1" Problem : Earlier problem
  ProblemLink "*" --> "1" Problem : Later problem
  Approach "*" --> "1" Problem : Main problem
  Approach "*" --> "*" Problem : Also moves
  ApproachLink "*" --> "1" Approach : Earlier approach
  ApproachLink "*" --> "1" Approach : Later approach
  Source "*" --> "0..1" Session : Session
  Source "*" --> "0..1" Action : Action of the result
  Insight "*" --> "1" Source : Source
  InsightLink "*" --> "1" Insight : Insight
  Action "*" --> "0..1" Problem : Main problem
  Action "*" --> "0..1" Approach : Approach
  Action "*" --> "0..1" Goal : Goal
  Action "*" --> "*" Problem : Also moves
  Action "*" --> "0..1" Milestone : Milestone
  ActionLink "*" --> "1" Action : Earlier action
  ActionLink "*" --> "1" Action : Later action
  SourceLink "*" --> "1" Source : Referring source
  SourceLink "*" --> "1" Source : Referred source
```

## Terms

| Entity | Meaning |
| :- | :- |
| Context | The organization or project a problem belongs to (a company, personal development and so on). One data folder can hold more than one, and each area belongs to one of them. Insights can be used across contexts |
| Area | A category of problems, such as architecture and API, or databases |
| Milestone | The period an action goes into (a quarter, for example). Listed in milestones of chiken.yaml |
| Goal | The next state to aim for, bundling some problems when deciding what to start. Not the ultimate ideal (ADR-0029) |
| Goal link | Bundles a problem into a goal. Written with a reason in goals of the problem |
| Problem | Something in a context that the user feels, or that AI proposes |
| Problem link | The order between problems. Links inferred by AI are treated as accepted too |
| Approach | A way that should move a problem forward. Held as a hypothesis and tested by the results of the actions under it. Used when two or more actions share the same hypothesis. Its status and SP come from the actions under it (ADR-0029) |
| Approach link | The same shape as an action link. Alternative ways are written as either one (alt) |
| Session | A source in an event collection whose date and time has a time (not a note. Includes ones not heard) |
| Slides | The published slides of a session (Speaker Deck and so on) |
| Source | Where insights are written |
| Insight | Something picked up from a source. Facts, cases and numbers (fact), or how the user took it (impression) |
| Insight link | An insight supports a goal, problem, approach or action. The meaning depends on the model at the other end (goal: a reason to aim for it, problem: a help, approach: grounds for why it should work, action: grounds). Written in to of the insight in the source note (ADR-0034) |
| Action | A unit that can be started (a PBI). The next thing to do for a problem. Study, try or change |
| Action link | The order of the work. Held apart from problem links |
| Source link | A talk introduced an article, an article cites a paper, two sources share a topic, and so on (ADR-0018). Written in refs of the referring note |
| Value | A value of medium or collection kind. The core values and those added in vocab of chiken.yaml |

## Values

| Entity | Field | Values | Meaning |
| :- | :- | :- | :- |
| Goal | Kind | `improve` / `keep` | Improve (improve, closes the gap with now) or keep (keep, holds a good state) |
| Goal | Origin | `self` / `ai` | The user (self) or an AI proposal (ai) |
| Goal | Status | `idea` / `doing` / `done` / `dropped` | Idea (idea) when not written |
| Problem | Origin | `self` / `ai` | The user (self) or an AI proposal (ai) |
| Problem | Status | `open` / `resolved` / `archived` | Open (open) when not written |
| Problem link | Kind | `pre` / `ease` / `same` | A prerequisite (pre), makes it easier (ease) or similar structure (same) |
| Approach | Origin | `self` / `ai` | The user (self) or an AI proposal (ai) |
| Approach link | Kind | `pre` / `alt` | Needed first (pre) or either one (alt). alt has no direction |
| Source | Taken | `live` / `watched` / `read` / `skimmed` | Heard live (live), Watched a recording (watched), Read in full (read), Slides or summary only (skimmed) |
| Source | Note type | `research` / `plan` / `record` | Research (research), Plan (plan), Record (record) |
| Source | Role | `strategy` | Strategy (strategy) |
| Insight | Kind | `fact` / `impression` | A fact (fact) or an impression (impression) |
| Insight | Author | `self` / `external` / `ai` | The user (self), an outside speaker, document or article (external), or an AI proposal (ai) |
| Insight link | Model at the other end | `Goal` / `Problem` / `Approach` / `Action` | Set when reading, from which model the ID at the other end belongs to. The screen and the report read this, not the form of the ID |
| Action | Kind | `study` / `try` / `change` | How deep it goes: study (makes material for a decision), try (a small move in one place) or change (changes how the team or production works) |
| Action | Origin | `self` / `ai` | The user (self) or an AI proposal (ai) |
| Action | Status | `idea` / `doing` / `done` / `dropped` | Idea (idea) when not written |
| Action link | Kind | `pre` / `alt` | Needed first (pre) or either one (alt). alt has no direction |
| Source link | Kind | `refer` / `same` | Refers to (refer, has a direction) or the same topic (same, no direction) |
| Value | Icon | `presentation` / `file-text` / `video` / `podcast` / `book` / `graduation-cap` / `files` / `notebook-pen` / `messages-square` / `users` / `mic` / `monitor-play` / `newspaper` / `scroll-text` / `calendar` / `library` / `layers` / `wrench` / `flask-conical` / `lightbulb` / `globe` / `mail` / `image` / `code` / `circle-help` | The icon of a value list entry (a Lucide name) |

<!-- generated:end -->

## 決めたこと

- **出どころは 2 つ** : 課題もアクションも、自分が感じたものか、AI の提案か。AI が補ったり推測したりしたものは、すべて提案として扱う
- **課題のつながりは出どころを持たない** : 課題どうしの前後は推論を含むが、採ったものとして扱う
- **アクションは課題と N : N** : アクションは主な課題を 1 つ持ち、あわせて進む課題を持てる。一覧は主な課題の下に 1 回だけ並べ、あわせて進む課題は詳細の欄に出す
- **知見は事実と所感に分ける** : インプットの事実・事例・数字は事実（fact）、自分の受け止めは所感（impression）。書き手は自分・外部（登壇者・資料・記事）・AI の提案の 3 つ
- **アクションのつながりは 2 種類** : 前に要る（段取りの順序）と、どちらか（代わりの案）。課題のつながりとは独立に持つ
- **コンテキストは領域の上に置く** : 1 つのデータフォルダに複数のコンテキスト（組織・プロジェクト）を置き、領域はどれかのコンテキストに属する。知見はコンテキストをまたいで使える
- **見せる範囲はグループで決める** : 課題・アクション・インプット・知見にグループを付け、エクスポートごとに含めるグループと外すグループを指定する。インプットのグループはその知見にも効く（ADR-0011）
