// Action details. Shown in the detail panel, keeping the action list on the left.
// Draws Markdown in a fixed shape (what to verify, done when, why it may work, prerequisites, steps, diagrams),
// with the basis insights and links to other actions. An action with details uses the note body; otherwise it is built from the heading fields.

import type { ReactNode } from 'react';
import { ItemMenu } from '../edit/ItemMenu';
import { PanelHead } from './parts';
import { useStore } from '../state/state';
import type { Action } from '../../domain/types';
import { heldBy } from '../../domain/levels';
import { contentKey } from '../../domain/fixed-values';
import { LinkDiagram, type DiagramNode } from './LinkDiagram';
import { Markdown, splitSections } from './Markdown';
import { LineageFold, ServesList } from './EndBlocks';
import { ApLink, Fold, GLink, InsightList, InsightsBehind, ItemPill, PLink } from '../blocks/blocks';
import { OptionMark, QuestionLine } from '../blocks/QuestionBlocks';
import { Badge, StatusBadge } from '../parts/ui';
import { dayOf } from '../data/source';
import { L } from '../data/i18n';
import { ActionLinkAdder, AlsoAdder, EditableText, EditableTitle, GroupsPick, OpenFile, OriginPick, ParentPick, Pick, RemoveButton } from '../edit/EditControls';
import { useEdit } from '../edit/edit';
import { ExternalLink } from 'lucide-react';
import { Tip } from '../controls/controls';

export function actionMarkdown(a: Action): string {
  if (a.doc) return a.doc;
  const out: string[] = [];
  const sec = (h: string, body?: string | string[], ordered = false) => {
    if (!body || (Array.isArray(body) && !body.length)) return;
    out.push(`## ${h}`, '', Array.isArray(body) ? body.map((t, i) => `${ordered ? `${i + 1}.` : '-'} ${t}`).join('\n') : body, '');
  };
  sec(L.sections.action[contentKey(a.kind)], a.verify);
  sec(L.sections.action.until, a.until);
  sec(L.sections.action.why, a.why);
  return out.join('\n');
}

// [[path|name]] in the data folder becomes just the name (so the map reads without an editor). Embeds (![[…]]) are left for Markdown, which drops them
function wikiLinks(md: string): string {
  return md.replace(/(?<!!)\[\[([^\]|]+)(?:\|([^\]]+))?\]\]/g, (_m, target: string, label?: string) => label ?? target.split('/').pop() ?? target);
}

// Size and milestone (ADR-0029) can be picked right from their displayed values
const NONE = '-';
// Size, milestone and the day it is expected done (due, ADR-0073), each under its own label, so a value such as "none" says what it is about
function PlanPicks({ a }: { a: Action }) {
  const { m } = useStore();
  const edit = useEdit();
  const cell = (label: string, v: ReactNode) => <span className="grid min-w-0 content-start gap-0.5"><span className="text-[11px] text-ink2">{label}</span><span className="min-w-0">{v}</span></span>;
  // A value not set reads "not set" in gray (ADR-0077); in edit mode, pressing it picks one
  const unset = <span className="text-ink2">{L.unset}</span>;
  const sp = a.sp !== undefined ? L.plan.sp(a.sp) : unset;
  const ms = a.milestone ?? unset;
  return (
    <span className="grid grid-cols-[repeat(auto-fit,minmax(88px,1fr))] gap-x-3 gap-y-2">
      {cell(L.action.sp, edit ? <Pick label={L.action.sp} value={a.sp === undefined ? NONE : String(a.sp)} options={[[NONE, L.plan.unsized], ['1', L.plan.sp(1)], ['2', L.plan.sp(2)], ['3', L.plan.sp(3)]]} onChange={(v) => void edit.run(['action', 'set', a.id, 'sp', v === NONE ? '' : v])}>{sp}</Pick> : sp)}
      {(m.d.milestones.length > 0 || a.milestone) && cell(L.action.milestone, edit ? <Pick label={L.action.milestone} value={a.milestone ?? NONE} options={[[NONE, L.action.noMilestone], ...m.d.milestones.map((x): [string, string] => [x.id, x.id])]} onChange={(v) => void edit.run(['action', 'set', a.id, 'milestone', v === NONE ? '' : v])}>{ms}</Pick> : ms)}
      {cell(L.action.due, <EditableText value={a.due} label={L.action.due} hint={L.action.dueHint} fail={L.action.dueHint} onSave={(v) => (edit ? edit.run(['action', 'set', a.id, 'due', v.trim()]) : Promise.resolve(false))}>{a.due ?? unset}</EditableText>)}
    </span>
  );
}

// A ticket of another tool (ADR-0069): a link when tickets in chiken.yaml has a URL for the prefix of its key, otherwise the key as text
function Ticket({ id }: { id: string }) {
  const { m } = useStore();
  const url = m.d.ticketUrls?.[id.split('-')[0]];
  const look = 'inline-flex h-6 items-center gap-1 rounded-md border border-hair px-2 text-[12px] tabular-nums text-ink2';
  if (!url) return <span className={look}>{id}</span>;
  return <Tip text={L.action.ticketOpen(id)}><a href={url.replaceAll('{id}', encodeURIComponent(id))} target="_blank" rel="noreferrer" className={`${look} hover:border-axis hover:text-ink`}><ExternalLink size={12} aria-hidden />{id}</a></Tip>;
}

