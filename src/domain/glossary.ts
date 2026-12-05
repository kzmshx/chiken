// The core terms of chiken and their Japanese words (ADR-0041). The one table that maps English to Japanese for the words of the domain.
// docs/glossary.md is written from here by pnpm diagram, and the catalogs take their nouns from here. Change a word here, not in the glossary.
// en is the word in code, docs and the English screen. ja is the word on the Japanese screen and in Japanese talk about chiken.
// code says where the term lives in the data folder and the code (Markdown). means is what it means.
// This file goes into the screen bundle, so it does not import zod

export interface Term {
  en: string;
  // The plural form on the English screen, when the screen counts or lists it
  plural?: string;
  ja: string;
  code?: string;
  means: string;
}

const things = {
  knowledgeBase: { en: 'Knowledge base', ja: 'ナレッジベース', code: '`KnowledgeBase`', means: 'Everything chiken works on: sources, insights, problems, goals, approaches and actions, and the links between them. Kept in a data folder, shown by the screen and by exports. Each user has their own' },
  dataFolder: { en: 'Data folder', ja: 'データフォルダ', code: '`--folder`, `CHIKEN_FOLDER`, `DataFolder`', means: 'The Markdown folder with a fixed structure where a knowledge base is kept (ADR-0002). It holds problems, actions, source notes and settings. chiken reads and writes it, and keeps no data of its own' },
  context: { en: 'Context', ja: 'コンテキスト', code: '`contexts`, `Context`', means: 'The organization or project a problem belongs to. One data folder can hold more than one. Shown in the home title ("Problems of <context>")' },
  area: { en: 'Area', ja: '領域', code: '`areas`, `Area`', means: 'A category of problems. Each area belongs to a context' },
  goal: { en: 'Goal', plural: 'Goals', ja: '目標', code: '`goals/`, `Goal`', means: 'The next state to aim for, bundling some problems when deciding what to start. Not the ultimate ideal. Either improve (`improve`) or keep (`keep`) (ADR-0029)' },
  problem: { en: 'Problem', plural: 'Problems', ja: '課題', code: '`problems/`, `Problem`', means: 'A problem as it is felt now, put into words as is' },
  approach: { en: 'Approach', plural: 'Approaches', ja: 'アプローチ', code: '`approaches/`, `Approach`', means: 'A way that should move a problem forward. Held as a hypothesis and tested by the results of the actions under it. Used when two or more actions share the same hypothesis. An action over 3 SP is raised with `action promote` and split' },
  action: { en: 'Action', plural: 'Actions', ja: 'アクション', code: '`actions/`, `Action`', means: 'A unit that can be started (a PBI). The next thing to do for a problem. One of study, try and change' },
  question: { en: 'Question', plural: 'Questions', ja: '論点', code: '`questions/`, `Question`', means: 'What has to be decided or found out to go on, under a goal, a problem or an approach: a choice (which way to take, with approaches and actions as its options) or a fact (what is true). Holds the criteria and the answer. Settled, it tells which options were chosen; the others are not chosen and add no SP (ADR-0053)' },
  step: { en: 'Step', plural: 'Steps', ja: '手順', code: 'The steps section of an action body (`sections.action.steps`)', means: 'A small task inside an action. Its progress is tracked in the tool that holds work tasks. An action under 1 SP is folded into steps with `action fold`' },
  milestone: { en: 'Milestone', plural: 'Milestones', ja: 'マイルストーン', code: '`milestones` in `chiken.yaml`, `milestone` of an action, `Milestone`', means: 'The period an action goes into, such as a quarter. Picked on the plan scene' },
  source: { en: 'Source', plural: 'Sources', ja: 'インプット', code: '`sources/`, `Source`', means: 'One thing insights were picked up from (a talk, an article, a note). One note is one source' },
  collection: { en: 'Collection', plural: 'Collections', ja: 'まとまり', code: '`_index.md`, `collection`, `--collection` of the CLI', means: 'A folder that groups sources. The core kinds are event, series and book, and `vocab` can add more' },
  session: { en: 'Session', plural: 'Sessions', ja: 'セッション', code: '`sessions`, `Session`', means: 'A source in an event collection whose `at` has a time (not a note). Its ID is the source ID. The day number is counted from `dates` of the collection and `at`' },
  note: { en: 'Note', ja: 'ノート', code: 'The body of a source note, `body` of `Source`', means: 'What is written about a source, shown on a tab of the source detail. For research it is the report itself, for a talk the flow and the numbers. The title line and a body of only a URL are left out (ADR-0021)' },
  insight: { en: 'Insight', plural: 'Insights', ja: '知見', code: '`insights` of a source note, `Insight`', means: 'Something picked up from a source. Either a fact (`fact`) or an impression (`impression`). Not a file of its own, pointed to as `<source ID>#<n>`' },
  export: { en: 'Export', plural: 'Exports', ja: 'エクスポート', code: '`exports` in `chiken.yaml`, `chiken build`', means: 'One HTML file that shows a knowledge base, narrowed to what the export shows. Its title is on the top bar. An export with `release` can also be a zip (`chiken release`)' },
  library: { en: 'Library', ja: 'ライブラリ', code: '`Front.library`', means: 'The scene for reading sources and insights. Its name in an export that does not narrow the range to one collection' },
} as const satisfies Record<string, Term>;

