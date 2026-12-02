// 課題の詳細。束ねる Goal・優先を決める材料・レビューの要約・今の状態・見立て・前後の課題・アプローチ・アクション・手がかりになる知見

import type { ReactNode } from 'react';
import { ArrowRightFromLine, ArrowRightToLine, Check, Compass, Minus, Repeat2 } from 'lucide-react';
import { useStore } from '../../state';
import { type PRef } from '../../model/map';
import { L } from '../../model/i18n';
import type { ProblemLink } from '../../../schema/types';
import { useEdit } from '../../edit';
import { ActionRow } from '../ActionRow';
import { ApLink, Bullets, GLink, InsightsBehind, PLink } from '../blocks';
import { ProblemEditBar, ProblemLinkAdder, RemoveButton } from '../EditControls';
import { AiMark, Badge, CodePill, cx, Dot, SectionTitle, StatusBadge } from '../ui';
import { Title } from './parts';

function Links({ title, icon, list, other, adder }: { title: string; icon: ReactNode; list: ProblemLink[]; other: (e: ProblemLink) => string; adder?: ReactNode }) {
  const edit = useEdit();
  if (!list.length && !(edit && adder)) return null;
  return (
    <>
      <SectionTitle><span className="inline-flex items-center gap-1.5">{icon}{title}</span></SectionTitle>
      <ul className="m-0 grid list-none gap-3 p-0">
        {list.map((e, i) => (
          <li key={i}>
            <span className="inline-flex max-w-full items-start"><PLink id={other(e)} /><RemoveButton label={L.edit.unlink} onClick={() => void edit?.run(['unlink', '--from', e.up, '--to', e.down])} /></span>
            <div className="mt-1 grid grid-cols-[auto_minmax(0,1fr)] items-baseline gap-x-2 text-[14px] leading-[1.75] text-ink2"><Badge dashed={e.kind !== 'pre'}>{L.linkKind[e.kind]}</Badge><span>{e.reason}</span></div>
          </li>
        ))}
      </ul>
      {adder}
    </>
  );
}

// 優先を決める材料（ADR-0035）。数を 1 行に並べ、構想の知見は理由つきで、後ろに続く課題は ID で出す
function Weigh({ pid }: { pid: string }) {
  const { m, select } = useStore();
  const w = m.weight(pid);
  const cells: [string, ReactNode][] = [
    [L.problem.weighStrategy, w.strategy.length],
    [L.problem.weighDown, w.downstream.length],
    [L.problem.weighUp, w.upstream.length],
    [L.problem.weighSp, <span title={w.unsized ? L.problem.unsized(w.unsized) : undefined}>{w.sp}{w.unsized > 0 && <span className="ml-0.5 text-[14px] font-normal text-ink2">+{w.unsized}</span>}</span>],
  ];
  return (
    <section aria-label={L.problem.weigh}>
      <SectionTitle>{L.problem.weigh}</SectionTitle>
      <div className="grid grid-cols-4 gap-x-3 rounded-xl bg-sunken px-4 py-3">
        {cells.map(([label, v]) => (
          <div key={label} className="min-w-0">
            <b className="block text-[18px] leading-tight tabular-nums">{v}</b>
            <span className="block text-[12px] leading-[1.5] text-ink2">{label}</span>
          </div>
        ))}
      </div>
      {w.strategy.length > 0 && (
        <ul className="m-0 mt-3 grid list-none gap-2 p-0">
          {w.strategy.map((l) => (
            <li key={l.insight} className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-2 text-[14px] leading-[1.7]">
              <Compass size={14} className="mt-[5px] text-ink2" aria-hidden />
              <span>
                <span className="line-clamp-2" title={m.insightById.get(l.insight)?.text}>{m.insightById.get(l.insight)?.text ?? l.insight}</span>
                {l.reason && <span className="block text-ink2">{l.reason}</span>}
              </span>
            </li>
          ))}
        </ul>
      )}
      {w.downstream.length > 0 && (
        <p className="mt-3 flex flex-wrap items-center gap-1.5 text-[12px] text-ink2">
          <ArrowRightFromLine size={13} aria-hidden />{L.problem.weighDown}
          {w.downstream.map((id) => { const r = m.problems.get(id); return r && <button key={id} type="button" onClick={() => select({ k: 'problem', id })} title={r.p.name} className="hover:opacity-80"><CodePill code={id} ci={r.ci} /></button>; })}
        </p>
      )}
      <p className="mt-2 text-[12px] leading-[1.6] text-ink2">{L.problem.weighNote}</p>
    </section>
  );
}