// The body, one fold per ## section. Open or closed is remembered per heading, so "Steps" stays closed across actions once closed
function ActionBody({ src }: { src: string }) {
  const parts = splitSections(src);
  return (
    <div className="mt-6">
      {parts.map((p, i) => p.title === undefined
        ? <Markdown key={i} src={p.body} compact />
        : <Fold key={i} id={`action-body-${p.title}`} title={p.title} tier="body"><Markdown src={p.body} compact /></Fold>)}
    </div>
  );
}

export function ActionPanel({ a }: { a: Action }) {
  const { m, select, setMode } = useStore();
  const edit = useEdit();
  const links = m.actionLinksOf(a.id);
  // The questions it waits for (ADR-0081) stand with the actions needed before it: both are what has to come first
  const waits = m.waitsFor(a.id);
  const results = m.resultsOf(a.id);
  const waiting = m.waitedBy(a.id).map((l) => ({ l, q: m.questionById.get(l.to) })).filter((w) => !!w.q);
  const node = (l: { from: string; to: string; reason: string }, other: string, kind: string): DiagramNode[] => {
    const o = m.actionById.get(other) ?? m.questionById.get(other);
    return o ? [{
      id: other, head: <span className="text-[12px] font-semibold tabular-nums text-ink2">{other}</span>, name: o.name, kind, dashed: false, reason: l.reason,
      onRemove: edit ? () => void edit.run(['unlink', '--from', l.from, '--to', l.to]) : undefined,
    }] : [];
  };
  return (
    <>
      <PanelHead actions={<><OpenFile id={a.id} /><ItemMenu id={a.id} /></>}>
        <ItemPill id={a.id} />
        <Pick label={L.edit.kind} value={a.kind} options={Object.entries(L.actionKind)} onChange={(v) => void edit?.run(['action', 'set', a.id, 'kind', v])}>
          <Badge strong={a.kind === 'change'}>{L.actionKind[a.kind]}</Badge>
        </Pick>
        <Pick label={L.edit.status} value={a.status} options={Object.entries(L.actionStatus)} onChange={(v) => void edit?.run(['action', 'set', a.id, 'status', v === 'idea' ? '' : v])}>
          <StatusBadge status={a.status} always={!!edit} />
        </Pick>
        <OptionMark id={a.id} link />
        <OriginPick id={a.id} kind="action" origin={a.origin} />
        <GroupsPick id={a.id} kind="action" groups={a.groups} />
      </PanelHead>
      <EditableTitle id={a.id} name={a.name} className="mb-4 text-[20px] font-bold leading-snug [text-wrap:balance] [word-break:auto-phrase]" />
      <dl className="m-0 grid grid-cols-[minmax(0,1fr)] gap-y-1 rounded-xl bg-sunken px-4 py-3 [&>dd]:mb-2 [&>dd:last-child]:mb-0">
        {/* The one parent of an action (ADR-0029): picking a goal, problem or approach next to the current one removes the other two (ADR-0057) */}
        {(m.problemOf(a) || (edit && !a.approach && !a.goal)) && (<><dt className="text-[12px] font-semibold text-ink2">{L.action.problem}</dt>
        <dd className="m-0 flex items-start gap-1">
          {m.problemOf(a) && <PLink id={m.problemOf(a)!} />}
          {!a.approach && !a.goal && <ParentPick id={a.id} kind="action" parent={a.problem} />}
        </dd></>)}
        {a.approach && (<><dt className="text-[12px] font-semibold text-ink2">{L.action.approach}</dt>
        <dd className="m-0 flex items-start gap-1"><ApLink id={a.approach} /><ParentPick id={a.id} kind="action" parent={a.approach} /></dd></>)}
        {a.goal && (<><dt className="text-[12px] font-semibold text-ink2">{L.action.goal}</dt>
        <dd className="m-0 flex items-start gap-1"><GLink id={a.goal} /><ParentPick id={a.id} kind="action" parent={a.goal} /></dd></>)}
        {!a.goal && m.tree.goalOf(a.id) && (<><dt className="text-[12px] font-semibold text-ink2">{L.action.goal}</dt>
        <dd className="m-0"><GLink id={m.tree.goalOf(a.id)!} /></dd></>)}
        {m.servesOf(a.id).length > 0 && (<><dt className="text-[12px] font-semibold text-ink2">{L.serves.title}</dt>
        <dd className="m-0"><ServesList id={a.id} /></dd></>)}
        <Held a={a} />
        <dt className="sr-only">{L.action.plan}</dt>
        <dd className="m-0 text-[14px] tabular-nums"><PlanPicks a={a} /></dd>
        {a.also?.length || edit ? (
          <>
            <dt className="text-[12px] font-semibold text-ink2">{L.action.also}</dt>
            <dd className="m-0 grid gap-1">
              {(a.also ?? []).map((id) => <span key={id} className="inline-flex max-w-full items-start"><PLink id={id} /><RemoveButton label={L.edit.removeAlso} onClick={() => void edit?.run(['action', 'set', a.id, 'also', id, '--remove'])} /></span>)}
              {__EDIT__ && <span><AlsoAdder id={a.id} /></span>}
            </dd>
          </>
        ) : null}
        {a.tickets?.length || edit ? (
          <>
            <dt className="text-[12px] font-semibold text-ink2">{L.action.tickets}</dt>
            <dd className="m-0 flex flex-wrap items-center gap-1.5">
              {(a.tickets ?? []).map((k) => <span key={k} className="inline-flex items-center"><Ticket id={k} /><RemoveButton label={L.edit.removeTicket} onClick={() => void edit?.run(['action', 'set', a.id, 'tickets', k, '--remove'])} /></span>)}
              <EditableText label={L.edit.addTicket} onSave={(v) => (edit && v.trim() ? edit.run(['action', 'set', a.id, 'tickets', v.trim(), '--add']) : Promise.resolve(false))} />
            </dd>
          </>
        ) : null}
      </dl>
      <ActionBody src={wikiLinks(actionMarkdown(a))} />
      {(links.length > 0 || waits.length > 0 || edit) && (
        <Fold id="action-links" title={L.action.links}>
          <LinkDiagram
            center={{ head: <span className="text-[12px] font-semibold tabular-nums text-ink2">{a.id}</span>, name: a.name }}
            left={[...links.filter((l) => l.to === a.id).flatMap((l) => node(l, l.from, L.action.linkBefore)), ...waits.flatMap((l) => node(l, l.from, L.action.linkWaits))]}
            right={links.filter((l) => l.from === a.id).flatMap((l) => node(l, l.to, L.action.linkAfter))}
            labels={{ left: L.action.linkBefore, right: L.action.linkAfter }}
            onOpen={(id) => select(m.questionById.has(id) ? { k: 'question', id } : { k: 'action', id })}
            adder={__EDIT__ ? <ActionLinkAdder id={a.id} /> : undefined}
          />
        </Fold>
      )}
      {waiting.length > 0 && (
        <Fold id="action-questions" title={L.fmt.withCount(L.question.waitedBy, waiting.length)}>
          <ul className="m-0 -mx-2 grid list-none gap-0.5 p-0">{waiting.map(({ l, q }) => <QuestionLine key={q!.id} q={q!} note={l.reason} />)}</ul>
        </Fold>
      )}
      {results.length > 0 && (
        <Fold id="action-results" title={L.action.results}>
          <div className="grid gap-4">
            {results.map((r) => (
              <div key={r.id}>
                <button type="button" onClick={() => { setMode('sources'); select({ k: 'source', id: r.id }); }} className="mb-2 flex w-full items-baseline gap-3 text-left hover:underline hover:decoration-axis hover:underline-offset-4">
                  {dayOf(r) && <span className="shrink-0 text-[12px] tabular-nums text-ink2">{dayOf(r)}</span>}
                  <span className="min-w-0 text-[14px] font-semibold">{r.title ?? r.label}</span>
                </button>
                {m.insightsFrom(r.id).length ? <InsightList list={m.insightsFrom(r.id)} flat withTargets inSource /> : <p className="text-[14px] text-ink2">{L.action.noResults}</p>}
              </div>
            ))}
          </div>
        </Fold>
      )}
      <LineageFold id={a.id} lineage={a.lineage} fold="action-lineage" />
      <InsightsBehind target={a.id} to="Action" />
    </>
  );
}

