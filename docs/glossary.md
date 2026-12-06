# Glossary

<!-- Written by pnpm diagram from src/domain/glossary.ts. Do not edit by hand -->

The words chiken uses in its docs, on its screen and in its data, with their Japanese words and where they live. The source of the types is [src/domain/model.ts](../src/domain/model.ts) and [src/store/markdown-folder/layout.ts](../src/store/markdown-folder/layout.ts) (JSON Schema in [schema/json/](../schema/json)), and how to write the files is in [data-layout.md](data-layout.md). To change a word, change [src/domain/glossary.ts](../src/domain/glossary.ts) and run `pnpm diagram`.

## Things

| Term | Japanese | Data and code | Meaning |
| :- | :- | :- | :- |
| Knowledge base | ナレッジベース | `KnowledgeBase` | Everything chiken works on: sources, insights, problems, goals, approaches and actions, and the links between them. Kept in a data folder, shown by the screen and by exports. Each user has their own |
| Data folder | データフォルダ | `--folder`, `CHIKEN_FOLDER`, `DataFolder` | The Markdown folder with a fixed structure where a knowledge base is kept (ADR-0002). It holds problems, actions, source notes and settings. chiken reads and writes it, and keeps no data of its own |
| Context | コンテキスト | `contexts`, `Context` | The organization or project a problem belongs to. One data folder can hold more than one. Shown in the home title ("Problems of <context>") |
| Area | 領域 | `areas`, `Area` | A category of problems. Each area belongs to a context |
| Goal | 目標 | `goals/`, `Goal` | The next state to aim for, bundling some problems when deciding what to start. Not the ultimate ideal. Either improve (`improve`) or keep (`keep`) (ADR-0029) |
| Problem | 課題 | `problems/`, `Problem` | A problem as it is felt now, put into words as is |
| Approach | アプローチ | `approaches/`, `Approach` | A way that should move a problem forward. Held as a hypothesis and tested by the results of the actions under it. Used when two or more actions share the same hypothesis. An action over 3 SP is raised with `action promote` and split |
| Action | アクション | `actions/`, `Action` | A unit that can be started (a PBI). The next thing to do for a problem. One of study, try and change |
| Question | 論点 | `questions/`, `Question` | What has to be decided or found out to go on, under a goal, a problem or an approach: a choice (which way to take, with approaches and actions as its options) or a fact (what is true). Holds the criteria and the answer. Settled, it tells which options were chosen; the others are not chosen and add no SP (ADR-0053) |
| Step | 手順 | The steps section of an action body (`sections.action.steps`) | A small task inside an action. Its progress is tracked in the tool that holds work tasks. An action under 1 SP is folded into steps with `action fold` |
| Milestone | マイルストーン | `milestones` in `chiken.yaml`, `milestone` of an action, `Milestone` | The period an action goes into, such as a quarter. Picked on the plan scene |
| Source | インプット | `sources/`, `Source` | One thing insights were picked up from (a talk, an article, a note). One note is one source |
| Collection | まとまり | `_index.md`, `collection`, `--collection` of the CLI | A folder that groups sources. The core kinds are event, series and book, and `vocab` can add more |
| Session | セッション | `sessions`, `Session` | A source in an event collection whose `at` has a time (not a note). Its ID is the source ID. The day number is counted from `dates` of the collection and `at` |
| Note | ノート | The body of a source note, `body` of `Source` | What is written about a source, shown on a tab of the source detail. For research it is the report itself, for a talk the flow and the numbers. The title line and a body of only a URL are left out (ADR-0021) |
| Insight | 知見 | `insights` of a source note, `Insight` | Something picked up from a source. Either a fact (`fact`) or an impression (`impression`). Not a file of its own, pointed to as `<source ID>#<n>` |
| Export | エクスポート | `exports` in `chiken.yaml`, `chiken build` | One HTML file that shows a knowledge base, narrowed to what the export shows. Its title is on the top bar. An export with `release` can also be a zip (`chiken release`) |
| Library | ライブラリ | `Front.library` | The scene for reading sources and insights. Its name in an export that does not narrow the range to one collection |

## Links

