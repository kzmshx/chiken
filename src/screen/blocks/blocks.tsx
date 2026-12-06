// Views shared by the detail panel, action details and the session list. Insight lists, links to items and bullet lists.

import { useState, type ReactNode } from 'react';
import { CalendarRange, ChevronDown, ChevronRight, ExternalLink, Flag, LayoutGrid, Lightbulb, ListChecks, Presentation } from 'lucide-react';
import { mapMode, pageOf, sceneOf, useFold, useStore, viewOf, type Page } from '../state/state';
import { type SourceGroup } from '../data/map';
import { L } from '../data/i18n';
import type { Insight, InsightLink } from '../../domain/types';
import { goalColorIndex, INSIGHT_TO, type Color } from '../../domain/fixed-values';
import { isQuestionId } from '../../domain/ids';
import { refOf } from '../../domain/insight-links';
import { AiMark, BodyTitle, CodePill, cx, ICON, IdPill, ReasonLine, SectionTitle, Segmented } from '../parts/ui';
import { useEdit } from '../edit/edit';
import type { InsightTo } from '../../domain/fixed-values';
import { InsightReason, InsightTags, RemoveButton } from '../edit/EditControls';
import { Tip } from '../controls/controls';

// The page switch inside a scene (ADR-0031). Plan has the goal page and milestones (ADR-0036), map has problems and actions (keeping the view), library has sources and insights. Placed at the start of the page toolbar
export function PageSwitch() {
  const { p, m, mode, setMode } = useStore();
  const page = pageOf(mode);
  if (sceneOf(mode) === 'map') {
    const view = viewOf(mode) ?? 'board';
    return (
      <Segmented<Page> label={L.nav.pages} value={page} onChange={(v) => setMode(mapMode(v as 'problems' | 'actions', view))} options={[
        { v: 'problems', label: L.noun.problems, title: L.nav.problemsTitle, icon: <LayoutGrid {...ICON} /> },
        { v: 'actions', label: L.noun.actions, title: L.nav.actionsTitle, icon: <ListChecks {...ICON} /> },
      ]} />
    );
  }
  // Plan has the goal page and the milestone page (ADR-0036)
  if (sceneOf(mode) === 'plan') {
    return (
      <Segmented<Page> label={L.nav.pages} value={page} onChange={(v) => setMode(v as 'goals' | 'plan')} options={[
        { v: 'goals', label: L.nav.goals, title: L.nav.goalsTitle, icon: <Flag {...ICON} /> },
        { v: 'plan', label: L.nav.milestones, title: L.nav.planTitle, icon: <CalendarRange {...ICON} /> },
      ]} />
    );
  }
  // In an export narrowed to one event, the source page uses the event word (sessions)
  const oneEvent = p.collections.length === 1 && p.collections[0].kind === 'event' && m.sources.every((s) => s.collection === p.collections[0].id);
  return (
    <Segmented<Page> label={L.nav.pages} value={page} onChange={(v) => setMode(v as 'sources' | 'insights')} options={[
      { v: 'sources', label: oneEvent ? L.noun.sessions : L.noun.sources, title: L.nav.sourcesTitle, icon: <Presentation {...ICON} /> },
      { v: 'insights', label: L.noun.insights, title: L.nav.insightsTitle, icon: <Lightbulb {...ICON} /> },
    ]} />
  );
}

// A bullet list. With heads, an item written "**Heading** : body" (the key points of a source) shows its heading in bold
export function Bullets({ list, heads }: { list: string[]; heads?: boolean }) {
  return (
    <ul className="m-0 grid list-disc gap-1.5 pl-5 marker:text-axis">
      {list.map((t, i) => {
        const mm = heads ? /^\*\*(.+?)\*\*\s*[:\uFF1A]?\s*(.*)$/.exec(t) : null;
        return <li key={i}>{mm ? (<><b className="font-semibold">{mm[1]}</b>{mm[2] ? `${mm[2].startsWith('\uFF08') ? '' : ': '}${mm[2]}` : ''}</>) : t}</li>;
      })}
    </ul>
  );
}