const links = {
  problemLink: { en: 'Earlier problem', ja: '前にある課題・後に続く課題', code: '`before` of the later problem. `up` (earlier) and `down` (later) of `ProblemLink`', means: 'Order between problems: a prerequisite (`pre`), makes it easier (`ease`) or similar structure (`same`)' },
  actionLink: { en: 'Needed first', ja: 'この前に要る・この後に続く', code: '`needs` of the later action, approach or question. `from` (earlier) and `to` (later) of `ActionLink`, `ApproachLink` and `QuestionLink`', means: 'The order of work: what has to be done first (`pre`). For a question, what has to be finished before it can be decided' },
  option: { en: 'Option', ja: '選択肢', code: '`option` of an approach or an action', means: 'Makes an approach or an action one of the ways a question chooses between. Written on the option, not on the question (ADR-0053)' },
  chosen: { en: 'Chosen', ja: '選んだ・選ばなかった', code: '`chosen` of a question', means: 'The options a settled question chose. The other options are not chosen: shown faded, not added to SP, not offered on the now scene. Their own status is not rewritten (ADR-0053)' },
  priority: { en: 'Priority inputs', ja: '優先を決める材料', code: '`weighProblems` and `ProblemWeight` in `src/domain/priority-inputs.ts`. `chiken problem ls`', means: 'What to look at side by side when ranking problems: the number of strategy insights, the later and earlier problems (followed through indirect ones, not through similar structure), and the SP and unestimated count of actions not done yet. Not stored, worked out from the links (ADR-0035). Shown as columns of the problem list and in the problem detail' },
  insightLink: { en: 'Insight link', ja: '目指す理由になる知見・手がかりになる知見・根拠の知見・結ぶ先', code: '`to` of an insight (an ID or `{id, reason}`). `insight`, `to`, `toEntity` (the model at the other end) and `reason` of `InsightLink`. `tag` and `untag` of the CLI', means: 'What an insight supports. The meaning depends on the model at the other end: a reason behind a goal, a help for a problem, a basis for an approach or an action. The reason is optional (ADR-0034)' },
  sourceLink: { en: 'Source link', ja: '参照しているインプット・参照されているインプット・同じ話題のインプット', code: '`refs` of the referring note. `from`, `to` and `kind` (`refer` / `same`) of `SourceLink`', means: 'A talk introduced an article, an article cites a paper, or two sources share a topic' },
  parent: { en: 'Main parent, also', ja: '主な課題・アプローチ・目標、あわせて進む課題', code: '`problem`, `approach`, `goal` and `also` of an action, `problem` and `also` of an approach, the first and later `goals` of a problem', means: 'The level above each level. There is one main parent, and following it gives a tree. SP and hours add up along this tree, and also does not add' },
  grounds: { en: 'Grounds', ja: '手がかり', code: '`InsightLink` with a reason. `reviewProblems` in `src/domain/review-inputs.ts`, `grounds` and `loose` of `ProblemReview`. `grounds` of `chiken problem ls`, `insight ls --unreasoned`', means: 'Insights linked with a written reason. Read as checked grounds, and insights without a reason as not checked yet. Reviewing a problem means picking grounds, writing reasons and removing loosely related insights (ADR-0038). Shown as a column of the problem list and in the review of the problem detail' },
  reasonBy: { en: 'Reason author', ja: 'AI の印', code: '`by: ai` in `to` of an insight. `InsightLink.by`. `tag … --reason … --by ai` of the CLI', means: 'The mark of a reason written by AI, next to the reason. It goes away when the user rewrites the reason (ADR-0038)' },
  goalLink: { en: 'Bundling goal', ja: '主な目標・あわせて束ねる目標', code: '`goals` of a problem (`id` and `reason`). `GoalLink`', means: 'Bundles a problem into a goal. The reason says why the problem stands in the way of the goal' },
  result: { en: 'Result', ja: '結果', code: '`action` of a record note (`type: record`)', means: 'What was learned by trying an action. Held as insights of the record note. Shown in the action detail' },
  found: { en: 'Found in', ja: '気づいたインプット', code: '`found` of a problem', means: 'The source where the problem was noticed. Shown as "A problem noticed in <source>"' },
} as const satisfies Record<string, Term>;

