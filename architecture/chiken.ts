// chiken の構成要素と外部。型は architecture/model.ts。ID を合併の型にしてあるので、親・依存先・やりとりの相手の綴り違いは型の誤りになる

import type { Component, External } from './model';

export type ExternalId = 'root' | 'map-html' | 'zip' | 'reader';
export type ComponentId = 'chiken' | 'lib' | 'data' | 'build' | 'server' | 'cli' | 'schema' | 'devtools' | 'app' | 'shell' | 'state' | 'model' | 'problems' | 'sources' | 'scenes' | 'panel' | 'blocks' | 'edit' | 'parts' | 'controls';

export const externals: External<ExternalId>[] = [
  { id: 'root', name: 'データフォルダ', sum: 'chiken.yaml・コンテキストと領域・どこから手を付けるか（priority.md）・課題・アクション・インプットのノート（知見を含む）・会場の写真。Markdown のフォルダ' },
  { id: 'map-html', name: '地図', sum: '1 枚の HTML。データフォルダの exports/ に書き出し、開く' },
  { id: 'zip', name: '配る zip', sum: 'release を持つエクスポートの地図（index.html）と、AI に読ませる Markdown のレポート', links: [{ to: 'reader', label: '開く・AI に読ませる' }] },
  { id: 'reader', name: '読む人と AI', sum: 'チームの人がブラウザで地図を開き、各自の AI にレポートを読ませる' },
];