export function PLink({ id, children }: { id: string; children?: ReactNode }) {
  const { m, select } = useStore();
  const r = m.problems.get(id);
  if (!r) return null;
  return (
    <button type="button" onClick={() => select({ k: 'problem', id })} className="inline-flex max-w-full items-baseline gap-2 text-left hover:underline hover:decoration-axis hover:underline-offset-4">
      <CodePill code={id} ci={r.ci} className="relative -top-px" /><span className="min-w-0">{children ?? r.p.name}</span>
    </button>
  );
}

// The ID of a goal, in the color of the goal (ADR-0055)
export function GoalPill({ g, className }: { g: { id: string; color?: Color }; className?: string }) {
  return <CodePill code={g.id} ci={goalColorIndex(g)} className={className} />;
}

// Links to goals and approaches. Their IDs have no area color, so use a badge in the background color
export function GLink({ id, children, className }: { id: string; children?: ReactNode; className?: string }) {
  const { m, select } = useStore();
  const g = m.goalById.get(id);
  if (!g) return null;
  return (
    <button type="button" onClick={() => select({ k: 'goal', id })} className={cx('inline-flex max-w-full items-baseline gap-2 text-left hover:underline hover:decoration-axis hover:underline-offset-4', className)}>
      <GoalPill g={g} className="relative -top-px" /><span className="min-w-0">{children ?? g.name}</span>
    </button>
  );
}
// One row of a problem in a list of the detail panel (the problems of a goal or an approach). The ID and the name, with the reason or a note small below.
// badge goes right of the name (main), and end at the end of the row (a remove button in edit mode)
export function ProblemLine({ id, note, badge, end }: { id: string; note?: ReactNode; badge?: ReactNode; end?: ReactNode }) {
  const { m, sel, select } = useStore();
  const r = m.problems.get(id);
  if (!r) return null;
  const active = sel.k === 'problem' && sel.id === id;
  return (
    <li className={cx('grid grid-cols-[minmax(0,1fr)_auto] items-start gap-x-2 rounded-lg px-2 py-1.5 transition-colors', active ? 'bg-sunken shadow-[0_0_0_1px_var(--ink)]' : 'hover:bg-sunken')}>
      <button type="button" onClick={() => select({ k: 'problem', id })} className="grid min-w-0 grid-cols-[auto_minmax(0,1fr)] items-baseline gap-x-2 text-left">
        <CodePill code={id} ci={r.ci} className="relative -top-px" />
        <span className="min-w-0">
          <span className="text-[14px] leading-[1.55] [word-break:auto-phrase]">{r.p.name}</span>{badge && <span className="ml-2 inline-block align-middle">{badge}</span>}
          {note && <span className="mt-0.5 block text-[12px] leading-[1.6] text-ink2">{note}</span>}
        </span>
      </button>
      {end}
    </li>
  );
}

// The ID of an approach or action in the color of the problem it faces, so it reads as part of that problem as in the action diagram (ADR-0092).
// An action under a goal only takes the goal's color; one under neither stays gray
export function ItemPill({ id, className }: { id: string; className?: string }) {
  const { m } = useStore();
  const ci = m.ciOf(id);
  return ci === undefined ? <IdPill code={id} className={className} /> : <CodePill code={id} ci={ci} className={className} />;
}

export function ApLink({ id, children }: { id: string; children?: ReactNode }) {
  const { m, select } = useStore();
  const x = m.approachById.get(id);
  if (!x) return null;
  return (
    <button type="button" onClick={() => select({ k: 'approach', id })} className="inline-flex max-w-full items-baseline gap-2 text-left hover:underline hover:decoration-axis hover:underline-offset-4">
      <ItemPill id={id} className="relative -top-px" /><span className="min-w-0">{children ?? x.name}</span>
    </button>
  );
}