const values = {
  medium: { en: 'Medium', ja: '媒体', code: '`medium` of a source', means: 'The core values are talk, article, video, podcast, book, paper, doc, note, interview and meeting. `vocab` in `chiken.yaml` can add more' },
  goalProposal: { en: 'Goal proposal', ja: '目標の候補', code: 'A goal with `origin: ai`', means: 'A next state to aim for that AI proposed, shown with a dashed tag. The origin is not rewritten when the user takes it (ADR-0036)' },
  status: { en: 'Status', ja: '状態', code: '`status` of actions (`idea` / `doing` / `done` / `dropped`), `status` of goals (`done` / `dropped`; open when absent, ADR-0074), `status` of problems (`open` / `resolved` / `archived`), `status` of questions (`open` / `settled` / `dropped`)', means: 'Only what a person decides: whether an action has started or ended, whether a goal was reached or given up, whether a problem no longer feels like one (resolved) or is no longer followed (archived, ADR-0039). Without it, idea for actions and open for the rest. Approaches have none and take it from the actions under them' },
  estimate: { en: 'Estimate', ja: 'SP', code: '`sp` (1 / 2 / 3) of an action', means: 'The size of an action (about 4, 8 and 16 hours). Levels above add up along the tree of main parents. The hours spent are kept by the tracker, not by chiken (ADR-0074)' },
  color: { en: 'Color', ja: '色', code: '`color` of goals and problems (blue / orange / teal / amber / pink / green / violet / red / brown)', means: 'The color a goal or a problem takes on the screen (ADR-0055). Without it, a goal takes the color of its ID and a problem that of its area' },
  budget: { en: 'Budget', ja: '予算', code: '`budget` of a goal (milestone to SP)', means: 'The SP planned for a goal in each milestone. Taken from the capacity of the milestone. Not what reaching the goal needs. Without it, the goal counts only the SP of your actions (ADR-0073)' },
  capacity: { en: 'Capacity', ja: '上限', code: '`capacity` of a milestone', means: 'The SP that can be used in the period, such as personal points for a quarter. The check reports when the budgets of goals add up to more' },
  reserve: { en: 'Kept back', ja: '割り込みの取り置き', code: '`reserve` of a milestone', means: 'The SP of the capacity kept back for interrupts not known yet (ADR-0071). What remains is the capacity less this and the budgets. Interrupts already known are actions' },
  draft: { en: 'Draft', ja: '素案', code: '`draft: true` of a milestone', means: 'A milestone laid out but not taken yet (ADR-0071). Its actions are shown as a draft and not offered to start. Taking it is removing draft' },
  cost: { en: 'Hours lost a week', ja: '失っている時間/週', code: '`cost` of a problem (a number, or a range `[lower, upper]`)', means: 'The hours a week the team loses to a problem today (ADR-0071). The returns of a goal are the sum over its problems. Without it, not filled in (never read as 0)' },
  returns: { en: 'Returns', ja: '返る時間/週', code: '`returns` of a goal in a ledger (`milestone ls --json`, `dump --json`)', means: 'The hours a week a goal gives back when reached: the cost of its open problems added up (ADR-0071). Hours lost is the word on a problem, returns the word on a goal' },
  noCost: { en: 'Not filled in', ja: '未記入', code: '`noCost` of a goal in a ledger', means: 'The open problems of a goal without cost. Never read as 0 (ADR-0071, ADR-0074)' },
  teamCapacity: { en: 'Team room', ja: 'メンバーの上限', code: '`teamCapacity` of a milestone (a number, or a range `[lower, upper]`)', means: 'The SP the team can give to the work of the map in a milestone (ADR-0073). The team row of the ledger is compared with it. What members gave in past quarters is read from the tracker, not counted by chiken' },
  reserveNote: { en: 'Kept back for', ja: '取り置きの内訳', code: '`reserveNote` of a milestone', means: 'One line on what the reserve is kept for (ADR-0073)' },
  outsideCost: { en: 'Hours lost a week by others', ja: 'チームの外で失っている時間/週', code: '`outsideCost` of a problem (a number, or a range `[lower, upper]`)', means: 'The hours a week people outside the team lose to a problem (ADR-0073). Summed apart, never added to cost' },
  risk: { en: 'Risk', ja: '危険', code: '`risk` of a problem (`high` / `medium` / `low`)', means: 'How bad the incidents a problem lets happen are (ADR-0073). Its grounds go in the body. A goal shows the highest risk of its open problems beside its returns' },
  due: { en: 'Expected done', ja: '済む見込み', code: '`due` of an action (YYYY-MM-DD)', means: 'The day the user expects an action done (ADR-0073). Carry-over expected done before the next milestone starts is listed apart and does not count against what remains, until the day passes' },
  hand: { en: 'Hands', ja: '持ち手', code: '`hand` of an action (`self` / `team`)', means: 'Whether the user (self, the default) or team members (team) do an action (ADR-0071). Only self actions use the capacity and count against budgets' },
  carryOver: { en: 'Carry-over', ja: '持ち越しの見込み', code: 'Actions in earlier milestones, not done or dropped', means: 'Actions left in milestones that start before the one being planned, whether or not those have ended (ADR-0071). Shown in its ledger; moving them is up to the user' },
  taken: { en: 'Taken', ja: '受け取り方', code: '`taken` of a source', means: 'Heard live, watched a recording, read in full, or slides or summary only' },
  at: { en: 'Date and time', ja: '日付と時刻、何日目', code: '`at` of a source (ISO 8601, with an offset when it has a time)', means: 'The date and time of the source itself: the start of a talk, the publication of an article' },
  takenAt: { en: 'Taken at', ja: '受け取った日', code: '`takenAt` of a source', means: 'The day the user heard, watched or read it. Without it, the same as the date and time. Used to order recent sources' },
  firsthand: { en: 'Firsthand', ja: '聴いた・読んだ、資料だけ', code: '`firsthand` (in the export and of a session)', means: 'Taken as something other than slides or summary only (`skimmed`): heard live, watched a recording or read in full' },
  actionSections: { en: 'Verify, until, why', ja: '確かめること・終わりの条件・効きそうな理由', code: '`verify`, `until` and `why` of an action, the same names in `sections.action`', means: 'The three headings of an action body. Uses the same word as `verify` of an insight (what can be checked)' },
  vocab: { en: 'Value list', ja: '値の一覧', code: '`vocab` in `chiken.yaml` (`id`, `label`, `icon`, `base`), `Vocab`', means: 'The values of medium and collection kind, shown with an icon and a display name, or as other. Users can add values to the core ones. An added value inherits the behavior of the core value in `base`' },
  origin: { en: 'Origin', ja: '自分が感じている・AI の提案', code: '`origin` of goals, problems, approaches, actions and questions (`self` / `ai`)', means: 'Whether the user put it forward or AI proposed it' },
  author: { en: 'Author', ja: '書き手', code: '`author` of an insight (`self` / `external` / `ai`)', means: 'Who wrote the insight: the user, a talk, document or article, or AI' },
  role: { en: 'Role', ja: '戦略', code: '`role` of a source (`strategy`)', means: 'What a source is for. A strategy (`strategy`) source writes down the strategy above, such as the policy of the organization. Optional (ADR-0035)' },
  scope: { en: 'Scope, cite', ja: '前提・位置', code: '`scope` and `cite` of an insight', means: 'The scope is the situation the insight held in (scale, shape of the organization, what was used). The cite is where in the source it is (a slide number, a time in a video, a section of an article). Both optional' },
  groups: { en: 'Groups', ja: 'グループ', code: '`groups` (goals, problems, approaches, actions, questions, sources and insights), `include` and `exclude` of an export', means: 'Free names put on items, shown as badges on actions. Each export says which groups to include and exclude. The groups of a source also apply to its insights' },
  checks: { en: 'Checks', ja: '点検', code: '`checks` in `chiken.yaml`, `checks` of an export', means: 'A named set run on exports handed to others, the last stop against letting personal words out: replacements (`replace`), words that drop the sentence they are in (`drop`), and words that stop the export if they remain (`forbid`). Its name is also the name of whom the export is for: the texts kept for that name next to the usual ones (`sumFor` of an area, `for` in `priority.md`) are shown instead (ADR-0060). Not shown on the screen' },
  lang: { en: 'Language', ja: '言語', code: '`lang` in `chiken.yaml`, `lang` of an export, `lang` of `Payload` (`ja` / `en`)', means: 'The language of the screen and the report. The `lang` of the data folder is the default for every export and for edit mode, and the `lang` of an export changes only that export. Without either, it follows the written-in language (ADR-0028, ADR-0056). What users write (titles, names, areas, checks, display names in `vocab`) is not translated' },
  writtenIn: { en: 'Written-in language', ja: '記述の言語', code: '`writtenIn` in `chiken.yaml`, `chiken init --written-in` (`ja` / `en`)', means: 'The language the data folder is written in. It sets the default section headings of the body and the language of the text chiken writes into notes. Japanese without it. It does not change the screen once `lang` is set (ADR-0056)' },
} as const satisfies Record<string, Term>;

