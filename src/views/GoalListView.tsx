// Goal を立てるページ（ストーリー S01、ADR-0036）。計画の場面の 1 ページで、全幅の 3 列に 構想 → Goal → 課題 を並べ、つながりを線で引く。
// - 構想: 構想のインプット（role: strategy）の知見。押すと全文を出す
// - Goal: 状態の順（候補 → 進行中 → 達した → やめた）。押すと詳細の欄
// - 課題: Goal に束ねた課題（Goal の順）→ 構想とだけ結ばれた課題 → ほかの課題（畳む）。どの Goal にも束ねていない課題には印を付ける
// 線は、構想 → Goal（知見のつながり）と Goal → 課題（Goal のつながり）をふだん引く。構想から課題へ直に結んだつながりは、構想のカードに寄せたか開いたときだけ破線で引く。
// 寄せたカードにつながるものだけを濃くする。列は 240px より狭くせず、足りなければ横に送る。線の座標は描いたカードの位置から決める（列の高さが中身で変わるため、ビルドのときには決めない）

import { useCallback, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { ArrowRightFromLine, ChevronDown, ChevronRight, Compass } from 'lucide-react';
import { useStore } from '../state';
import { strategyAims } from '../../schema/goals';
import { GOAL_STATUS } from '../../schema/vocab';
import { L } from '../model/i18n';
import { AiMark, Badge, CodePill, cx, IdPill, PageToolbar, StatusBadge } from '../components/ui';
import { PageSwitch } from '../components/blocks';

type Edge = { from: string; to: string; direct?: boolean };
type Line = Edge & { d: string };

export function GoalListView() {
  const { m, sel, select } = useStore();
  const aims = useMemo(() => strategyAims(m.d), [m]);
  const [open, setOpen] = useState<Set<string>>(() => new Set());
  const [hover, setHover] = useState<string | null>(null);
  const [rest, setRest] = useState(false);

  // Goal は状態の順、同じ状態の中では、結ばれた構想の上のものから（線が交わりにくいように）
  const aimIx = new Map(aims.map((a, i) => [a.insight, i]));
  const firstAim = (gid: string) => Math.min(...m.d.insightLinks.filter((l) => l.to === gid && aimIx.has(l.insight)).map((l) => aimIx.get(l.insight)!), Infinity);
  const goals = [...m.d.goals].sort((a, b) => GOAL_STATUS.indexOf(a.status) - GOAL_STATUS.indexOf(b.status) || firstAim(a.id) - firstAim(b.id) || a.id.localeCompare(b.id));
  // 課題は、Goal に束ねたもの（Goal の順）→ 構想とだけ結ばれたもの（構想の順）→ ほか
  const open_ = m.order.filter((r) => r.p.status === 'open').map((r) => r.p.id);
  const seen = new Set<string>();
  const bound: string[] = [];
  for (const g of goals) for (const l of m.goalLinksTo(g.id)) if (!seen.has(l.problem) && m.problems.has(l.problem)) { seen.add(l.problem); bound.push(l.problem); }
  const aimed: string[] = [];
  for (const a of aims) for (const p of a.unbound) if (!seen.has(p)) { seen.add(p); aimed.push(p); }
  const others = open_.filter((p) => !seen.has(p));
  const unbound = new Set([...aimed, ...others]);

  const edges: Edge[] = [
    ...m.d.insightLinks.filter((l) => l.toEntity === 'Goal' && aimIx.has(l.insight)).map((l) => ({ from: l.insight, to: l.to })),
    ...m.d.goalLinks.filter((l) => m.problems.has(l.problem)).map((l) => ({ from: l.goal, to: l.problem })),
  ];
  const focusAim = hover && aimIx.has(hover) ? hover : null;
  const direct: Edge[] = [...open].filter((x) => aimIx.has(x)).concat(focusAim ? [focusAim] : [])
    .flatMap((x) => aims[aimIx.get(x)!].problems.map((l) => ({ from: x, to: l.to, direct: true })));
  const shown = new Set([...bound, ...aimed, ...(rest ? others : [])]);
  const all = [...edges, ...direct].filter((e) => !m.problems.has(e.to) || shown.has(e.to));
  // 濃くするものは、引いていない直のつながりもたどる（課題を選んだとき、直に結ばれた構想も濃くする）
  const reach = [...edges, ...aims.flatMap((a) => a.problems.map((l) => ({ from: a.insight, to: l.to })))];

  // 寄せたもの（なければ選んだもの）につながるものを濃くする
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
  const key = all.map((e) => `${e.from}>${e.to}`).join('|');
  const measure = useCallback(() => {
    const root = box.current;
    if (!root) return;
    const o = root.getBoundingClientRect();
    const at = (id: string) => root.querySelector<HTMLElement>(`[data-node="${CSS.escape(id)}"]`)?.getBoundingClientRect();
    setLines(all.flatMap((e) => {
      const a = at(e.from);
      const b = at(e.to);
      if (!a || !b) return [];
      const x1 = a.right - o.left, y1 = a.top + Math.min(a.height / 2, 28) - o.top;
      const x2 = b.left - o.left, y2 = b.top + Math.min(b.height / 2, 28) - o.top;
      const dx = Math.max((x2 - x1) / 2, 24);
      return [{ ...e, d: `M${x1},${y1} C${x1 + dx},${y1} ${x2 - dx},${y2} ${x2},${y2}` }];
    }));
  }, [key]); // eslint-disable-line react-hooks/exhaustive-deps
  useLayoutEffect(() => {
    measure();
    const ro = new ResizeObserver(measure);
    if (box.current) ro.observe(box.current);
    return () => ro.disconnect();
  }, [measure, open, rest]);

  const dim = (id: string) => !!lit && !lit.has(id);
  const toggle = (id: string) => setOpen((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n; });

  return (
    <div className="absolute inset-0 grid grid-rows-[auto_1fr]">
    <PageToolbar><PageSwitch /></PageToolbar>
    <div className="relative min-h-0 overflow-auto px-6 pb-16 pt-5">
      <p className="mb-4 max-w-[900px] text-[12px] leading-[1.6] text-ink2">{L.glist.lead}</p>
      <div ref={box} className="relative grid min-w-[840px] grid-cols-[repeat(3,minmax(240px,1fr))] gap-x-[64px]">
        <svg className="pointer-events-none absolute inset-0 size-full overflow-visible" aria-hidden>
          {lines.map((l) => {
            const on = !!lit && lit.has(l.from) && lit.has(l.to);
            return <path key={`${l.from}>${l.to}${l.direct ? ':d' : ''}`} d={l.d} fill="none" strokeWidth={on ? 2 : 1.25} strokeDasharray={l.direct ? '4 4' : undefined} className={cx('transition-[stroke,opacity]', on ? 'stroke-ink' : 'stroke-axis', lit && !on && 'opacity-30')} />;
          })}
        </svg>
        <Column title={L.glist.concepts} count={aims.length}>
          {aims.length ? aims.map((a) => {
            const i = m.insightById.get(a.insight);
            const src = i && m.sourceById.get(i.source);
            const full = open.has(a.insight);
            return (
              <button
                key={a.insight}
                type="button"
                data-node={a.insight}
                aria-expanded={full}
                onClick={() => toggle(a.insight)}
                onMouseEnter={() => setHover(a.insight)}
                onMouseLeave={() => setHover(null)}
                title={full ? L.glist.collapse : L.glist.expand}
                className={cx('relative grid min-w-0 grid-cols-[minmax(0,1fr)] gap-1 rounded-xl border bg-surface px-3.5 py-2.5 text-left transition-[opacity,border-color]', full ? 'border-ink' : 'border-hair hover:border-axis', dim(a.insight) && 'opacity-50')}
              >
                <span className="flex items-center gap-1.5 text-[12px] text-ink2">
                  <Compass size={12} aria-hidden /><span className="min-w-0 truncate">{src?.title ?? src?.label}{i?.cite ? `${L.fmt.sep}${i.cite}` : ''}</span>
                  {!a.goals.length && <span className="ml-auto shrink-0 rounded-md border border-dashed border-axis px-1.5 leading-5">{L.glist.noGoal}</span>}
                </span>
                <span className={cx('text-[13px] leading-[1.65]', !full && 'line-clamp-3')}>{i?.text ?? a.insight}</span>
              </button>
            );
          }) : <p className="text-[13px] leading-[1.7] text-ink2">{L.glist.aimsEmpty}</p>}
        </Column>
        <Column title={L.glist.goalList} count={goals.length}>
          {goals.length ? goals.map((g) => {
            const active = sel.k === 'goal' && sel.id === g.id;
            return (
              <button
                key={g.id}
                type="button"
                data-node={g.id}
                aria-pressed={active}
                onClick={() => select({ k: 'goal', id: g.id })}
                onMouseEnter={() => setHover(g.id)}
                onMouseLeave={() => setHover(null)}
                className={cx('grid min-w-0 grid-cols-[minmax(0,1fr)] gap-1.5 rounded-xl border bg-surface px-3.5 py-2.5 text-left transition-[opacity,border-color,box-shadow]', g.origin === 'self' ? 'border-solid' : 'border-dashed', active ? 'border-ink shadow-[0_0_0_2px_var(--ink)]' : 'border-axis/70 hover:border-ink', dim(g.id) && 'opacity-50')}
              >
                <span className="flex flex-wrap items-center gap-1.5"><IdPill code={g.id} /><Badge strong={g.kind === 'improve'}>{L.goalKind[g.kind]}</Badge>{g.status === 'idea' ? <Badge dashed>{L.goalStatus.idea}</Badge> : <StatusBadge status={g.status} goal />}{g.origin === 'ai' && <AiMark />}</span>
                <span className="text-[14px] font-semibold leading-[1.5]">{g.name}</span>
                {g.state && <span className="line-clamp-2 text-[12px] leading-[1.6] text-ink2">{g.state}</span>}
              </button>
            );
          }) : <p className="text-[13px] leading-[1.7] text-ink2">{L.glist.noGoals}</p>}
        </Column>
        <Column title={L.noun.problems} count={open_.length}>
          {[...bound, ...aimed].map((id) => <ProblemNode key={id} id={id} unbound={unbound.has(id)} dim={dim(id)} onHover={setHover} />)}
          {others.length > 0 && (
            <button type="button" aria-expanded={rest} onClick={() => setRest(!rest)} className="inline-flex items-center gap-1 justify-self-start rounded-md px-1 py-1 text-[12px] text-ink2 hover:text-ink">
              {rest ? <ChevronDown size={14} /> : <ChevronRight size={14} />}{L.glist.others(others.length)}
            </button>
          )}
          {rest && others.map((id) => <ProblemNode key={id} id={id} unbound dim={dim(id)} onHover={setHover} />)}
        </Column>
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
    <button
      type="button"
      data-node={id}
      aria-pressed={active}
      onClick={() => select({ k: 'problem', id })}
      onMouseEnter={() => onHover(id)}
      onMouseLeave={() => onHover(null)}
      title={unbound ? L.glist.unboundTitle : undefined}
      className={cx('grid grid-cols-[auto_minmax(0,1fr)] items-start gap-x-2 rounded-xl border bg-surface px-3 py-2 text-left transition-[opacity,border-color,box-shadow]', unbound ? 'border-dashed' : 'border-solid', active ? 'border-ink shadow-[0_0_0_2px_var(--ink)]' : 'border-axis/70 hover:border-ink', dim && 'opacity-50')}
    >
      <CodePill code={id} ci={r.ci} className="mt-px" />
      <span className="min-w-0">
        <span className="line-clamp-2 text-[13px] leading-[1.6]">{r.p.name}{r.p.origin === 'ai' && <AiMark className="ml-1 align-[-2px]" />}</span>
        {(w.strategy.length > 0 || w.downstream.length > 0) && (
          <span className="mt-0.5 flex gap-3 text-[12px] tabular-nums text-ink2">
            {w.strategy.length > 0 && <span className="inline-flex items-center gap-1 font-semibold text-ink" title={L.problem.strategyTitle(w.strategy.length)}><Compass size={12} strokeWidth={2} aria-hidden />{w.strategy.length}</span>}
            {w.downstream.length > 0 && <span className="inline-flex items-center gap-1" title={L.problem.downTitle(w.downstream.length)}><ArrowRightFromLine size={12} strokeWidth={2} aria-hidden />{w.downstream.length}</span>}
          </span>
        )}
      </span>
    </button>
  );
}
