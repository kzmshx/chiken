import { PanelRightOpen } from 'lucide-react';
import { StoreProvider, useStore } from './state';
import { ProblemToolbar, TopBar } from './components/TopBar';
import { Panel } from './components/panel/Panel';
import { ICON } from './components/ui';
import { ProblemBoardView } from './views/ProblemBoardView';
import { ProblemMapView } from './views/ProblemMapView';
import { ActionBoardView, ActionListView } from './views/ActionsView';
import { GoalListView } from './views/GoalListView';
import { ProblemListView } from './views/ProblemListView';
import { ActionMapView } from './views/ActionMapView';
import { SourcesView } from './views/SourcesView';
import { HomeView } from './views/HomeView';
import { InsightsView } from './views/InsightsView';
import { PlanView } from './views/PlanView';
import { NowView } from './views/NowView';
import { EditToast } from './components/EditControls';
import type { Payload } from '../schema/types';
import { L, setLang } from './model/i18n';
import { Locale } from './components/controls';

export function App({ p }: { p: Payload }) {
  // 描く前に画面の言葉を決める。編集モードでデータを読み直して言葉が変わっても、ここで差し替わる
  setLang(p.lang);
  return (
    <Locale>
      <StoreProvider p={p}>
        <Shell />
      </StoreProvider>
    </Locale>
  );
}

function Shell() {
  return (
    <div className="grid h-full grid-rows-[auto_1fr]">
      <TopBar />
      <Main />
      {__EDIT__ && <EditToast />}
    </div>
  );
}

function Main() {
  const { mode, sel, panel, setPanel, panelWidth, scene } = useStore();
  // ホームは、詳細の欄を出さずに幅いっぱいに使う
  if (mode === 'home') {
    return (
      <div className="relative min-h-0">
        <HomeView />
      </div>
    );
  }
  // 詳細の欄は、何かを選んだときだけ出す。選んでいなければ幅を左に返す
  const open = sel.k !== 'root';
  const cols = !open ? '1fr' : panel ? `1fr ${panelWidth}px` : '1fr 44px';
  return (
    <main className="relative grid min-h-0" style={{ gridTemplateColumns: cols }}>
      <div className="grid min-h-0 grid-rows-[auto_1fr]">
        {scene === 'map' ? <ProblemToolbar /> : <div />}
        <div className="relative min-h-0">
          {mode === 'plan' && <PlanView />}
          {mode === 'now' && <NowView />}
          {mode === 'goals' && <GoalListView />}
          {mode === 'plist' && <ProblemListView />}
          {mode === 'pboard' && <ProblemBoardView />}
          {mode === 'pmap' && <ProblemMapView />}
          {mode === 'alist' && <ActionListView />}
          {mode === 'aboard' && <ActionBoardView />}
          {mode === 'amap' && <ActionMapView />}
          {mode === 'sources' && <SourcesView />}
          {mode === 'insights' && <InsightsView />}
        </div>
      </div>
      {!open ? null : !panel ? (
        <div className="border-l border-hair bg-surface pt-3">
          <button type="button" onClick={() => setPanel(true)} title={L.panel.open} aria-label={L.panel.open} className="mx-auto grid size-7 place-items-center rounded-lg border border-hair text-ink2 hover:border-axis hover:text-ink">
            <PanelRightOpen {...ICON} />
          </button>
        </div>
      ) : (
        <Panel />
      )}
    </main>
  );
}
