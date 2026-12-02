// 計画の場面のマイルストーンのページ（ADR-0031、ADR-0036）。マイルストーンを選び（既定は今のもの）、上限・Goal への割り当て・残りと、入れた SP・済んだ SP・使った時間を帯に出す。
// その下に Goal ごとの列を置き、工数と入れた SP、入れたアクション（アプローチか課題でまとめる）、まだ入れていない候補を並べる。最後に Goal の外の列。
// 帳簿は schema/tree.ts の ledgerOf だけから読み、点検と CLI（milestone ls）と同じ数を出す。配るエクスポートでは、外したあとのデータで計算する

import type { ReactNode } from 'react';
import { ChevronDown, ChevronLeft, ChevronRight, TriangleAlert } from 'lucide-react';
import { useStore } from '../state';
import type { Action, Goal, Milestone } from '../../schema/types';
import { currentMilestone, ledgerOf, type Ledger } from '../../schema/tree';
import { L } from '../model/i18n';
import { ActionLine } from '../components/ActionRow';
import { ApLink, GLink, PageSwitch, PLink } from '../components/blocks';
import { Badge, cx, ICON, IconButton, PageToolbar, StatusBadge } from '../components/ui';

const OPEN = new Set(['idea', 'doing']);

export function PlanView() {
  const { m, today, milestone, setMilestone } = useStore();
  const list = [...m.d.milestones].sort((a, b) => a.start.localeCompare(b.start));
  const cur = currentMilestone(list, today);
  const ms = list.find((x) => x.id === milestone) ?? cur ?? list[list.length - 1];
  if (!ms) return (
    <div className="absolute inset-0 grid grid-rows-[auto_1fr]">
      <PageToolbar><PageSwitch /></PageToolbar>
      <p className="p-8 text-ink2">{L.plan.noMilestones}</p>
    </div>
  );
  const led = ledgerOf(m.d, ms.id, m.tree);
  const inLedger = new Set(led.goals.map((g) => g.id));
  // このマイルストーンに工数もアクションもないが、まだ閉じていない Goal も並べる（候補を入れる先として）
  const others = m.d.goals.filter((g) => !inLedger.has(g.id) && OPEN.has(g.status));
  return (
    <div className="absolute inset-0 grid grid-rows-[auto_1fr]">
      <PageToolbar>
        <PageSwitch />
        <MilestonePicker list={list} value={ms} current={cur} onChange={setMilestone} />
        <span className="text-[12px] tabular-nums text-ink2">{L.plan.range(ms.start, ms.end)}</span>
      </PageToolbar>
      <div className="min-h-0 overflow-y-auto px-8 pb-16 pt-6">
        <div className="mx-auto grid max-w-[1200px] gap-8">
          <LedgerBand led={led} />
          <section>
            <h2 className="mb-3 text-[16px] font-bold">{L.plan.goals}</h2>
            {led.goals.length ? (
              <div className="grid grid-cols-[repeat(auto-fill,minmax(340px,1fr))] items-start gap-4">
                {led.goals.map((row) => <GoalColumn key={row.id} g={m.goalById.get(row.id)!} msId={ms.id} sp={row.sp} doneSp={row.doneSp} budget={row.budget} />)}
              </div>
            ) : <p className="rounded-xl border border-dashed border-axis p-6 text-center text-[14px] text-ink2">{L.plan.noGoals}</p>}
          </section>
          {led.outside.actions.length > 0 && (
            <section>
              <h2 className="mb-1 text-[16px] font-bold">{L.plan.outside}<span className="ml-2 text-[12px] font-normal tabular-nums text-ink2">{L.plan.sp(led.outside.sp)}</span></h2>
              <p className="mb-3 text-[12px] text-ink2">{L.plan.outsideNote}</p>
              <div className="rounded-2xl border border-hair bg-surface p-3">
                <Grouped actions={led.outside.actions.map((id) => m.actionById.get(id)!).filter(Boolean)} />
              </div>
            </section>
          )}
          {others.length > 0 && (
            <section>
              <h2 className="mb-3 text-[16px] font-bold">{L.plan.otherGoals}</h2>
              <div className="grid grid-cols-[repeat(auto-fill,minmax(340px,1fr))] items-start gap-4">
                {others.map((g) => <GoalColumn key={g.id} g={g} msId={ms.id} sp={0} doneSp={0} muted />)}
              </div>
            </section>
          )}
        </div>
      </div>
    </div>
  );
}

