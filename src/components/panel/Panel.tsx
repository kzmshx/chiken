// 詳細の欄の枠。選んだもの（Goal・課題・アプローチ・インプットと課題の組・アクション・セッション・インプット）の詳細を出し、左の縁を引いて幅を変えられる。
// 詳細の欄は何かを選んだときだけ出る（App.tsx）

import { useEffect, useRef } from 'react';
import type React from 'react';
import { PanelRightClose, X } from 'lucide-react';
import { useStore, type Sel } from '../../state';
import { ICON, IconButton } from '../ui';
import { L } from '../../model/i18n';
import { ActionPanel } from './ActionPanel';
import { ProblemPanel } from './ProblemPanel';
import { ApproachPanel, GoalPanel } from './LevelPanels';
import { CellPanel, InputPanel } from './SourcePanels';

export function Panel() {
  const { sel, setPanel, select, setPanelWidth } = useStore();
  const ref = useRef<HTMLElement>(null);
  // 選んだものが変わったら、欄を先頭まで戻す。知見を指して開いたときは、その知見まで寄せる
  useEffect(() => {
    const focus = (sel.k === 'problem' || sel.k === 'action') && sel.insight;
    if (focus) {
      const el = document.getElementById(`in-${focus}`);
      if (el) { el.scrollIntoView({ block: 'center' }); return; }
    }
    ref.current?.scrollTo({ top: 0 });
  }, [sel]);
  // 左の縁を引くと幅が変わる。幅はページごとにブラウザに覚えさせ、ダブルクリックで既定に戻す
  const startResize = (e: React.PointerEvent) => {
    e.preventDefault();
    const move = (ev: PointerEvent) => setPanelWidth(window.innerWidth - ev.clientX);
    const up = () => { window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); document.body.style.cursor = ''; };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    document.body.style.cursor = 'col-resize';
  };
  return (
    <div className="relative min-h-0 border-l border-hair">
      <div
        role="separator"
        aria-orientation="vertical"
        aria-label={L.panel.resize}
        title={L.panel.resizeTitle}
        onPointerDown={startResize}
        onDoubleClick={() => setPanelWidth(0)}
        className="absolute inset-y-0 -left-1 z-20 w-2 cursor-col-resize hover:bg-axis/40"
      />
      <aside ref={ref} className="h-full min-h-0 overflow-y-auto bg-surface px-7 pb-10 text-[14px] leading-[1.85]">
        <div className="sticky top-0 z-10 -mx-7 flex justify-end gap-1 bg-surface/70 px-4 pb-4 pt-3 backdrop-blur-md [mask-image:linear-gradient(to_bottom,black_75%,transparent)]">
          <IconButton label={L.panel.close} onClick={() => select({ k: 'root' })}><X {...ICON} /></IconButton>
          <IconButton label={L.panel.collapse} onClick={() => setPanel(false)}><PanelRightClose {...ICON} /></IconButton>
        </div>
        <Body sel={sel} />
      </aside>
    </div>
  );
}

function Body({ sel }: { sel: Sel }) {
  const { m } = useStore();
  if (sel.k === 'goal' && m.goalById.has(sel.id)) return <GoalPanel key={sel.id} g={m.goalById.get(sel.id)!} />;
  if (sel.k === 'approach' && m.approachById.has(sel.id)) return <ApproachPanel key={sel.id} x={m.approachById.get(sel.id)!} />;
  if (sel.k === 'problem' && m.problems.has(sel.id)) return <ProblemPanel r={m.problems.get(sel.id)!} focus={sel.insight} />;
  if (sel.k === 'cell' && m.problems.has(sel.p)) return <CellPanel src={sel.src} pid={sel.p} />;
  if (sel.k === 'action' && m.actionById.has(sel.id)) {
    const a = m.actionById.get(sel.id)!;
    return <ActionPanel key={a.id} a={a} />;
  }
  if (sel.k === 'session' && m.sourceOfSession(sel.id)) return <InputPanel key={sel.id} id={m.sourceOfSession(sel.id)!.id} />;
  if (sel.k === 'source' && m.sourceById.has(sel.id)) return <InputPanel key={sel.id} id={sel.id} />;
  // 選んだものがデータフォルダから消えたとき（編集モードで消した直後など）
  return <p className="pt-2 text-[14px] text-ink2">{L.panel.missing}</p>;
}