export const components: Component<ComponentId, ExternalId>[] = [
  { id: 'chiken', kind: 'system', name: 'chiken', sum: 'データフォルダを読み書きし、地図とレポートを書き出す道具', paths: [], dependsOn: [] },

  // ---- Node の側（node/） ----
  { id: 'lib', kind: 'container', parent: 'chiken', name: '共通', sum: 'chiken のパッケージの位置と作業用の置き場（画面の雛形）', paths: ['node/lib/*.ts'], dependsOn: [] },
  { id: 'data', kind: 'container', parent: 'chiken', name: 'データフォルダの読み書き', sum: 'データフォルダを読んで地図（MapData）を組み立て、書き換えをトランザクションにまとめ、点検し、エラーなら戻す', paths: ['node/root/*.ts'], dependsOn: ['lib', 'schema'], flows: [{ to: 'root', label: '読む・frontmatter を書き換える', dir: 'out' }] },
  { id: 'build', kind: 'container', parent: 'chiken', name: 'エクスポート', sum: 'エクスポートの範囲とグループで絞り、規則で書き換え、写真を割り当て、図の座標を ELK で決め、画面を 1 枚の HTML にし、レポートと zip を作る', paths: ['node/export/*.ts'], dependsOn: ['lib', 'data', 'schema'], flows: [{ to: 'map-html', label: '書き出す', dir: 'out' }, { to: 'zip', label: 'release を持つものを zip にまとめる', dir: 'out' }] },
  { id: 'server', kind: 'container', parent: 'chiken', name: '編集モードのサーバー', sum: '画面を手元（127.0.0.1）で開き、データを渡し、画面から頼まれた書き換えを CLI と同じトランザクションでデータフォルダに書き戻す', paths: ['node/serve.ts'], dependsOn: ['build', 'data', 'lib', 'schema'] },
  { id: 'cli', kind: 'container', parent: 'chiken', name: 'CLI', sum: 'データフォルダの一覧・検索・追加・つながり・名前・削除・点検と、エクスポート・配布・編集モードの入口。AI はここからデータフォルダを扱う', paths: ['node/cli.ts', 'node/cli/*.ts', 'node/cli/commands/*.ts', 'node/agents.ts'], dependsOn: ['build', 'server', 'data', 'lib', 'schema'] },
  { id: 'schema', kind: 'container', parent: 'chiken', name: 'データの定義', sum: 'データフォルダの各ファイルと、組み立てた地図の形（zod）、地図と画面に渡すデータの型、決まった値、言葉ごとの表示名と決まった言葉のカタログ、マップの図の座標の形。CLI・書き出し・画面が同じものを使う。検査・JSON Schema・図もここから作る', paths: ['schema/*.ts', 'schema/i18n/*.ts'], dependsOn: [] },
  { id: 'devtools', kind: 'container', parent: 'chiken', name: '開発の道具と検査', sum: 'ドメインモデルの図、構造のモデルの検査と図、ADR の索引、ロゴ、テスト、npm に出す前の組み立て', paths: ['tools/*.ts', 'tools/*.mjs', 'architecture/*.ts', 'test/*.ts'], dependsOn: ['build', 'cli', 'data', 'lib', 'schema'] },

  // ---- 画面 ----
  { id: 'app', kind: 'container', parent: 'chiken', name: '画面', sum: '1 枚の HTML の中で動く React の画面', paths: [], dependsOn: [] },
  { id: 'shell', kind: 'component', parent: 'app', name: '骨組み', sum: '入口、上部のバー、ホーム、色の切り替え、全体のスタイル', paths: ['src/main.tsx', 'src/App.tsx', 'src/views/HomeView.tsx', 'src/components/TopBar.tsx', 'src/components/ThemeSwitch.tsx', 'src/index.css', 'src/virtual.d.ts'], dependsOn: ['state', 'model', 'panel', 'parts', 'blocks', 'problems', 'sources', 'scenes', 'edit', 'schema', 'controls'] },
  { id: 'state', kind: 'component', parent: 'app', name: '画面の状態', sum: '表示・選択・絞り込み・開閉・履歴を 1 か所で持つ', paths: ['src/state.tsx'], dependsOn: ['model', 'schema'] },
  { id: 'model', kind: 'component', parent: 'app', name: 'データの読み方', sum: '画面が引きやすい形への組み直しと、媒体の絞り込み・数え方。型と決まった値は schema から読む。マップの図の座標はビルドのときに決まっている', paths: ['src/model/*.ts'], dependsOn: ['schema'] },
  { id: 'problems', kind: 'component', parent: 'app', name: '地図の場面', sum: '地図の場面の、課題とアクションのリスト・ボード・マップ', paths: ['src/views/ProblemListView.tsx', 'src/views/ProblemBoardView.tsx', 'src/views/ProblemMapView.tsx', 'src/views/ActionsView.tsx', 'src/views/ActionMapView.tsx', 'src/components/ProblemCard.tsx', 'src/components/ViewBar.tsx', 'src/components/graph/*.ts', 'src/components/graph/*.tsx'], dependsOn: ['blocks', 'state', 'model', 'parts', 'schema'] },
  { id: 'sources', kind: 'component', parent: 'app', name: 'ライブラリの場面', sum: 'ライブラリの場面。まとまりの表紙、インプットの一覧（時の順）、知見の一覧', paths: ['src/views/SourceHomeView.tsx', 'src/views/SourcesView.tsx', 'src/views/InsightsView.tsx'], dependsOn: ['blocks', 'state', 'model', 'parts', 'schema'] },
  { id: 'scenes', kind: 'component', parent: 'app', name: '計画と着手の場面とホームの要約', sum: '計画（Goal を立てる 構想 → Goal → 課題 の 3 列と、マイルストーンの帳簿と Goal ごとの列）、着手（今始められるもの・進行中・記録のない済み）、ホームの 4 つの場面の要約（ADR-0031）', paths: ['src/views/GoalListView.tsx', 'src/views/PlanView.tsx', 'src/views/NowView.tsx', 'src/views/SummaryView.tsx'], dependsOn: ['blocks', 'state', 'model', 'parts', 'edit', 'schema', 'controls'] },
  { id: 'panel', kind: 'component', parent: 'app', name: '詳細の欄', sum: 'Goal・課題・アプローチ・インプット・アクション・セッションの詳細。アクションの詳細は Markdown と構成図を描く', paths: ['src/components/panel/*.tsx', 'src/components/Markdown.tsx'], dependsOn: ['blocks', 'state', 'model', 'parts', 'edit', 'schema'] },
  { id: 'blocks', kind: 'component', parent: 'app', name: '共通の表示', sum: '詳細の欄・アクションの詳細・セッションの一覧で共通に使う、知見の一覧・課題へのリンク・アクションの行・写真の拡大・媒体のアイコン', paths: ['src/components/blocks.tsx', 'src/components/ActionRow.tsx', 'src/components/Lightbox.tsx', 'src/components/VocabIcon.tsx'], dependsOn: ['state', 'model', 'parts', 'edit', 'schema', 'controls'] },
  { id: 'edit', kind: 'component', parent: 'app', name: '編集の部品', sum: '編集モードでデータをサーバーから読み、詳細の欄の表示の上で名前・種類・状態を直し、つながりを付け外しし、知見のつながりに理由を書く。Goal のページでは線を伸ばして Goal を立て、課題を束ねる。書き出した HTML では使わない', paths: ['src/edit.tsx', 'src/components/EditControls.tsx', 'src/components/GoalEdit.tsx'], dependsOn: ['state', 'model', 'parts', 'schema', 'controls'] },
  { id: 'parts', kind: 'component', parent: 'app', name: '部品', sum: 'ボタン、バッジ、チップなどの共通の部品と、表示の色の読み書き。画面の状態を持たない', paths: ['src/components/ui.tsx', 'src/components/theme.ts', 'src/components/Logo.tsx'], dependsOn: ['model', 'controls'] },
  { id: 'controls', kind: 'component', parent: 'app', name: '操作の部品の土台', sum: '値を選ぶ・探して選ぶ・ポップオーバー・窓の包みと、画面の言語の受け渡し。React Aria Components を読むのはここだけ', paths: ['src/components/controls.tsx'], dependsOn: ['model'], packages: ['react-aria-components'] },
];
