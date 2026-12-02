// Goal のページ（ストーリー S01「Goal を立てる」、ADR-0036）。地図の場面の 1 ページで、上から 3 つの節を並べる。
// - 構想と Goal: 構想のインプットの知見ごとに、目指す理由として結ばれた Goal と、手がかりとして結ばれた課題のうち Goal に束ねていないもの
// - Goal: 状態ごと。候補（Goal proposal）から
// - どの Goal にも束ねていない課題: S03 の材料（構想の知見・後ろに続く課題）の多い順
// 材料は schema/goals.ts から読み、CLI（insight ls --strategy、problem ls --unbound）とレポートと同じものを出す

import type { ReactNode } from 'react';
import { ArrowRightFromLine, Compass } from 'lucide-react';
import { useStore } from '../state';
import { strategyAims, unboundProblems } from '../../schema/goals';
import { GOAL_STATUS } from '../../schema/vocab';
import { L } from '../model/i18n';
import { AiMark, Badge, CodePill, cx, IdPill, StatusBadge } from '../components/ui';

export function GoalListView() {
  const { m } = useStore();
  const aims = strategyAims(m.d);
  const loose = unboundProblems(m.d, new Map(m.order.map((r) => [r.p.id, m.weight(r.p.id)])));
  return (
    <div className="absolute inset-0 overflow-y-auto px-8 pb-16 pt-6">
      <div className="mx-auto grid max-w-[1080px] gap-10">
        <Section title={L.glist.aims} note={L.glist.aimsNote}>
          {aims.length ? <Aims aims={aims} /> : <p className="text-[14px] text-ink2">{L.glist.aimsEmpty}</p>}
        </Section>
        <Section title={L.glist.goalList} note={L.glist.goalNote}>
          {m.d.goals.length ? <Goals /> : <p className="text-[14px] text-ink2">{L.glist.noGoals}</p>}
        </Section>
        <Section title={L.glist.loose} note={L.glist.looseNote}>
          {loose.length ? <Loose ids={loose} /> : <p className="text-[14px] text-ink2">{L.glist.looseNone}</p>}
        </Section>
      </div>
    </div>
  );
}

function Section({ title, note, children }: { title: string; note: string; children: ReactNode }) {
  return (
    <section>
      <h2 className="text-[16px] font-bold">{title}</h2>
      <p className="mb-3 mt-1 max-w-[820px] text-[12px] leading-[1.6] text-ink2">{note}</p>
      {children}
    </section>
  );
}

const aimCols = 'grid grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)_minmax(0,0.6fr)] items-start gap-x-5';

function Aims({ aims }: { aims: ReturnType<typeof strategyAims> }) {
  const { m, select } = useStore();
  return (
    <div className="overflow-hidden rounded-xl border border-hair bg-surface">
      <div className={cx(aimCols, 'border-b border-hair bg-sunken px-4 py-1.5 text-[12px] font-semibold text-ink2')}>
        <span>{L.glist.insight}</span><span>{L.glist.goals}</span><span>{L.glist.unbound}</span>
      </div>
      {aims.map((a) => {
        const i = m.insightById.get(a.insight);
        const src = i && m.sourceById.get(i.source);
        return (
          <div key={a.insight} className={cx(aimCols, 'border-b border-hair px-4 py-3 last:border-b-0')}>
            <div className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-2">
              <Compass size={14} className="mt-[4px] text-ink2" aria-hidden />
              <div className="min-w-0">
                <p className="line-clamp-3 text-[14px] leading-[1.7]" title={i?.text}>{i?.text ?? a.insight}</p>
                <p className="mt-0.5 truncate text-[12px] text-ink2">{src?.title ?? src?.label}{i?.cite ? `${L.fmt.sep}${i.cite}` : ''}</p>
              </div>
            </div>
            <div className="grid gap-2">
              {a.goals.length ? a.goals.map((l) => {
                const g = m.goalById.get(l.to);
                return g && (
                  <button key={l.to} type="button" onClick={() => select({ k: 'goal', id: g.id })} className="grid gap-0.5 rounded-lg px-1 py-0.5 text-left hover:bg-sunken">
                    <span className="grid grid-cols-[auto_minmax(0,1fr)] items-baseline gap-x-2 text-[14px] leading-[1.5]">
                      <IdPill code={g.id} className="relative -top-px" />
                      <span><span className="font-semibold">{g.name}</span>{g.origin === 'ai' && <AiMark className="ml-1.5 align-[-2px]" />}<span className="ml-1.5 inline-block align-[1px]"><GoalState status={g.status} /></span></span>
                    </span>
                    {l.reason && <span className="text-[12px] leading-[1.6] text-ink2">{l.reason}</span>}
                  </button>
                );
              }) : <span className="justify-self-start rounded-md border border-dashed border-axis px-2 py-0.5 text-[12px] text-ink2">{L.glist.noGoal}</span>}
            </div>
            <div className="flex flex-wrap gap-1.5">
              {a.unbound.map((id) => <ProblemPill key={id} id={id} />)}
            </div>
          </div>
        );
      })}
    </div>
  );
}