| Term | Japanese | Data and code | Meaning |
| :- | :- | :- | :- |
| Earlier problem | 前にある課題・後に続く課題 | `before` of the later problem. `up` (earlier) and `down` (later) of `ProblemLink` | Order between problems: a prerequisite (`pre`), makes it easier (`ease`) or similar structure (`same`) |
| Needed first | この前に要る・この後に続く | `needs` of the later action, approach or question. `from` (earlier) and `to` (later) of `ActionLink`, `ApproachLink`, `QuestionLink` and `QuestionWait` | The order of work: what has to be done first (`pre`). For a question, what has to be finished before it can be decided. For an action or an approach, also a question it waits for: it cannot start until the question is settled, and neither can any action under a waiting approach (ADR-0081) |
| Option | 選択肢 | `option` of an approach or an action | Makes an approach or an action one of the ways a question chooses between. Written on the option, not on the question (ADR-0053) |
| Chosen | 選んだ・選ばなかった | `chosen` of a question | The options a settled question chose. The other options are not chosen: shown faded, not added to SP, not offered on the now scene. Their own status is not rewritten (ADR-0053) |
| Priority inputs | 優先を決める材料 | `weighProblems` and `ProblemWeight` in `src/domain/priority-inputs.ts`. `chiken problem ls` | What to look at side by side when ranking problems: the number of strategy insights, the later and earlier problems (followed through indirect ones, not through similar structure), and the SP and unestimated count of actions not done yet. Not stored, worked out from the links (ADR-0035). Shown as columns of the problem list and in the problem detail |
| Insight link | 目指す理由になる知見・手がかりになる知見・根拠の知見・結ぶ先 | `to` of an insight (an ID or `{id, reason}`; `<goal or approach>#<n>` for one end condition). `insight`, `to`, `toEntity` (the model at the other end), `end` (the number of the end condition) and `reason` of `InsightLink`. `tag` and `untag` of the CLI | What an insight supports. The meaning depends on the model at the other end: a reason behind a goal, a help for a problem, a basis for an approach or an action. A link to one end condition of a goal or approach is grounds for that condition and counts among the grounds of the goal or approach (ADR-0093). The reason is optional (ADR-0034) |
| Source link | 参照しているインプット・参照されているインプット・同じ話題のインプット | `refs` of the referring note. `from`, `to` and `kind` (`refer` / `same`) of `SourceLink` | A talk introduced an article, an article cites a paper, or two sources share a topic |
| Main parent, also | 主な課題・アプローチ・目標、あわせて進む課題 | `problem`, `approach`, `goal` and `also` of an action, `problem` and `also` of an approach, the first and later `goals` of a problem | The level above each level. There is one main parent, and following it gives a tree. SP and hours add up along this tree, and also does not add |
| Grounds | 手がかり | `InsightLink` with a reason. `reviewProblems` in `src/domain/review-inputs.ts`, `grounds` and `loose` of `ProblemReview`. `grounds` of `chiken problem ls`, `insight ls --unreasoned` | Insights linked with a written reason. Read as checked grounds, and insights without a reason as not checked yet. Reviewing a problem means picking grounds, writing reasons and removing loosely related insights (ADR-0038). Shown as a column of the problem list and in the review of the problem detail |
| Reason author | AI の印 | `by: ai` in `to` of an insight. `InsightLink.by`. `tag … --reason … --by ai` of the CLI | The mark of a reason written by AI, next to the reason. It goes away when the user rewrites the reason (ADR-0038) |
| Bundling goal | 主な目標・あわせて束ねる目標 | `goals` of a problem (`id` and `reason`). `GoalLink` | Bundles a problem into a goal. The reason says why the problem stands in the way of the goal |
| Result | 結果 | `action` of a record note (`type: record`) | What was learned by trying an action. Held as insights of the record note. Shown in the action detail |
| Found in | 気づいたインプット | `found` of a problem | The source where the problem was noticed. Shown as "A problem noticed in <source>" |

## Values