// The section of insights supporting an item, in goal, problem, approach and action details (ADR-0034). The heading depends on the target model, and each card shows its reason.
// Insights with a reason (grounds, ADR-0038) come first, flat, the user's reasons then AI's; insights without a reason follow, grouped by source kind.
// On a problem, insights without a reason fold into "N insights without a reason". If the selected insight is among them, keep it open.
// In edit mode, links can be removed and reasons written
// A part of the detail panel that folds when its heading is pressed. tier body has the heading of the item's own sections (BodyTitle);
// links has the small heading of what is around it (links, lists, results, insights; SectionTitle). Open or closed is remembered per id (useFold)
// initial is how it starts before anything is remembered; extra is shown next to the heading while it is closed (a preview, such as photo thumbnails)
export function Fold({ id, title, tier = 'links', initial = true, extra, children }: { id: string; title: ReactNode; tier?: 'body' | 'links'; initial?: boolean; extra?: ReactNode; children: ReactNode }) {
  const [open, setOpen] = useFold(id, initial);
  const Icon = open ? ChevronDown : ChevronRight;
  const head = (
    <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className="group inline-flex items-center gap-1 text-left hover:text-ink">
      {title}<Icon size={tier === 'body' ? 16 : 14} className="shrink-0 text-ink2 group-hover:text-ink" aria-hidden />
      {extra && !open && <span className="ml-2 flex items-center gap-1">{extra}</span>}
    </button>
  );
  return (
    <section>
      {tier === 'body' ? <BodyTitle>{head}</BodyTitle> : <SectionTitle>{head}</SectionTitle>}
      {open && children}
    </section>
  );
}

export function InsightsBehind({ target, to, focus }: { target: string; to: InsightTo; focus?: string }) {
  const { m } = useStore();
  const edit = useEdit();
  const [openFor, setOpenFor] = useState<string | null>(null);
  const links = m.links.to(target);
  const pick = (ls: InsightLink[]) => ls.map((l) => m.insightById.get(l.insight)).filter((i): i is Insight => !!i);
  const grounds = pick(links.filter((l) => l.reason).sort((a, b) => Number(a.by === 'ai') - Number(b.by === 'ai')));
  const loose = pick(links.filter((l) => !l.reason));
  const fold = to === 'Problem' && loose.length > 0;
  const open = !fold || openFor === target || loose.some((i) => i.id === focus);
  const onRemove = edit ? (id: string) => void edit.run(['untag', id, target]) : undefined;
  return (
    <>
      <div id={`ib-${target}`} className="scroll-mt-4" />
      <Fold id={`${to.toLowerCase()}-insights`} title={L.fmt.withCount(L.insightTo[to], grounds.length + loose.length)}>
      {grounds.length > 0 && <InsightList list={grounds} focus={focus} target={target} onRemove={onRemove} keepOrder />}
      {fold && (
        <Tip text={L.insight.looseTitle}><button type="button" aria-expanded={open} onClick={() => setOpenFor(open ? null : target)} className={cx('inline-flex items-center gap-1 text-[13px] text-ink2 hover:text-ink', grounds.length > 0 && 'mt-4')}>
          {open ? <ChevronDown size={14} aria-hidden /> : <ChevronRight size={14} aria-hidden />}{L.insight.loose(loose.length)}
        </button></Tip>
      )}
      {open && (loose.length > 0 || !grounds.length) && <InsightList list={loose} focus={focus} target={target} onRemove={onRemove} className={grounds.length > 0 || fold ? 'mt-4' : undefined} />}
      </Fold>
    </>
  );
}