// マイルストーンの選び方。前後へ 1 つずつ送るボタンと、全部を始まりの順に並べた一覧。
// マイルストーンは使われていると消せず、四半期ごとに増え続けるので、数によらず幅が変わらない形にする
function MilestonePicker({ list, value, current, onChange }: { list: Milestone[]; value: Milestone; current?: Milestone; onChange: (id: string) => void }) {
  const i = list.findIndex((x) => x.id === value.id);
  const name = (x: Milestone) => (x.id === current?.id ? `${x.id}（${L.plan.current}）` : x.id);
  return (
    <span className="inline-flex shrink-0 items-center gap-1">
      <IconButton label={L.plan.prev} disabled={i <= 0} onClick={() => onChange(list[i - 1].id)}><ChevronLeft {...ICON} /></IconButton>
      <span className="relative inline-flex">
        <select aria-label={L.plan.milestone} title={L.plan.milestone} value={value.id} onChange={(e) => onChange(e.target.value)} className="h-7 appearance-none rounded-lg border border-hair bg-surface pl-3 pr-8 text-[14px] font-semibold tabular-nums text-ink hover:border-axis">
          {list.map((x) => <option key={x.id} value={x.id}>{name(x)}</option>)}
        </select>
        <ChevronDown size={14} className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-ink2" aria-hidden="true" />
      </span>
      <IconButton label={L.plan.next} disabled={i >= list.length - 1} onClick={() => onChange(list[i + 1].id)}><ChevronRight {...ICON} /></IconButton>
    </span>
  );
}

// 上限・割り当て・残りと、入れた SP の帯。上限がなければ数だけを出す
function LedgerBand({ led }: { led: Ledger }) {
  const cap = led.capacity;
  const over = cap !== undefined && led.allocated > cap ? led.allocated - cap : 0;
  const tiles: [string, ReactNode][] = [
    ...(cap !== undefined ? [[L.plan.capacity, L.plan.sp(cap)] as [string, ReactNode]] : []),
    [L.plan.allocated, L.plan.sp(led.allocated)],
    ...(led.remaining !== undefined ? [[L.plan.remaining, L.plan.sp(led.remaining)] as [string, ReactNode]] : []),
    [L.plan.planned, L.plan.sp(led.sp)],
    [L.plan.done, L.plan.sp(led.doneSp)],
    [L.plan.hours, L.plan.hoursOf(led.hours)],
  ];
  return (
    <section className="grid gap-4 rounded-2xl border border-hair bg-surface px-6 py-5">
      <div className="grid grid-cols-[repeat(auto-fit,minmax(120px,1fr))] gap-x-6 gap-y-3">
        {tiles.map(([label, v]) => (
          <div key={label}>
            <span className="block text-[12px] text-ink2">{label}</span>
            <b className="block text-[20px] leading-tight tabular-nums">{v}</b>
          </div>
        ))}
      </div>
      {cap !== undefined && cap > 0 ? (
        <div className="grid gap-2">
          <Meter label={L.plan.allocated} value={led.allocated} max={cap} />
          <Meter label={L.plan.planned} value={led.sp} done={led.doneSp} max={cap} />
        </div>
      ) : cap === undefined ? <p className="text-[12px] text-ink2">{L.plan.noCapacity}</p> : null}
      {over > 0 && <p className="inline-flex items-center gap-1.5 text-[14px] font-semibold"><TriangleAlert size={15} strokeWidth={2} aria-hidden />{L.plan.over(over)}</p>}
    </section>
  );
}

// 上限を幅いっぱいにした横の棒。done は済んだ分を濃く塗る。上限を超えた分は棒の外に出さず、数で読ませる
export function Meter({ label, value, max, done, compact }: { label: string; value: number; max: number; done?: number; compact?: boolean }) {
  const pct = (n: number) => `${Math.min(100, (n / max) * 100)}%`;
  return (
    <div className={cx('grid items-center gap-3', compact ? 'grid-cols-[minmax(0,1fr)]' : 'grid-cols-[140px_minmax(0,1fr)_80px]')}>
      {!compact && <span className="text-[12px] text-ink2">{label}</span>}
      <div role="meter" aria-label={label} aria-valuemin={0} aria-valuemax={max} aria-valuenow={value} className="relative h-2 overflow-hidden rounded-full bg-hair">
        <span className={cx('absolute inset-y-0 left-0 rounded-full', done !== undefined ? 'bg-axis' : 'bg-ink2', value > max && 'bg-ink')} style={{ width: pct(value) }} />
        {done !== undefined && done > 0 && <span className="absolute inset-y-0 left-0 rounded-full bg-ink" style={{ width: pct(done) }} />}
      </div>
      {!compact && <span className="text-right text-[12px] tabular-nums text-ink2">{value} / {max}</span>}
    </div>
  );
}

