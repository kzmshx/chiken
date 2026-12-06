// The goal page (story S01, ADR-0036). A page of the plan scene: strategy -> goal -> problem in 3 full-width columns, with lines for the links.
// - Strategy: insights of strategy sources (role: strategy). Press to show the full text
// - Goal: in status order (open -> achieved -> dropped). Press for the detail panel
// - Problem: problems bundled into goals (goal order) -> problems linked only to a strategy -> other problems (folded). Problems bundled into no goal get a mark
// Lines for strategy -> goal (insight links) and goal -> problem (goal links) are always drawn. Links from a strategy directly to a problem are drawn dashed only when the strategy card is hovered or opened.
// Only what links to the hovered card is darkened. Columns are never narrower than 240px; if short, scroll sideways. Line coordinates come from the drawn card positions (column heights depend on content, so not decided at build time)
// In edit mode, drag a line from the handle of a strategy or goal card to link (ADR-0037, src/screen/edit/GoalEdit.tsx)

import { useCallback, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { ArrowRight, ArrowRightFromLine, ChevronDown, ChevronRight, Compass, Info } from 'lucide-react';
import { useStore } from '../state/state';
import { strategyAims } from '../../domain/goal-inputs';
import { GOAL_STATUS } from '../../domain/fixed-values';
import { L } from '../data/i18n';
import { AiMark, Badge, CodePill, cx, PageToolbar, StatusBadge } from '../parts/ui';
import { GoalPill, PageSwitch } from '../blocks/blocks';
import { useEdit } from '../edit/edit';
import { dropProps, GoalDraft, Handle, isNew, NEW_GOAL, NEW_PROBLEM, NewDrop, ProblemDraft, ReasonForm, useReach } from '../edit/GoalEdit';
import { PopoverButton, Tip } from '../controls/controls';

type Edge = { from: string; to: string; direct?: boolean; pending?: boolean };
type Line = Edge & { d: string };
type Box = { left: number; top: number; width: number };

// A line bulging sideways from the right edge of one card to the left edge of another
const curve = (x1: number, y1: number, x2: number, y2: number) => {
  const dx = Math.max((x2 - x1) / 2, 24);
  return `M${x1},${y1} C${x1 + dx},${y1} ${x2 - dx},${y2} ${x2},${y2}`;
};
// A link from a strategy straight to a problem skips the goal column. It runs across at the strategy's height, turns down in the gap
// in front of the problem column (closer to the problems than the turns of the goal -> problem lines) and enters the problem from the left.
// Its vertical run stays out of the goal column, and where it crosses that column it passes behind a goal card
const lane = (x1: number, y1: number, x2: number, y2: number) => {
  const x = x2 - 16;
  const dy = y2 - y1;
  if (Math.abs(dy) < 1) return `M${x1},${y1} L${x2},${y2}`;
  const r = Math.min(12, Math.abs(dy) / 2);
  const s = Math.sign(dy);
  return `M${x1},${y1} L${x - r},${y1} Q${x},${y1} ${x},${y1 + s * r} L${x},${y2 - s * r} Q${x},${y2} ${x + r},${y2} L${x2},${y2}`;
};
const anchorY = (r: DOMRect) => r.top + Math.min(r.height / 2, 28);

export function GoalListView() {
  const { m, sel, select, setMode } = useStore();
  const aims = useMemo(() => strategyAims(m.d), [m]);
  const [open, setOpen] = useState<Set<string>>(() => new Set());
  const [hover, setHover] = useState<string | null>(null);
  const [rest, setRest] = useState(false);
  const edit = useEdit();
  const { reaching, picked, start, startByKey, close } = useReach();
  const draft = picked?.to === NEW_GOAL ? picked.from : null;
  const pdraft = picked?.to === NEW_PROBLEM ? picked.from : null;

  // Goals in status order, and within the same status, by the topmost linked strategy (so lines cross less)
  const aimIx = new Map(aims.map((a, i) => [a.insight, i]));
  const firstAim = (gid: string) => Math.min(...m.d.insightLinks.filter((l) => l.to === gid && aimIx.has(l.insight)).map((l) => aimIx.get(l.insight)!), Infinity);
  const goals = [...m.d.goals].sort((a, b) => GOAL_STATUS.indexOf(a.status) - GOAL_STATUS.indexOf(b.status) || firstAim(a.id) - firstAim(b.id) || a.id.localeCompare(b.id));
  // The new goal drop and draft card go where the goal will land (among open goals, at the position of that strategy's order. Its ID is the largest, so after goals of the same strategy)
  const newFrom = draft ?? (reaching?.kind === 'aim' ? reaching.from : null);
  const slot = newFrom === null ? -1 : (() => {
    const k = aimIx.get(newFrom) ?? Infinity;
    const i = goals.findIndex((g) => g.status !== 'open' || firstAim(g.id) > k);
    return i < 0 ? goals.length : i;
  })();
  // Problems: bundled into goals (goal order) -> linked only to a strategy (strategy order) -> others
  const open_ = m.order.filter((r) => r.p.status === 'open').map((r) => r.p.id);
  const seen = new Set<string>();
  const bound: string[] = [];
  const endOf = new Map<string, number>(); // Per goal, the end of its bundled problems (where a new problem goes)
  for (const g of goals) {
    for (const l of m.goalLinksTo(g.id)) if (!seen.has(l.problem) && m.problems.has(l.problem)) { seen.add(l.problem); bound.push(l.problem); }
    endOf.set(g.id, bound.length);
  }
  const aimed: string[] = [];
  for (const a of aims) for (const p of a.unbound) if (!seen.has(p)) { seen.add(p); aimed.push(p); }
  const others = open_.filter((p) => !seen.has(p));
  const unbound = new Set([...aimed, ...others]);

  const edges: Edge[] = [
    // A strategy insight linked to the goal and to one of its end conditions draws one line (ADR-0093)
    ...m.d.insightLinks.filter((l, i, all) => l.toEntity === 'Goal' && aimIx.has(l.insight) && all.findIndex((x) => x.insight === l.insight && x.to === l.to) === i).map((l) => ({ from: l.insight, to: l.to })),
    ...m.d.goalLinks.filter((l) => m.problems.has(l.problem)).map((l) => ({ from: l.goal, to: l.problem })),
  ];
  const focusAim = hover && aimIx.has(hover) ? hover : null;
  const direct: Edge[] = [...new Set([...open, ...(focusAim ? [focusAim] : [])])].filter((x) => aimIx.has(x))
    .flatMap((x) => aims[aimIx.get(x)!].problems.map((l) => ({ from: x, to: l.to, direct: true })));
  // While dragging from a goal (and writing the reason), other problems are also unfolded
  const showRest = rest || reaching?.kind === 'goal' || picked?.kind === 'goal';
  const shown = new Set([...bound, ...aimed, ...(showRest ? others : [])]);
  const pending: Edge[] = picked ? [{ from: picked.from, to: picked.to, pending: true }] : [];
  const all = [...edges, ...direct, ...pending].filter((e) => !m.problems.has(e.to) || shown.has(e.to));
  // While dragging, only valid targets are darkened
  const targets = reaching ? new Set(reaching.kind === 'aim' ? [...goals.map((g) => g.id), NEW_GOAL] : [...shown, NEW_PROBLEM]) : null;
  // The new problem drop and draft card go after the problems bundled into that goal
  const newGoalOf = pdraft ?? (reaching?.kind === 'goal' ? reaching.from : null);
  const pslot = newGoalOf === null ? -1 : endOf.get(newGoalOf) ?? bound.length;
  // What to darken also follows direct links that are not drawn (selecting a problem also darkens strategies linked to it directly)
  const reach = [...edges, ...aims.flatMap((a) => a.problems.map((l) => ({ from: a.insight, to: l.to })))];

  // Darken what links to the hovered item (or the selected one if none)
  const focus = hover ?? (sel.k === 'goal' || sel.k === 'problem' ? sel.id : null);
  const lit = useMemo(() => {
    if (!focus) return null;
    const s = new Set([focus]);
    const walk = (id: string, dir: 'down' | 'up') => {
      for (const e of reach) {
        const [a, b] = dir === 'down' ? [e.from, e.to] : [e.to, e.from];
        if (a === id && !s.has(b)) { s.add(b); walk(b, dir); }
      }
    };
    walk(focus, 'down');
    walk(focus, 'up');
    return s;
  }, [focus, m]); // eslint-disable-line react-hooks/exhaustive-deps

  const box = useRef<HTMLDivElement>(null);
  const [lines, setLines] = useState<Line[]>([]);
  const [formAt, setFormAt] = useState<Box | null>(null);
  const zone = reaching?.kind === 'aim';
  const pzone = reaching?.kind === 'goal';
  const key = all.map((e) => `${e.from}>${e.to}`).join('|') + (zone ? '|zone' : '') + (pzone ? `|pzone:${pslot}` : '');
  const measure = useCallback(() => {
    const root = box.current;
    if (!root) return;
    const o = root.getBoundingClientRect();
    const at = (id: string) => root.querySelector<HTMLElement>(`[data-node="${CSS.escape(id)}"]`)?.getBoundingClientRect();
    setLines(all.flatMap((e) => {
      const a = at(e.from);
      const b = at(e.to);
      if (!a || !b) return [];
      return [{ ...e, d: (e.direct ? lane : curve)(a.right - o.left, anchorY(a) - o.top, b.left - o.left, anchorY(b) - o.top) }];
    }));
    // The reason field overlaps right below the target card. In the right column, it aligns to the right edge so it does not overflow
    const t = picked && !isNew(picked.to) ? at(picked.to) : undefined;
    if (t) {
      const width = Math.max(t.width, 280);
      setFormAt({ left: Math.min(t.left - o.left, o.width - width), top: t.bottom - o.top + 6, width });
    } else setFormAt(null);
  }, [key]); // eslint-disable-line react-hooks/exhaustive-deps
  useLayoutEffect(() => {
    measure();
    const ro = new ResizeObserver(measure);
    if (box.current) ro.observe(box.current);
    return () => ro.disconnect();
  }, [measure, open, showRest]);

  // The line being dragged runs from the handle's card to the pointer. Over a target, it attaches to its left edge (the same height as normal lines)
  let reachD: string | null = null;
  if (reaching && box.current) {
    const o = box.current.getBoundingClientRect();
    const rect = (id: string) => box.current?.querySelector<HTMLElement>(`[data-node="${CSS.escape(id)}"]`)?.getBoundingClientRect();
    const a = rect(reaching.from);
    const b = reaching.over ? rect(reaching.over) : undefined;
    if (a) reachD = curve(a.right - o.left, anchorY(a) - o.top, (b ? b.left : reaching.x) - o.left, (b ? anchorY(b) : reaching.y) - o.top);
  }

  const dim = (id: string) => (targets ? !targets.has(id) && id !== reaching?.from : !!lit && !lit.has(id));
  const toggle = (id: string) => setOpen((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n; });

  return (
    <div className="absolute inset-0 grid grid-rows-[auto_1fr]">
    <PageToolbar>
      <PageSwitch />
      {/* How to read the page is there when asked for, not always above the columns */}
      <PopoverButton label={L.glist.help} title={L.glist.help} button={<Info size={16} />} className="grid size-8 place-items-center rounded-lg text-ink2 hover:bg-sunken hover:text-ink">
        <p className="m-0 max-w-[360px] p-4 text-[12px] leading-[1.7] text-ink2">{L.glist.lead}</p>
      </PopoverButton>
    </PageToolbar>
    <div className={cx('@container relative min-h-0 overflow-auto px-6 pb-16 pt-5', reaching && 'select-none')}>
      {/* While dragging, the control hint floats over the top of the page, so the columns do not move */}
      {reaching && <p className="pointer-events-none absolute left-6 top-1 z-10 m-0 rounded-md bg-ink px-2 py-0.5 text-[12px] font-semibold text-surface">{L.edit.reachHint}</p>}
      {/* The gaps between the columns hold the lines. When narrow (such as with the detail panel open) they and the columns shrink before the page scrolls sideways */}
      <div ref={box} className="relative grid min-w-[590px] grid-cols-[repeat(3,minmax(170px,1fr))] gap-x-10 @min-[60rem]:gap-x-[64px]">
        {/* The lines are drawn behind the cards of the strategy and goal columns (their wrappers are positioned and come later) */}
        <svg className="pointer-events-none absolute inset-0 size-full overflow-visible" aria-hidden>
          {lines.map((l) => {
            if (l.pending) return <path key={`${l.from}>${l.to}:p`} d={l.d} fill="none" strokeWidth={2} strokeDasharray="6 4" className="stroke-ink" />;
            const on = !reaching && !!lit && lit.has(l.from) && lit.has(l.to);
            return <path key={`${l.from}>${l.to}${l.direct ? ':d' : ''}`} d={l.d} fill="none" strokeWidth={on ? 2 : 1.25} strokeDasharray={l.direct ? '4 4' : undefined} className={cx('transition-[stroke,opacity]', on ? 'stroke-ink' : 'stroke-axis', (reaching || (lit && !on)) && 'opacity-30')} />;
          })}
          {reachD && <path d={reachD} fill="none" strokeWidth={2} strokeDasharray="6 4" className="stroke-ink" />}
        </svg>
        <Column title={L.glist.concepts} count={aims.length}>
          {aims.length ? aims.map((a) => {
            const i = m.insightById.get(a.insight);
            const src = i && m.sourceById.get(i.source);
            const full = open.has(a.insight);
            return (
              <div key={a.insight} className="group relative grid min-w-0 grid-cols-[minmax(0,1fr)]">
              <Tip text={full ? L.glist.collapse : L.glist.expand}><button
                type="button"
                data-node={a.insight}
                aria-expanded={full}
                onClick={() => toggle(a.insight)}
                onMouseEnter={() => setHover(a.insight)}
                onMouseLeave={() => setHover(null)}
                className={cx('relative grid min-w-0 grid-cols-[minmax(0,1fr)] gap-1 rounded-xl border bg-surface px-3.5 py-2.5 text-left transition-[opacity,border-color]', full ? 'border-ink' : 'border-hair hover:border-axis', dim(a.insight) && 'opacity-50')}
              >
                <span className="flex items-center gap-1.5 text-[12px] text-ink2">
                  <Compass size={12} aria-hidden /><span className="min-w-0 truncate">{src?.title ?? src?.label}{i?.cite ? `${L.fmt.sep}${i.cite}` : ''}</span>
                  {!a.goals.length && <span className="ml-auto shrink-0 rounded-md border border-dashed border-axis px-1.5 leading-5">{L.glist.noGoal}</span>}
                </span>
                <span className={cx('text-[13px] leading-[1.65]', !full && 'line-clamp-3')}>{i?.text ?? a.insight}</span>
              </button></Tip>
              {edit && (!reaching || reaching.from === a.insight) && <Handle id={a.insight} kind="aim" on={reaching?.from === a.insight || draft === a.insight} start={start} startByKey={startByKey} />}
              {/* Read in full, the card leads on to the source it came from */}
              {full && src && (
                <button type="button" onClick={() => { setMode('sources'); select(src.session ? { k: 'session', id: src.session, insight: a.insight } : { k: 'source', id: src.id, insight: a.insight }); }} className="mt-1 inline-flex items-center gap-1 justify-self-start px-1 text-[12px] text-ink2 hover:text-ink hover:underline hover:decoration-axis hover:underline-offset-4">
                  {L.glist.openSource(src.title ?? src.label)}<ArrowRight size={12} aria-hidden />
                </button>
              )}
              </div>
            );
          }) : <p className="text-[13px] leading-[1.7] text-ink2">{L.glist.aimsEmpty}</p>}
        </Column>
        <Column title={L.glist.goalList} count={goals.length}>
          {goals.length || slot >= 0 ? [...goals, null].map((g, i) => {
            const at = i === slot && (draft ? <GoalDraft key={`draft:${draft}`} from={draft} onClose={close} /> : zone ? <NewDrop key="zone" kind="aim" /> : null);
            if (!g) return at;
            const active = sel.k === 'goal' && sel.id === g.id;
            return [at,
              // The page color under the card keeps a dimmed (translucent) card from showing the lines that pass behind it
              <div key={g.id} className="group relative grid min-w-0 grid-cols-[minmax(0,1fr)] rounded-xl bg-page">
              <button
                type="button"
                data-node={g.id}
                {...dropProps(g.id, 'aim')}
                aria-pressed={active}
                onClick={() => select({ k: 'goal', id: g.id })}
                onMouseEnter={() => setHover(g.id)}
                onMouseLeave={() => setHover(null)}
                className={cx('grid min-w-0 grid-cols-[minmax(0,1fr)] gap-1.5 rounded-xl border bg-surface px-3.5 py-2.5 text-left transition-[opacity,border-color,box-shadow]', g.origin === 'self' ? 'border-solid' : 'border-dashed', active ? 'border-ink shadow-[0_0_0_2px_var(--ink)]' : g.origin === 'self' ? 'border-axis/70 hover:border-ink' : 'border-ai hover:border-ink', dim(g.id) && 'opacity-50')}
              >
                <span className="flex flex-wrap items-center gap-1.5"><GoalPill g={g} />{g.kind === 'keep' && <Badge>{L.goalKind[g.kind]}</Badge>}{g.status !== 'open' && <StatusBadge status={g.status} goal />}{g.origin === 'ai' && <AiMark />}</span>
                <span className="text-[14px] font-semibold leading-[1.5]">{g.name}</span>
                {g.state && <span className="line-clamp-2 text-[12px] leading-[1.6] text-ink2">{g.state}</span>}
              </button>
              {edit && (!reaching || reaching.from === g.id) && <Handle id={g.id} kind="goal" on={reaching?.from === g.id} start={start} startByKey={startByKey} />}
              </div>,
            ];
          }) : <p className="text-[13px] leading-[1.7] text-ink2">{L.glist.noGoals}</p>}
        </Column>
        <Column title={L.noun.problems} count={open_.length}>
          {[...bound, ...aimed, null].map((id, i) => [
            i === pslot && (pdraft ? <ProblemDraft key={`pdraft:${pdraft}`} goal={pdraft} onClose={close} /> : pzone ? <NewDrop key="pzone" kind="goal" /> : null),
            id && <ProblemNode key={id} id={id} unbound={unbound.has(id)} dim={dim(id)} onHover={setHover} />,
          ])}
          {others.length > 0 && (
            <button type="button" aria-expanded={showRest} onClick={() => setRest(!rest)} className="inline-flex items-center gap-1 justify-self-start rounded-md px-1 py-1 text-[12px] text-ink2 hover:text-ink">
              {showRest ? <ChevronDown size={14} /> : <ChevronRight size={14} />}{L.glist.others(others.length)}
            </button>
          )}
          {showRest && others.map((id) => <ProblemNode key={id} id={id} unbound dim={dim(id)} onHover={setHover} />)}
        </Column>
        {picked && formAt && (
          <div className="absolute z-20" style={formAt}>
            <ReasonForm key={`${picked.from}>${picked.to}`} picked={picked} onClose={close} />
          </div>
        )}
      </div>
    </div>
    </div>
  );
}

function Column({ title, count, children }: { title: string; count: number; children: ReactNode }) {
  return (
    <section className="grid min-w-0 grid-cols-[minmax(0,1fr)] content-start gap-2.5">
      <h2 className="flex items-baseline gap-2 text-[14px] font-bold">{title}<span className="text-[12px] font-normal tabular-nums text-ink2">{L.fmt.count(count)}</span></h2>
      {children}
    </section>
  );
}

function ProblemNode({ id, unbound, dim, onHover }: { id: string; unbound: boolean; dim: boolean; onHover: (id: string | null) => void }) {
  const { m, sel, select } = useStore();
  const r = m.problems.get(id);
  if (!r) return null;
  const w = m.weight(id);
  const active = sel.k === 'problem' && sel.id === id;
  return (
    <Tip text={unbound ? L.glist.unboundTitle : undefined}><button
      type="button"
      data-node={id}
      {...dropProps(id, 'goal')}
      aria-pressed={active}
      onClick={() => select({ k: 'problem', id })}
      onMouseEnter={() => onHover(id)}
      onMouseLeave={() => onHover(null)}
      className={cx('grid grid-cols-[auto_minmax(0,1fr)] items-start gap-x-2 rounded-xl border bg-surface px-3 py-2 text-left transition-[opacity,border-color,box-shadow]', unbound ? 'border-dashed' : 'border-solid', active ? 'border-ink shadow-[0_0_0_2px_var(--ink)]' : 'border-axis/70 hover:border-ink', dim && 'opacity-50')}
    >
      <CodePill code={id} ci={r.ci} className="mt-px" />
      <span className="min-w-0">
        <span className="line-clamp-2 text-[13px] leading-[1.6]">{r.p.name}{r.p.origin === 'ai' && <AiMark className="ml-1 align-[-2px]" />}</span>
        {(w.strategy.length > 0 || w.downstream.length > 0) && (
          <span className="mt-0.5 flex gap-3 text-[12px] tabular-nums text-ink2">
            {w.strategy.length > 0 && <Tip text={L.problem.strategyTitle(w.strategy.length)}><span className="inline-flex items-center gap-1 font-semibold text-ink"><Compass size={12} strokeWidth={2} aria-hidden />{w.strategy.length}</span></Tip>}
            {w.downstream.length > 0 && <Tip text={L.problem.downTitle(w.downstream.length)}><span className="inline-flex items-center gap-1"><ArrowRightFromLine size={12} strokeWidth={2} aria-hidden />{w.downstream.length}</span></Tip>}
          </span>
        )}
      </span>
    </button></Tip>
  );
}