// target is the list of insights supporting an item (goal, problem, approach, action details). Each card shows the reason of the link (ADR-0034)
// withTargets shows what each insight supports (its link targets) on the card. onRemove, in edit mode, adds a button to remove it from the list
// inSource is a list inside one source (no repeating the source name on each card). keepOrder keeps the given order in one column.
// page is the list that fills the insight page: the group headings are headings of the page, not the small labels of a panel
export function InsightList({ list, focus, flat, withTargets, inSource, target, onRemove, keepOrder, page, className }: { list: Insight[]; focus?: string; flat?: boolean; withTargets?: boolean; inSource?: boolean; target?: string; onRemove?: (id: string) => void; keepOrder?: boolean; page?: boolean; className?: string }) {
  const { m } = useStore();
  if (!list.length) return <p className={cx('text-[14px] text-ink2', className)}>{L.insight.none}</p>;
  const gOf = (i: Insight): SourceGroup => { const s = m.sourceById.get(i.source); return s ? m.groupOf(s) : 'article'; };
  const order = (i: Insight) => m.sources.findIndex((s) => s.id === i.source);
  const item = (i: Insight) => <InsightItem key={i.id} i={i} on={focus === i.id} withTargets={withTargets} inSource={inSource} target={target} link={target ? m.links.from(i.id).find((l) => l.to === target) : undefined} onRemove={onRemove} />;
  const ul = (is: Insight[]) => <ul className="m-0 grid list-none grid-cols-[minmax(0,1fr)] gap-3 p-0">{is.map(item)}</ul>;
  if (keepOrder) return <div className={cx('min-w-0', className)}>{ul(list)}</div>;
  return (
    <div className={cx('grid min-w-0 grid-cols-[minmax(0,1fr)]', page ? 'gap-10' : 'gap-5', className)}>
      {m.groups.filter((g) => list.some((i) => gOf(i) === g)).map((g) => {
        const is = list.filter((i) => gOf(i) === g).sort((a, b) => order(a) - order(b));
        return (
          <div key={g}>
            {!flat && (page
              ? <h2 className="mb-3 flex items-baseline gap-2 text-[16px] font-bold">{L.sourceGroup[g]}<span className="text-[12px] font-normal tabular-nums text-ink2">{L.fmt.count(is.length)}</span></h2>
              : <div className="mb-2 text-[12px] font-semibold tracking-wide text-ink2">{L.fmt.withCount(L.sourceGroup[g], is.length)}</div>)}
            {ul(is)}
          </div>
        );
      })}
    </div>
  );
}

// An insight card. The body is the main thing, so it comes first and large; whose words, where it was picked up and the kind go small below it.
// The reason, link targets, scope and what can be verified are written less prominently than the body
function InsightItem({ i, on, withTargets, inSource, target, link, onRemove }: { i: Insight; on?: boolean; withTargets?: boolean; inSource?: boolean; target?: string; link?: InsightLink; onRemove?: (id: string) => void }) {
  const { m, mode, setMode, select } = useStore();
  const s = m.sourceById.get(i.source);
  const href = s?.url;
  const label = s?.label ?? '';
  const who = i.who && i.who !== label ? (i.who.startsWith(label) ? i.who.slice(label.length).replace(/^\s*\/\s*/, '') : i.who) : '';
  const meta = [L.insightKind[i.kind], i.author === 'ai' ? null : L.author[i.author]].filter(Boolean).join(L.fmt.sep);
  const openSource = () => { if (!s) return; setMode('sources'); select(s.session ? { k: 'session', id: s.session, insight: i.id } : { k: 'source', id: s.id, insight: i.id }); };
  return (
    <li id={`in-${i.id}`} className={cx('min-w-0 rounded-xl border bg-surface px-4 py-3', on ? 'border-ink' : 'border-hair')}>
      <p className={'m-0 text-[14px] leading-[1.75] text-ink'}>{i.text}</p>
      <div className="mt-2 flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 text-[12px] leading-5 text-ink2">
        {!inSource && label && (s && mode !== 'sources'
          ? <Tip text={L.insight.openSource}><button type="button" onClick={openSource} className="max-w-full truncate hover:text-ink hover:underline hover:decoration-axis hover:underline-offset-4">{label}</button></Tip>
          : <span className="max-w-full truncate">{label}</span>)}
        {who && <span className="min-w-0 truncate">{who}</span>}
        <span className="whitespace-nowrap">{meta}</span>
        {i.author === 'ai' && <AiMark />}
        {href && !inSource && (
          <Tip text={s?.title ?? href}><a href={href} target="_blank" rel="noreferrer" className="inline-flex shrink-0 items-center gap-1 hover:text-ink">
            <ExternalLink size={12} />{L.insight.openOriginal}
          </a></Tip>
        )}
        {i.cite && <span className="whitespace-nowrap">{i.cite}</span>}
        {onRemove && <span className="ml-auto"><RemoveButton label={L.edit.removeLink} onClick={() => onRemove(i.id)} /></span>}
      </div>
      {__EDIT__ && target ? <InsightReason insight={i.id} target={target} now={link?.reason} ai={link?.by === 'ai'} /> : link?.reason && <ReasonLine reason={link.reason} ai={link.by === 'ai'} />}
      {i.scope && <p className="mt-2 border-l-2 border-hair pl-3 text-[12px] leading-[1.7] text-ink2">{L.insight.scopeLine(i.scope)}</p>}
      {i.verify && (
        <p className="mt-2 border-l-2 border-hair pl-3 text-[12px] leading-[1.7] text-ink2">{L.insight.verifyLine(i.verify)}</p>
      )}
      {withTargets && <InsightTargets i={i} />}
      {/* With the targets listed above, edit mode adds × to each there and only the field to add one here, so no target shows twice */}
      {__EDIT__ && <InsightTags id={i.id} targets={m.links.from(i.id).map(refOf)} chips={!withTargets} />}
    </li>
  );
}