| Term | Japanese | Data and code | Meaning |
| :- | :- | :- | :- |
| Medium | 媒体 | `medium` of a source | The core values are talk, article, video, podcast, book, paper, doc, note, interview and meeting. `vocab` in `chiken.yaml` can add more |
| Goal proposal | 目標の候補 | A goal with `origin: ai` | A next state to aim for that AI proposed, shown with a dashed tag. The origin is not rewritten when the user takes it (ADR-0036) |
| Status | 状態 | `status` of actions (`idea` / `doing` / `done` / `dropped`), `status` of goals (`done` / `dropped`; open when absent, ADR-0074), `status` of problems (`open` / `resolved` / `archived`), `status` of questions (`open` / `settled` / `dropped`) | Only what a person decides: whether an action has started or ended, whether a goal was reached or given up, whether a problem no longer feels like one (resolved) or is no longer followed (archived, ADR-0039). Without it, idea for actions and open for the rest. Approaches have none and take it from the actions under them |
| Estimate | SP | `sp` (1 / 2 / 3) of an action | The size of an action (about 4, 8 and 16 hours). Levels above add up along the tree of main parents. The hours spent are kept by the tracker, not by chiken (ADR-0074) |
| Color | 色 | `color` of goals and problems (blue / orange / teal / amber / pink / green / violet / red / brown) | The color a goal or a problem takes on the screen (ADR-0055). Without it, a goal takes the color of its ID and a problem that of its area |
| Budget | 予算 | `budget` of a goal (milestone to SP) | The SP planned for a goal in each milestone. Taken from the capacity of the milestone. Not what reaching the goal needs. Without it, the goal counts only the SP of your actions (ADR-0073) |
| Capacity | 上限 | `capacity` of a milestone | The SP that can be used in the period, such as personal points for a quarter. The check reports when the budgets of goals add up to more |
| Kept back | 割り込みの取り置き | `reserve` of a milestone | The SP of the capacity kept back for interrupts not known yet (ADR-0071). What remains is the capacity less this and the budgets. Interrupts already known are actions |
| Draft | 素案 | `draft: true` of a milestone | A milestone laid out but not taken yet (ADR-0071). Its actions are shown as a draft and not offered to start. Taking it is removing draft |
| Hours lost a week | 失っている時間/週 | `cost` of a problem (a number, a range `[lower, upper]`, or `none`) | The hours a week the team loses to a problem today (ADR-0071). The returns of a goal are the sum over its problems. `none` says it loses no time that can be counted (ADR-0090); without it, not filled in (never read as 0) |
| Returns | 取り戻せる時間/週 | `returns` of a goal in a ledger (`milestone ls --json`, `dump --json`) | The hours a week a goal gives back when reached: the cost of its open problems added up (ADR-0071). Hours lost is the word on a problem, returns the word on a goal |
| Not set | 未設定 | `noCost` of a goal in a ledger | The open problems of a goal without cost (`cost: none` is filled in; a risk or outsideCost does not fill it in). Never read as 0 (ADR-0071, ADR-0074, ADR-0090, ADR-0094) |
| Kept back for | 取り置きの内訳 | `reserveNote` of a milestone | One line on what the reserve is kept for (ADR-0073) |
| Hours lost a week by others | ほかの人が失う時間/週 | `outsideCost` of a problem (a number, or a range `[lower, upper]`) | The hours a week people outside the team lose to a problem (ADR-0073). Summed apart, never added to cost |
| Risk | リスク | `risk` of a problem (`high` / `medium` / `low`) | How bad the incidents a problem lets happen are (ADR-0073). Its grounds go in the body. A goal shows the highest risk of its open problems beside its returns |
| End conditions | 完了条件 | The numbered items of the "done when" section of a goal or an approach (`1. …`), pointed to as `G04#1` | What has to hold for a goal or an approach to be done, one per numbered item (ADR-0085). The number is read as written, so reordering the list does not renumber them |
| Moves | 役割 | `serves` of an action or approach (`[{id: G04#1, reason}]`) | The end conditions of a goal or approach that an action or approach moves (ADR-0085): its role. A goal with end conditions tells the actions to do that move none of them |
| History | 経緯 | `lineage` of a problem, approach or action (`[{id, how, date}]`) | Where an item came from: the items it was split off, merged from, folded from or promoted from, with the day (ADR-0084). Written by the commands that split, merge, fold and promote; the ID may point to an item that no longer exists |
| Expected done | 済む見込み | `due` of an action (YYYY-MM-DD) | The day the user expects an action done (ADR-0073). Carry-over expected done before the next milestone starts is listed apart and does not count against what remains, until the day passes |
| Carry-over | 持ち越しの見込み | Actions in earlier milestones, not done or dropped | Actions left in milestones that start before the one being planned, whether or not those have ended (ADR-0071). Shown in its ledger; moving them is up to the user |
| Taken | 受け取り方 | `taken` of a source | Heard live, watched a recording, read in full, or slides or summary only |
| Date and time | 日付と時刻、何日目 | `at` of a source (ISO 8601, with an offset when it has a time) | The date and time of the source itself: the start of a talk, the publication of an article |
| Taken at | 受け取った日 | `takenAt` of a source | The day the user heard, watched or read it. Without it, the same as the date and time. Used to order recent sources |
| Firsthand | 聴いた・読んだ、資料だけ | `firsthand` (in the export and of a session) | Taken as something other than slides or summary only (`skimmed`): heard live, watched a recording or read in full |
| Verify, until, why | 確かめること・完了条件・効きそうな理由 | `verify`, `until` and `why` of an action, the same names in `sections.action` | The three headings of an action body. Uses the same word as `verify` of an insight (what can be checked) |
| Value list | 値の一覧 | `vocab` in `chiken.yaml` (`id`, `label`, `icon`, `base`), `Vocab` | The values of medium and collection kind, shown with an icon and a display name, or as other. Users can add values to the core ones. An added value inherits the behavior of the core value in `base` |
| Origin | 自分が感じている・AI の提案 | `origin` of goals, problems, approaches, actions and questions (`self` / `ai`) | Whether the user put it forward or AI proposed it |
| Author | 書き手 | `author` of an insight (`self` / `external` / `ai`) | Who wrote the insight: the user, a talk, document or article, or AI |
| Role | 戦略 | `role` of a source (`strategy`) | What a source is for. A strategy (`strategy`) source writes down the strategy above, such as the policy of the organization. Optional (ADR-0035) |
| Scope, cite | 前提・位置 | `scope` and `cite` of an insight | The scope is the situation the insight held in (scale, shape of the organization, what was used). The cite is where in the source it is (a slide number, a time in a video, a section of an article). Both optional |
| Groups | グループ | `groups` (goals, problems, approaches, actions, questions, sources and insights), `include` and `exclude` of an export | Free names put on items, shown as badges on actions. Each export says which groups to include and exclude. The groups of a source also apply to its insights |
| Checks | 点検 | `checks` in `chiken.yaml`, `checks` of an export | A named set run on exports handed to others, the last stop against letting personal words out: replacements (`replace`), words that drop the sentence they are in (`drop`), and words that stop the export if they remain (`forbid`). Its name is also the name of whom the export is for: the texts kept for that name next to the usual ones (`sumFor` of an area, `for` in `priority.md`) are shown instead (ADR-0060). Not shown on the screen |
| Language | 言語 | `lang` in `chiken.yaml`, `lang` of an export, `lang` of `Payload` (`ja` / `en`) | The language of the screen and the report. The `lang` of the data folder is the default for every export and for edit mode, and the `lang` of an export changes only that export. Without either, it follows the written-in language (ADR-0028, ADR-0056). What users write (titles, names, areas, checks, display names in `vocab`) is not translated |
| Written-in language | 記述の言語 | `writtenIn` in `chiken.yaml`, `chiken init --written-in` (`ja` / `en`) | The language the data folder is written in. It sets the default section headings of the body and the language of the text chiken writes into notes. Japanese without it. It does not change the screen once `lang` is set (ADR-0056) |

