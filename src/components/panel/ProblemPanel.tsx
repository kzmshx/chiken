// 課題の詳細。今の状態・見立て・前後の課題・アクション・手がかりになる知見

import type { ReactNode } from 'react';
import { ArrowRightFromLine, ArrowRightToLine, Repeat2 } from 'lucide-react';
import { useStore } from '../../state';
import { type PRef } from '../../model/map';
import { LINK_KIND, ORIGIN } from '../../model/source';
import type { ProblemLink } from '../../../schema/types';
import { useEdit } from '../../edit';
import { ActionRow } from '../ActionRow';
import { Bullets, InsightList, PLink } from '../blocks';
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
            <span className="inline-flex max-w-full items-start"><PLink id={other(e)} /><RemoveButton label="このつながりを外す" onClick={() => void edit?.run(['unlink', '--from', e.up, '--to', e.down])} /></span>
            <div className="mt-1 grid grid-cols-[auto_minmax(0,1fr)] items-baseline gap-x-2 text-[14px] leading-[1.75] text-ink2"><Badge dashed={e.kind !== 'pre'}>{LINK_KIND[e.kind]}</Badge><span>{e.reason}</span></div>
          </li>
        ))}
      </ul>
      {adder}
    </>
  );
}

export function ProblemPanel({ r, focus }: { r: PRef; focus?: string }) {
  const { m, tab, setMode } = useStore();
  const ol = ORIGIN;
  const pr = r.p;
  const own = m.actionsOf(pr.id);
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
        {pr.origin === 'ai' ? <AiMark withLabel /> : <Badge>{ol[pr.origin]}</Badge>}
        <StatusBadge status={pr.status} />
      </div>
      <Title>{pr.name}</Title>
      {tab !== 'problems' && (
        <button type="button" onClick={() => setMode('pboard')} className="-mt-2 mb-3 text-[12px] text-ink2 underline decoration-axis underline-offset-4 hover:text-ink">課題の側のボードで開く</button>
      )}
      {__EDIT__ && <ProblemEditBar id={pr.id} />}
      {foundName && <p className="text-[14px] text-ink2">{found?.session ? `${foundName} のセッション` : `「${foundName}」`}で気づいた課題。</p>}
      {pr.why && <p className="mt-2 rounded-lg border border-dashed border-axis px-3 py-2 text-[14px] leading-[1.75]">{pr.why}</p>}
      <SectionTitle>今の状態</SectionTitle>
      <Bullets list={pr.now} />
      {pr.concern?.length ? (<><SectionTitle>気にしていること</SectionTitle><Bullets list={pr.concern} /></>) : null}
      {pr.own?.length ? (<><SectionTitle>見立て</SectionTitle><Bullets list={pr.own} /></>) : null}
      <Links title="この課題の前にある課題" icon={<ArrowRightToLine size={14} />} list={m.ups(pr.id)} other={(e) => e.up} adder={__EDIT__ ? <ProblemLinkAdder id={pr.id} /> : undefined} />
      <Links title="この課題の後に続く課題" icon={<ArrowRightFromLine size={14} />} list={m.downs(pr.id)} other={(e) => e.down} />
      <Links title="似た構造" icon={<Repeat2 size={14} />} list={m.sames(pr.id)} other={(e) => (e.up === pr.id ? e.down : e.up)} />
      <SectionTitle>アクション（{own.length + also.length}）</SectionTitle>
      {own.length + also.length ? (
        <div className="grid gap-3">
          {own.map((a) => <ActionRow key={a.id} a={a} />)}
          {also.length > 0 && <p className="mt-1 text-[12px] font-semibold text-ink2">ほかの課題が主で、この課題もあわせて進むもの</p>}
          {also.map((a) => <ActionRow key={a.id} a={a} />)}
        </div>
      ) : <p className="text-[14px] text-ink2">まだない。</p>}
      <SectionTitle>知見（{ins.length}）</SectionTitle>
      <InsightList list={ins} focus={focus} />
    </>
  );
}