// What an insight supports (link targets). One row per target model, with the heading from the model (ADR-0034). The reason shows on hover
function InsightTargets({ i }: { i: Insight }) {
  const { m, select } = useStore();
  const edit = useEdit();
  const rows = INSIGHT_TO.map((to) => [to, m.links.from(i.id, to)] as const).filter(([, ls]) => ls.length);
  if (!rows.length) return null;
  const name = (id: string) => m.goalById.get(id)?.name ?? m.problems.get(id)?.p.name ?? m.approachById.get(id)?.name ?? m.actionById.get(id)?.name ?? m.questionById.get(id)?.name ?? '';
  // A link to one end condition shows the condition, not the name of its goal or approach (ADR-0093)
  const endText = (id: string, n: number) => (m.goalById.get(id)?.ends ?? m.approachById.get(id)?.ends)?.find((c) => c.n === n)?.text ?? '';
  const label = (l: { to: string; end?: number }) => (l.end ? endText(l.to, l.end) : name(l.to));
  const kOf = { Goal: 'goal', Problem: 'problem', Approach: 'approach', Action: 'action', Question: 'question' } as const;
  return (
    <div className="mt-3 grid grid-cols-[max-content_minmax(0,1fr)] items-baseline gap-x-4 gap-y-1.5 border-t border-hair pt-3">
      {rows.map(([to, ls]) => (
        <div key={to} className="contents">
          <span className="text-[12px] text-ink2">{L.insightFrom[to]}</span>
          <div className="flex min-w-0 flex-wrap items-center gap-x-4 gap-y-1.5" aria-label={L.insightFrom[to]}>
          {ls.map((l) => { const r = m.problems.get(l.to); return (
            <Tip key={refOf(l)} text={l.reason ?? label(l)}><button type="button" onClick={() => select(to === 'Problem' || to === 'Action' ? { k: kOf[to], id: l.to, insight: i.id } : { k: kOf[to], id: l.to })} className="inline-flex max-w-full items-center gap-1.5 text-left text-[12px] text-ink2 hover:text-ink hover:underline hover:decoration-axis hover:underline-offset-4">
              {r ? <CodePill code={l.to} ci={r.ci} /> : <IdPill code={refOf(l)} />}<span className="truncate">{label(l)}</span>
            </button></Tip>
          ); }).map((b, k) => (edit ? <span key={k} className="inline-flex max-w-full items-center">{b}<RemoveButton label={L.edit.untag(refOf(ls[k]))} onClick={() => void edit.run(['untag', i.id, refOf(ls[k])])} /></span> : b))}
          </div>
        </div>
      ))}
    </div>
  );
}

// A link to any item by its ID. An ID that no longer exists (an item it came from that was merged or removed) shows as a plain ID
export function ItemLink({ id }: { id: string }) {
  const { m, select } = useStore();
  if (m.goalById.has(id)) return <GLink id={id} />;
  if (m.approachById.has(id)) return <ApLink id={id} />;
  if (m.problems.has(id)) return <PLink id={id} />;
  const a = m.actionById.get(id);
  const q = isQuestionId(id) ? m.questionById.get(id) : undefined;
  if (a || q) {
    return (
      <button type="button" onClick={() => select(a ? { k: 'action', id } : { k: 'question', id })} className="inline-flex max-w-full items-baseline gap-2 text-left hover:underline hover:decoration-axis hover:underline-offset-4">
        <IdPill code={id} className="relative -top-px" /><span className="min-w-0">{(a ?? q)!.name}</span>
      </button>
    );
  }
  return <span className="inline-flex items-baseline gap-2 text-ink2"><IdPill code={id} className="relative -top-px" /><span>{L.lineage.gone}</span></span>;
}