## Tools

| Term | Japanese | Data and code | Meaning |
| :- | :- | :- | :- |
| Check | 点検 | `chiken check` | Checks IDs, references, values and cycles in a data folder. After a write command, an error rolls back the write and a warning is only reported |
| Lint | 検査 | `pnpm arch`, `pnpm lint` | Checks on the development side: the code components, ADRs and stories, types, and the language of the source |
| Story | ストーリー | `src/domain/stories.ts`, [stories.md](stories.md) | When a user looks at which levels and links to decide what. One deciding task is one story. Words come from the domain model (ADR-0033) |
| Transaction | トランザクション | `.chiken/history/`, `.chiken/lock` | The steps the CLI and edit mode follow to write a data folder: back up the files to `.chiken/history/`, write, check, and roll back if the write added an error. Never two at once (`.chiken/lock`) |
| Edit mode | 編集モード | `chiken serve` | Opens the screen locally (127.0.0.1) to add and remove links and change kinds on the screen |
| Detail panel | 詳細の欄 |  | The details of the selected item, on the right of the screen. Shown only when something is selected |
| Scene | 場面 |  | The top-level division of the screen, switched on the top bar: plan, now, map and library, and the home that sums them up (ADR-0031) |
| Plan | 計画 |  | The scene for setting the next states to aim for and deciding how to spend the quarter. The goal page (strategy, goals and problems in three columns) and the milestone page (capacity, budgets of goals and what is left, the actions and candidates of each goal). Shown even without milestones (ADR-0036) |
| Now | 着手 | `nowOf` in `src/domain/levels.ts` | The scene for what to do today: what can start now, what is in progress, and what is done but has no record |
| Map | 地図 |  | The scene for the shape of the whole knowledge base: the problem and action pages. Not the knowledge base itself, and not an export |
| View | 表示 |  | The ways to look at the problem and action pages of the map scene: a list and a diagram (lines that show the order) for both, and a board for actions |