function GoalColumn({ g, msId, sp, doneSp, budget, muted }: { g: Goal; msId: string; sp: number; doneSp: number; budget?: number; muted?: boolean }) {
  const { m, sel } = useStore();
  const acts = m.d.actions.filter((a) => a.milestone === msId && m.tree.goalOf(a.id) === g.id);
  const cands = m.tree.actionsUnder(g.id).filter((a) => !a.milestone && OPEN.has(a.status));
  const active = sel.k === 'goal' && sel.id === g.id;
  return (
    <article className={cx('grid gap-3 rounded-2xl border bg-surface px-4 py-4', active ? 'border-ink' : 'border-hair', muted && 'border-dashed')}>
      <header className="grid gap-1.5 px-2">
        <span className="flex flex-wrap items-center gap-2">
          <Badge strong={g.kind === 'improve'}>{L.goalKind[g.kind]}</Badge>
          <StatusBadge status={g.status} goal />
        </span>
        <span className="text-[15px] font-bold leading-snug"><GLink id={g.id} className="flex w-full" /></span>
        <span className="text-[12px] tabular-nums text-ink2">{L.plan.budgetOf(sp, budget)}{doneSp > 0 ? `${L.fmt.sep}${L.plan.done} ${doneSp}` : ''}</span>
        {budget !== undefined && budget > 0 && <Meter label={L.plan.budget} value={sp} done={doneSp} max={budget} compact />}
      </header>
      {acts.length > 0 && (
        <div className="grid gap-1">
          <h3 className="px-2 text-[12px] font-semibold text-ink2">{L.plan.inMilestone(msId)}</h3>
          <Grouped actions={acts} />
        </div>
      )}
      {cands.length > 0 && (
        <details className="group mx-2 grid gap-1 border-t border-hair pt-2">
          <summary className="cursor-pointer px-2 py-1 text-[12px] font-semibold text-ink2 hover:text-ink" title={L.plan.candidatesNote}>{L.fmt.withCount(L.plan.candidates, cands.length)}</summary>
          <Grouped actions={cands} />
        </details>
      )}
      {!acts.length && !cands.length && <p className="px-2 text-[12px] text-ink2">{L.plan.none}</p>}
    </article>
  );
}

// アクションを、アプローチか課題でまとめて並べる。維持の Goal の直下のものは見出しなしで先に置く
function Grouped({ actions }: { actions: Action[] }) {
  const { m } = useStore();
  const keyOf = (a: Action) => a.approach ?? m.problemOf(a) ?? '';
  const keys = [...new Set(actions.map(keyOf))].sort((a, b) => (a === '' ? -1 : b === '' ? 1 : 0));
  return (
    <div className="grid gap-2">
      {keys.map((k) => (
        <div key={k || '_'} className="grid gap-0.5">
          {k && <GroupHead id={k} />}
          <div className={cx('grid gap-0.5', k && 'ml-2 border-l-2 border-hair pl-1')}>
            {actions.filter((a) => keyOf(a) === k).map((a) => <ActionLine key={a.id} a={a} />)}
          </div>
        </div>
      ))}
    </div>
  );
}

function GroupHead({ id }: { id: string }) {
  const { m, sel } = useStore();
  if (m.approachById.has(id)) {
    const alt = m.approachLinksOf(id).filter((l) => l.kind === 'alt').map((l) => (l.from === id ? l.to : l.from));
    const active = sel.k === 'approach' && sel.id === id;
    return (
      <span className={cx('flex flex-wrap items-baseline gap-2 rounded-lg px-2 py-0.5 text-[12px] text-ink2', active && 'bg-sunken text-ink shadow-[0_0_0_1px_var(--ink)]')}>
        <ApLink id={id} />
        {alt.length > 0 && <Badge dashed>{L.plan.alt(alt.join(L.fmt.sep))}</Badge>}
      </span>
    );
  }
  return <span className="px-2 text-[12px] text-ink2"><PLink id={id} /></span>;
}