const tools = {
  check: { en: 'Check', ja: '点検', code: '`chiken check`', means: 'Checks IDs, references, values and cycles in a data folder. After a write command, an error rolls back the write and a warning is only reported' },
  lint: { en: 'Lint', ja: '検査', code: '`pnpm arch`, `pnpm lint`', means: 'Checks on the development side: the code components, ADRs and stories, types, and the language of the source' },
  story: { en: 'Story', ja: 'ストーリー', code: '`src/domain/stories.ts`, [stories.md](stories.md)', means: 'When a user looks at which levels and links to decide what. One deciding task is one story. Words come from the domain model (ADR-0033)' },
  transaction: { en: 'Transaction', ja: 'トランザクション', code: '`.chiken/history/`, `.chiken/lock`', means: 'The steps the CLI and edit mode follow to write a data folder: back up the files to `.chiken/history/`, write, check, and roll back if the write added an error. Never two at once (`.chiken/lock`)' },
  editMode: { en: 'Edit mode', ja: '編集モード', code: '`chiken serve`', means: 'Opens the screen locally (127.0.0.1) to add and remove links and change kinds on the screen' },
  panel: { en: 'Detail panel', ja: '詳細の欄', means: 'The details of the selected item, on the right of the screen. Shown only when something is selected' },
  scene: { en: 'Scene', ja: '場面', means: 'The top-level division of the screen, switched on the top bar: plan, now, map and library, and the home that sums them up (ADR-0031)' },
  plan: { en: 'Plan', ja: '計画', means: 'The scene for setting the next states to aim for and deciding how to spend the quarter. The goal page (strategy, goals and problems in three columns) and the milestone page (capacity, budgets of goals and what is left, the actions and candidates of each goal). Shown even without milestones (ADR-0036)' },
  now: { en: 'Now', ja: '着手', code: '`nowOf` in `src/domain/levels.ts`', means: 'The scene for what to do today: what can start now, what is in progress, and what is done but has no record' },
  map: { en: 'Map', ja: '地図', means: 'The scene for the shape of the whole knowledge base: the problem and action pages. Not the knowledge base itself, and not an export' },
  view: { en: 'View', ja: '表示', means: 'The three ways to look at the problem and action pages of the map scene: list, board and diagram (lines that show the order)' },
} as const satisfies Record<string, Term>;

export const TERMS = { things, links, values, tools } as const;

// The headings of the glossary, in this order
export const TERM_GROUPS = { things: 'Things', links: 'Links', values: 'Values', tools: 'Tools' } as const satisfies Record<keyof typeof TERMS, string>;

type Nouns = 'goals' | 'problems' | 'approaches' | 'actions' | 'questions' | 'insights' | 'sources' | 'sessions';
const NOUNS = { goals: things.goal, problems: things.problem, approaches: things.approach, actions: things.action, questions: things.question, insights: things.insight, sources: things.source, sessions: things.session } as const;
// The nouns of the screen in a language (noun of the catalogs). English takes the plural form
export const nouns = (lang: 'en' | 'ja'): Record<Nouns, string> =>
  Object.fromEntries(Object.entries(NOUNS).map(([k, t]) => [k, lang === 'en' ? t.plural : t.ja])) as Record<Nouns, string>;