// レビューの要約（ADR-0038）。Goal に束ねているか、課題と見た理由があるか、理由のある手がかりがいくつあるか。
// Goal と理由そのものは上に出しているので、ここは有無と数だけにし、手がかりの節へ移れるようにする
function Review({ pid }: { pid: string }) {
  const { m } = useStore();
  const rv = m.review(pid);
  const ai = rv.grounds.filter((l) => l.by === 'ai').length;
  const all = rv.grounds.length + rv.loose.length;
  const Mark = ({ ok }: { ok: boolean }) => (ok ? <Check size={14} className="mt-[3px] shrink-0 text-ink" aria-hidden /> : <Minus size={14} className="mt-[3px] shrink-0 text-ink2" aria-hidden />);
  const rows: [boolean, ReactNode][] = [
    [rv.goals.length > 0, rv.goals.length ? L.problem.reviewGoal(rv.goals.map((l) => l.goal).join(', ')) : L.problem.reviewNoGoal],
    [rv.why, rv.why ? L.problem.reviewWhy : L.problem.reviewNoWhy],
    [rv.grounds.length > 0, <>{L.problem.reviewGrounds(rv.grounds.length, all)}{ai > 0 && <span className="ml-2 inline-flex items-center gap-1 text-ink2"><AiMark />{L.problem.reviewAi(ai)}</span>}</>],
  ];
  return (
    <section aria-label={L.problem.review}>
      <SectionTitle>{L.problem.review}</SectionTitle>
      <ul className="m-0 grid list-none gap-1.5 p-0 text-[14px] leading-[1.6]">
        {rows.map(([ok, text], i) => <li key={i} className={cx('flex items-start gap-2', !ok && 'text-ink2')}><Mark ok={ok} /><span className="min-w-0">{text}</span></li>)}
      </ul>
      {all > 0 && (
        <button type="button" onClick={() => document.getElementById(`ib-${pid}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' })} className="mt-2 text-[12px] text-ink2 underline decoration-axis underline-offset-4 hover:text-ink">{L.problem.toGrounds}</button>
      )}
      <p className="mt-2 text-[12px] leading-[1.6] text-ink2">{L.problem.reviewNote}</p>
    </section>
  );
}

export function ProblemPanel({ r, focus }: { r: PRef; focus?: string }) {
  const { m, scene, setMode } = useStore();
  const pr = r.p;
  const goals = m.goalLinksOf(pr.id);
  const aps = m.approachesOf(pr.id);
  // アプローチの下のアクションは、アプローチの中で出す
  const own = m.actionsOf(pr.id).filter((a) => !a.approach);
  const also = m.actionsAlso(pr.id);
  // 気づいたインプット。セッションならセッションの呼び名で出す
  const found = pr.found ? m.sourceById.get(pr.found) : undefined;
  const foundName = found && (found.session ? m.sessions.get(found.session)?.name : undefined) || found?.title || found?.label;
  return (
    <>
      <div className="mb-1 flex flex-wrap items-center gap-2 text-[12px] text-ink2">
        <CodePill code={pr.id} ci={r.ci} />
        <span className="inline-flex items-center gap-1.5"><Dot ci={r.ci} className="size-2.5 rounded-[3px]" />{r.area.name}</span>
        {pr.origin === 'ai' ? <AiMark withLabel /> : <Badge>{L.origin[pr.origin]}</Badge>}
        <StatusBadge status={pr.status} />
      </div>
      <Title>{pr.name}</Title>
      {scene !== 'map' && (
        <button type="button" onClick={() => setMode('pboard')} className="-mt-2 mb-3 text-[12px] text-ink2 underline decoration-axis underline-offset-4 hover:text-ink">{L.problem.openBoard}</button>
      )}
      {__EDIT__ && <ProblemEditBar id={pr.id} />}
      {foundName && <p className="text-[14px] text-ink2">{found?.session ? L.problem.foundSession(foundName) : L.problem.foundSource(foundName)}</p>}
      {goals.length > 0 && (
        <ul className="m-0 mb-3 grid list-none gap-2 p-0" aria-label={L.problem.goals}>
          {goals.map((l) => (
            <li key={l.goal} className="rounded-xl bg-sunken px-4 py-2.5">
              <span className="flex flex-wrap items-baseline gap-2"><GLink id={l.goal} />{l.main && goals.length > 1 && <Badge>{L.goal.main}</Badge>}</span>
              <p className="mt-1 text-[14px] leading-[1.75] text-ink2">{l.reason}</p>
            </li>
          ))}
        </ul>
      )}
      {pr.why && <p className="mt-2 rounded-lg border border-dashed border-axis px-3 py-2 text-[14px] leading-[1.75]">{pr.why}</p>}
      <Weigh pid={pr.id} />
      <Review pid={pr.id} />
      <SectionTitle>{L.problem.now}</SectionTitle>
      <Bullets list={pr.now} />
      {pr.concern?.length ? (<><SectionTitle>{L.problem.concern}</SectionTitle><Bullets list={pr.concern} /></>) : null}
      {pr.own?.length ? (<><SectionTitle>{L.problem.own}</SectionTitle><Bullets list={pr.own} /></>) : null}
      <Links title={L.problem.ups} icon={<ArrowRightToLine size={14} />} list={m.ups(pr.id)} other={(e) => e.up} adder={__EDIT__ ? <ProblemLinkAdder id={pr.id} /> : undefined} />
      <Links title={L.problem.downs} icon={<ArrowRightFromLine size={14} />} list={m.downs(pr.id)} other={(e) => e.down} />
      <Links title={L.linkKind.same} icon={<Repeat2 size={14} />} list={m.sames(pr.id)} other={(e) => (e.up === pr.id ? e.down : e.up)} />
      {aps.length > 0 && (
        <>
          <SectionTitle>{L.fmt.withCount(L.problem.approaches, aps.length)}</SectionTitle>
          <div className="grid gap-4">
            {aps.map((x) => {
              const kids = m.tree.childrenOf(x.id).map((id) => m.actionById.get(id)).filter((a) => !!a);
              return (
                <div key={x.id} className="grid gap-2">
                  <span className="flex flex-wrap items-baseline gap-2 font-semibold"><ApLink id={x.id} /><StatusBadge status={m.tree.approachStatus(x.id)} /></span>
                  {kids.length > 0 && <div className="grid gap-3 border-l-2 border-hair pl-3">{kids.map((a) => <ActionRow key={a.id} a={a} />)}</div>}
                </div>
              );
            })}
          </div>
        </>
      )}
      <SectionTitle>{L.fmt.withCount(L.noun.actions, own.length + also.length)}</SectionTitle>
      {own.length + also.length ? (
        <div className="grid gap-3">
          {own.map((a) => <ActionRow key={a.id} a={a} />)}
          {also.length > 0 && <p className="mt-1 text-[12px] font-semibold text-ink2">{L.problem.alsoNote}</p>}
          {also.map((a) => <ActionRow key={a.id} a={a} />)}
        </div>
      ) : <p className="text-[14px] text-ink2">{L.common.noneYet}</p>}
      <InsightsBehind target={pr.id} to="Problem" focus={focus} />
    </>
  );
}