// Why an idea cannot start yet, all in one place: actions and approaches needed first that are not done, the open question it is an option of or waits for, or no SP.
// The links below show only actions linked directly, so an option waiting for its question read as having nothing before it
function Held({ a }: { a: Action }) {
  const { m, select } = useStore();
  if (a.status !== 'idea') return null;
  const reasons = heldBy(m.d, m.tree)(a);
  if (!reasons.length) return null;
  const go = (k: 'action' | 'approach' | 'question', id: string) => (
    <button type="button" onClick={() => select({ k, id })} className="font-semibold tabular-nums underline decoration-axis underline-offset-4 hover:text-ink">{id}</button>
  );
  return (
    <>
      <dt className="text-[12px] font-semibold text-ink2">{L.action.held}</dt>
      <dd className="m-0 grid gap-0.5 text-[14px]">
        {reasons.map((r, i) => (
          <span key={i}>
            {r.kind === 'noSp' ? L.action.heldNoSp
              : r.kind === 'question' ? <>{go('question', r.id)} {r.via === 'needs' ? L.action.heldWaits : L.action.heldQuestion}</>
                : <>{go(r.kind === 'pre' ? 'action' : 'approach', r.id)} {L.action.heldPre(L.actionStatus[r.status])}</>}
          </span>
        ))}
      </dd>
    </>
  );
}
