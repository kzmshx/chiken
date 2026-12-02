// 課題の詳細。束ねる Goal・今の状態・見立て・前後の課題・アプローチ・アクション・手がかりになる知見

import type { ReactNode } from 'react';
import { ArrowRightFromLine, ArrowRightToLine, Repeat2 } from 'lucide-react';
import { useStore } from '../../state';
import { type PRef } from '../../model/map';
import { L } from '../../model/i18n';
import type { ProblemLink } from '../../../schema/types';
import { useEdit } from '../../edit';
import { ActionRow } from '../ActionRow';
import { ApLink, Bullets, GLink, InsightList, PLink } from '../blocks';
import { ProblemEditBar, ProblemLinkAdder, RemoveButton } from '../EditControls';
import { AiMark, Badge, CodePill, Dot, SectionTitle, StatusBadge } from '../ui';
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

export function ProblemPanel({ r, focus }: { r: PRef; focus?: string }) {
  const { m, scene, setMode } = useStore();
  const pr = r.p;
  const goals = m.goalLinksOf(pr.id);
  const aps = m.approachesOf(pr.id);
  // アプローチの下のアクションは、アプローチの中で出す
  const own = m.actionsOf(pr.id).filter((a) => !a.approach);
  const also = m.actionsAlso(pr.id);
  const ins = m.insightsOf(pr.id);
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
      <SectionTitle>{L.fmt.withCount(L.noun.insights, ins.length)}</SectionTitle>
      <InsightList list={ins} focus={focus} />
    </>
  );
}