// 候補は StatusBadge が出さない（書かなかったときの状態）ので、Goal のページでは語で出す
function GoalState({ status }: { status: string }) {
  return status === 'idea' ? <Badge dashed>{L.goalStatus.idea}</Badge> : <StatusBadge status={status} goal />;
}

function ProblemPill({ id }: { id: string }) {
  const { m, select } = useStore();
  const r = m.problems.get(id);
  if (!r) return null;
  return <button type="button" onClick={() => select({ k: 'problem', id })} title={r.p.name} className="hover:opacity-80"><CodePill code={id} ci={r.ci} /></button>;
}

function Goals() {
  const { m, sel, select } = useStore();
  return (
    <div className="grid gap-5">
      {GOAL_STATUS.map((st) => {
        const gs = m.d.goals.filter((g) => g.status === st);
        if (!gs.length) return null;
        return (
          <div key={st}>
            <h3 className="mb-2 flex items-center gap-2 text-[14px] font-semibold"><GoalState status={st} /><span className="text-[12px] font-normal tabular-nums text-ink2">{L.fmt.count(gs.length)}</span></h3>
            <div className="grid grid-cols-[repeat(auto-fill,minmax(300px,1fr))] gap-3">
              {gs.map((g) => {
                const active = sel.k === 'goal' && sel.id === g.id;
                const nP = m.goalLinksTo(g.id).length;
                const nI = m.insightsOf(g.id).length;
                return (
                  <button
                    key={g.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => select({ k: 'goal', id: g.id })}
                    className={cx('grid content-start gap-1.5 rounded-xl border bg-surface px-4 py-3 text-left transition-[border-color,box-shadow]', g.origin === 'self' ? 'border-solid' : 'border-dashed', active ? 'border-ink shadow-[0_0_0_2px_var(--ink)]' : 'border-axis/70 hover:border-ink')}
                  >
                    <span className="flex items-center gap-2"><IdPill code={g.id} /><Badge strong={g.kind === 'improve'}>{L.goalKind[g.kind]}</Badge>{g.origin === 'ai' && <AiMark />}</span>
                    <span className="text-[14px] font-semibold leading-[1.5] [word-break:auto-phrase]">{g.name}</span>
                    {g.state && <span className="line-clamp-2 text-[12px] leading-[1.6] text-ink2">{g.state}</span>}
                    <span className="flex gap-3 text-[12px] tabular-nums text-ink2"><span>{L.glist.problems(nP)}</span><span>{L.glist.reasons(nI)}</span></span>
                  </button>
                );
              })}
            </div>
          </div>
        );
      })}
    </div>
  );
}

function Loose({ ids }: { ids: string[] }) {
  const { m, select, setHover } = useStore();
  return (
    <div className="overflow-hidden rounded-xl border border-hair bg-surface">
      {ids.map((id) => {
        const r = m.problems.get(id);
        if (!r) return null;
        const w = m.weight(id);
        return (
          <button key={id} type="button" onClick={() => select({ k: 'problem', id })} onMouseEnter={() => setHover(id)} onMouseLeave={() => setHover(null)} className="grid w-full grid-cols-[48px_minmax(0,1fr)_auto] items-center gap-x-3 border-b border-hair px-4 py-2 text-left last:border-b-0 hover:bg-sunken">
            <CodePill code={id} ci={r.ci} />
            <span className="truncate text-[14px]" title={r.p.name}>{r.p.name}{r.p.origin === 'ai' && <AiMark className="ml-1.5 align-[-2px]" />}</span>
            <span className="inline-flex items-center gap-3 text-[12px] tabular-nums text-ink2">
              {w.strategy.length > 0 && <span className="inline-flex items-center gap-1 font-semibold text-ink" title={L.problem.strategyTitle(w.strategy.length)}><Compass size={12} strokeWidth={2} aria-hidden />{w.strategy.length}</span>}
              {w.downstream.length > 0 && <span className="inline-flex items-center gap-1" title={L.problem.downTitle(w.downstream.length)}><ArrowRightFromLine size={12} strokeWidth={2} aria-hidden />{w.downstream.length}</span>}
            </span>
          </button>
        );
      })}
    </div>
  );
}
