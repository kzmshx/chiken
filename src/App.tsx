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
import { Locale, Tip } from './components/controls';

export function App({ p }: { p: Payload }) {
  // Set the screen words before drawing. When edit mode reloads the data and the words change, they are swapped here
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
  // The home takes the full width, without the detail panel
  if (mode === 'home') {
    return (
      <div className="relative min-h-0">
        <HomeView />
      </div>
    );
  }
  // The detail panel shows only when something is selected. Otherwise its width goes back to the left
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
          {mode === 'pdiagram' && <ProblemMapView />}
          {mode === 'alist' && <ActionListView />}
          {mode === 'aboard' && <ActionBoardView />}
          {mode === 'adiagram' && <ActionMapView />}
          {mode === 'sources' && <SourcesView />}
          {mode === 'insights' && <InsightsView />}
        </div>
      </div>
      {!open ? null : !panel ? (
        <div className="border-l border-hair bg-surface pt-3">
          <Tip text={L.panel.open}><button type="button" onClick={() => setPanel(true)} aria-label={L.panel.open} className="mx-auto grid size-7 place-items-center rounded-lg border border-hair text-ink2 hover:border-axis hover:text-ink">
            <PanelRightOpen {...ICON} />
          </button></Tip>
        </div>
      ) : (
        <Panel />
      )}
    </main>
  );
}
