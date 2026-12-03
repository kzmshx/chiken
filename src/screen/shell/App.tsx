import { PanelRightOpen } from 'lucide-react';
import { StoreProvider, useStore } from '../state/state';
import { ProblemToolbar, TopBar } from './TopBar';
import { Panel } from '../panels/Panel';
import { ICON } from '../parts/ui';
import { ProblemBoardView } from '../map/ProblemBoardView';
import { ProblemDiagramView } from '../map/ProblemDiagramView';
import { ActionBoardView, ActionListView } from '../map/ActionsView';
import { GoalListView } from '../plan/GoalListView';
import { ProblemListView } from '../map/ProblemListView';
import { ActionDiagramView } from '../map/ActionDiagramView';
import { SourcesView } from '../library/SourcesView';
import { HomeView } from '../home/HomeView';
import { InsightsView } from '../library/InsightsView';
import { PlanView } from '../plan/PlanView';
import { NowView } from '../now/NowView';
import { EditToast } from '../edit/EditControls';
import type { Payload } from '../payload';
import { L, setLang } from '../data/i18n';
import { Locale, Tip } from '../controls/controls';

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
          {mode === 'pdiagram' && <ProblemDiagramView />}
          {mode === 'alist' && <ActionListView />}
          {mode === 'aboard' && <ActionBoardView />}
          {mode === 'adiagram' && <ActionDiagramView />}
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
