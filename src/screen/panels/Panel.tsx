// The frame of the detail panel. Shows the details of the selection (goal, problem, approach, question, source-problem pair, action, session, source); dragging the left edge resizes it.
// The detail panel shows only when something is selected (App.tsx)

import { useEffect, useRef, useState } from 'react';
import type React from 'react';
import { PanelRightClose, X } from 'lucide-react';
import { useStore, type Sel } from '../state/state';
import { ICON, IconButton } from '../parts/ui';
import { Tip } from '../controls/controls';
import { L } from '../data/i18n';
import { ActionPanel } from './ActionPanel';
import { ProblemPanel } from './ProblemPanel';
import { ApproachPanel, GoalPanel } from './LevelPanels';
import { CellPanel, InputPanel } from './SourcePanels';
import { QuestionPanel } from './QuestionPanel';
import { PanelActionsSlot } from './parts';

const SNAP = 16;
const snap = (w: number, screen: number) => [1 / 3, 1 / 2, 2 / 3].map((f) => Math.round(screen * f)).find((t) => Math.abs(w - t) <= SNAP) ?? w;

export function Panel() {
  const { sel, setPanel, select, setPanelWidth } = useStore();
  const ref = useRef<HTMLElement>(null);
  const [slot, setSlot] = useState<HTMLElement | null>(null);
  // When the selection changes, scroll the panel back to the top. When opened pointing at an insight, scroll to that insight
  useEffect(() => {
    const focus = (sel.k === 'problem' || sel.k === 'action') && sel.insight;
    if (focus) {
      const el = document.getElementById(`in-${focus}`);
      if (el) { el.scrollIntoView({ block: 'center' }); return; }
    }
    ref.current?.scrollTo({ top: 0 });
  }, [sel]);
  // Dragging the left edge changes the width. The browser remembers the width per page; double-click restores the default.
  // Near a third, a half and two thirds of the screen (within SNAP px) the width stops there; dragging on past it lets go
  const startResize = (e: React.PointerEvent) => {
    e.preventDefault();
    const move = (ev: PointerEvent) => setPanelWidth(snap(window.innerWidth - ev.clientX, window.innerWidth));
    const up = () => { window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); document.body.style.cursor = ''; };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    document.body.style.cursor = 'col-resize';
  };
  return (
    <div className="relative min-h-0 border-l border-hair">
      <Tip text={L.panel.resizeTitle}>
        <div
          role="separator"
          aria-orientation="vertical"
          aria-label={L.panel.resize}
          onPointerDown={startResize}
          onDoubleClick={() => setPanelWidth(0)}
          className="absolute inset-y-0 -left-1 z-20 w-2 cursor-col-resize hover:bg-axis/40"
        />
      </Tip>
      <aside ref={ref} className="h-full min-h-0 overflow-y-auto bg-surface px-7 pb-10 text-[14px] leading-[1.85]">
        {/* The actions on the item (PanelHead puts them here), then close and collapse */}
        <div className="sticky top-0 z-10 -mx-7 flex items-center justify-end gap-1 bg-surface/70 px-4 pb-4 pt-3 backdrop-blur-md [mask-image:linear-gradient(to_bottom,black_75%,transparent)]">
          <div ref={setSlot} className="mr-2 flex min-w-0 flex-wrap items-center justify-end gap-1 empty:mr-0" />
          <IconButton label={L.panel.close} onClick={() => select({ k: 'root' })}><X {...ICON} /></IconButton>
          <IconButton label={L.panel.collapse} onClick={() => setPanel(false)}><PanelRightClose {...ICON} /></IconButton>
        </div>
        <PanelActionsSlot.Provider value={slot}><Body sel={sel} /></PanelActionsSlot.Provider>
      </aside>
    </div>
  );
}

function Body({ sel }: { sel: Sel }) {
  const { m } = useStore();
  if (sel.k === 'goal' && m.goalById.has(sel.id)) return <GoalPanel key={sel.id} g={m.goalById.get(sel.id)!} />;
  if (sel.k === 'approach' && m.approachById.has(sel.id)) return <ApproachPanel key={sel.id} x={m.approachById.get(sel.id)!} />;
  if (sel.k === 'question' && m.questionById.has(sel.id)) return <QuestionPanel key={sel.id} q={m.questionById.get(sel.id)!} />;
  if (sel.k === 'problem' && m.problems.has(sel.id)) return <ProblemPanel r={m.problems.get(sel.id)!} focus={sel.insight} />;
  if (sel.k === 'cell' && m.problems.has(sel.p)) return <CellPanel src={sel.src} pid={sel.p} />;
  if (sel.k === 'action' && m.actionById.has(sel.id)) {
    const a = m.actionById.get(sel.id)!;
    return <ActionPanel key={a.id} a={a} />;
  }
  if (sel.k === 'session' && m.sourceOfSession(sel.id)) return <InputPanel key={sel.id} id={m.sourceOfSession(sel.id)!.id} />;
  if (sel.k === 'source' && m.sourceById.has(sel.id)) return <InputPanel key={sel.id} id={sel.id} />;
  // When the selection is gone from the data folder (just after deleting it in edit mode, etc.)
  return <p className="pt-2 text-[14px] text-ink2">{L.panel.missing}</p>;
}

