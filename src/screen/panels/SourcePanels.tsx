// Details around sources. The source-problem pair (insights that help that problem) and the source detail (sessions have the same form)

import { useEffect, useState } from 'react';
import { ExternalLink } from 'lucide-react';
import { useStore } from '../state/state';
import { Bullets, Fold, InsightList, PLink } from '../blocks/blocks';
import { Lightbox } from '../blocks/Lightbox';
import { AiMark, Badge, CodePill, cx, IdPill, SectionTitle } from '../parts/ui';
import { VocabTag } from '../blocks/VocabIcon';
import { EditableText, GroupsPick, InsightTags, Pick, RolePick } from '../edit/EditControls';
import { useEdit } from '../edit/edit';
import { dayOf, mediumOf } from '../data/source';
import { L } from '../data/i18n';
import type { Insight } from '../../domain/types';
import type { Author, InsightKind, Taken } from '../../domain/fixed-values';
import { refOf } from '../../domain/insight-links';
import { PanelHead, Title } from './parts';
import { Markdown } from './Markdown';
import type { Model } from '../data/map';
import { Tip } from '../controls/controls';

// [[src:<source ID>|name]] in the body (links resolved on read) becomes a link to that source if it is still in the map, otherwise just the name.
// Other [[path|name]] become just the name (so the map reads without an editor). Embeds (![[…]]) are left for Markdown, which drops them
function bodyMarkdown(md: string, m: Model): string {
  return md.replace(/(?<!!)\[\[([^\]|]+)(?:\|([^\]]+))?\]\]/g, (_x, t: string, l?: string) => {
    if (t.startsWith('src:')) {
      const id = t.slice(4);
      const o = m.sourceById.get(id);
      const name = l ?? o?.title ?? o?.label ?? id;
      return o ? `[${name}](#sources:${encodeURIComponent(id)})` : name;
    }
    return l ?? t.split('/').pop() ?? t;
  });
}

// Source links (ADR-0018). What it refers to, what refers to it, and the same topic, in both directions
function SourceLinks({ id }: { id: string }) {
  const { m, select } = useStore();
  const ls = m.sourceLinksOf(id);
  if (!ls.length) return null;
  const groups: [string, typeof ls, (l: (typeof ls)[number]) => string][] = [
    [L.source.refers, ls.filter((l) => l.kind === 'refer' && l.from === id), (l) => l.to],
    [L.source.referredBy, ls.filter((l) => l.kind === 'refer' && l.to === id), (l) => l.from],
    [L.source.same, ls.filter((l) => l.kind === 'same'), (l) => (l.from === id ? l.to : l.from)],
  ];
  return (
    <>
      {groups.filter(([, xs]) => xs.length).map(([title, xs, other]) => (
        <div key={title}>
          <div className="mb-2 mt-3 text-[12px] font-semibold text-ink2 first:mt-0">{L.fmt.withCount(title, xs.length)}</div>
          <ul className="m-0 grid list-none gap-2 p-0">
            {xs.map((l) => {
              const o = m.sourceById.get(other(l));
              if (!o) return null;
              return (
                <li key={`${l.from}-${l.to}-${l.kind}`}>
                  <button type="button" onClick={() => select(o.session ? { k: 'session', id: o.session } : { k: 'source', id: o.id })} className="grid w-full gap-0.5 rounded-xl border border-hair px-4 py-2.5 text-left hover:border-axis">
                    <span className="flex min-w-0 items-center gap-2 text-[12px] text-ink2"><VocabTag e={mediumOf(m.d.vocab, o.medium)} />{dayOf(o) && <span className="tabular-nums">{dayOf(o)}</span>}</span>
                    <span className="text-[14px] font-semibold leading-[1.6]">{(o.session ? m.sessions.get(o.session)?.title : undefined) ?? o.title ?? o.label}</span>
                    {l.reason && <span className="text-[12px] leading-[1.7] text-ink2">{l.reason}</span>}
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </>
  );
}

export function CellPanel({ src, pid }: { src: string; pid: string }) {
  const { m } = useStore();
  const s = m.sourceById.get(src);
  const is = m.insightsAt(src, pid);
  const sess = s?.session ? m.sessions.get(s.session) : null;
  return (
    <>
      <div className="mb-1 text-[12px] text-ink2">{s ? L.sourceGroup[m.groupOf(s)] : ''}</div>
      <Title>{s?.label}{(sess?.title ?? s?.title) ? <span className="mt-1 block text-[14px] font-normal text-ink2">{sess?.title ?? s?.title}</span> : null}</Title>
      <div className="mb-2"><PLink id={pid} /></div>
      <SectionTitle>{L.fmt.withCount(L.source.cellInsights, is.length)}</SectionTitle>
      <InsightList list={is} flat inSource />
    </>
  );
}

// One insight in the source detail. It is the core of the map, so the body is 15px; kind, whose words and problems go in one line.
// What can be verified opens only on press. hide avoids repeating the problem number when filtering by that problem
function InputInsight({ i, hide, on }: { i: Insight; hide?: string; on?: boolean }) {
  const { m, select } = useStore();
  const edit = useEdit();
  const [open, setOpen] = useState(false);
  const by = i.author === 'self' ? L.author.self : i.who ?? '';
  return (
    <li id={`in-${i.id}`} className={cx('border-b border-hair py-3.5 last:border-b-0', on && '-mx-3 rounded-lg border-transparent bg-sunken px-3')}>
      <EditableText value={i.text} label={L.edit.insightText} block onSave={(v) => edit ? edit.run(['insight', 'set', i.id, 'text', v]) : Promise.resolve(false)}><p className="m-0 text-[15px] leading-[1.8]">{i.text}</p></EditableText>
      <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-[12px] leading-5 text-ink2">
        <span>
          <Pick<InsightKind> label={L.edit.kind} value={i.kind} options={Object.entries(L.insightKind) as [InsightKind, string][]} onChange={(v) => void edit?.run(['insight', 'set', i.id, 'kind', v])}>{L.insightKind[i.kind]}</Pick>
          {(edit || by) && L.fmt.sep}
          {edit ? (
            <Pick<Author> label={L.edit.author} value={i.author} options={Object.entries(L.author) as [Author, string][]} onChange={(v) => void edit.run(['insight', 'set', i.id, 'author', v])}>{by || L.author[i.author]}</Pick>
          ) : by}
        </span>
        {i.author === 'ai' && <AiMark />}
        <GroupsPick id={i.id} kind="insight" groups={i.groups} />
        {m.links.from(i.id).filter((l) => l.to !== hide).map((l) => {
          const r = m.problems.get(l.to);
          if (r) return <Tip key={l.to} text={`${L.insightFrom.Problem}: ${r.p.name}`}><button type="button" onClick={() => select({ k: 'problem', id: l.to, insight: i.id })}><CodePill code={l.to} ci={r.ci} /></button></Tip>;
          const x = l.toEntity === 'Goal' ? m.goalById.get(l.to) : l.toEntity === 'Approach' ? m.approachById.get(l.to) : l.toEntity === 'Question' ? m.questionById.get(l.to) : m.actionById.get(l.to);
          if (!x) return null;
          const sel = l.toEntity === 'Goal' ? { k: 'goal' as const, id: l.to } : l.toEntity === 'Approach' ? { k: 'approach' as const, id: l.to } : l.toEntity === 'Question' ? { k: 'question' as const, id: l.to } : { k: 'action' as const, id: l.to, insight: i.id };
          // A link to one end condition (ADR-0093) shows as G04#3 with the condition on hover
          const end = l.end ? (x as { ends?: { n: number; text: string }[] }).ends?.find((c) => c.n === l.end)?.text : undefined;
          return <Tip key={refOf(l)} text={end ? `${refOf(l)}: ${end}` : `${L.insightFrom[l.toEntity]}: ${x.name}`}><button type="button" onClick={() => select(sel)}><IdPill code={refOf(l)} /></button></Tip>;
        })}
        {i.verify && <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className="ml-auto underline decoration-axis underline-offset-4 hover:text-ink">{open ? L.common.close : L.insight.verify}</button>}
      </div>
      {(open || (edit && !i.verify)) && (
        <div className="mt-2 border-l-2 border-hair pl-3 text-[12px] leading-[1.7] text-ink2">
          <EditableText value={i.verify} label={L.insight.verify} block onSave={(v) => edit ? edit.run(['insight', 'set', i.id, 'verify', v]) : Promise.resolve(false)}><p className="m-0">{i.verify}</p></EditableText>
        </div>
      )}
      {__EDIT__ && <InsightTags id={i.id} targets={m.links.from(i.id).map(refOf)} />}
    </li>
  );
}

// Source detail (sessions have the same form). A source with a body centers on the body (its note),
// switched with "Note" and "Insights" tabs (ADR-0021). Coming from an insight opens the insights tab and highlights it.
// A source without a body lists the summary (what it is about), takeaways and insights as sections (ADR-0020).
// Impressions, venue photos and linked sources go after, as folded sections, in either case.
// The images of the material (slides, pages of a document. ADR-0054) go first, before the body, since they are the source itself
export function InputPanel({ id }: { id: string }) {
  const { m, p, setMode, select, sel } = useStore();
  const edit = useEdit();
  const focus = sel.k === 'session' || sel.k === 'source' ? sel.insight : undefined;
  const [tab, setTab] = useState<'doc' | 'ins'>(focus ? 'ins' : 'doc');
  useEffect(() => {
    // Scroll to the insight after the insights tab is drawn
    if (focus) requestAnimationFrame(() => document.getElementById(`in-${focus}`)?.scrollIntoView({ block: 'center' }));
  }, [focus]);
  const src = m.sourceById.get(id)!;
  const s = src.session ? m.sessions.get(src.session) : undefined;
  const ins = m.insightsFrom(id);
  const [pf, setPf] = useState<string | null>(null);
  const [lb, setLb] = useState<number | null>(null);
  const [lbp, setLbp] = useState<number | null>(null);
  const title = s?.title ?? src.title ?? src.label;
  const sub = s ? [s.name, s.who].filter(Boolean).join(L.fmt.gap) : src.title && src.label !== src.title ? src.label : '';
  const coll = p.collections.find((b) => b.id === src.collection);
  const group = m.groupOf(src);
  const links = [...(src.url ? [{ label: L.source.original, url: src.url }] : []), ...(s?.slides ?? src.links ?? []).map((x) => ({ label: x.host || L.source.slides, url: x.url }))];
  const sum = s?.sum ?? src.sum;
  const points = s?.points ?? src.points;
  const photos = s?.photos ?? [];
  const pictures = src.pictures ?? [];
  const counts = m.order.map((r) => ({ r, n: ins.filter((i) => m.links.targets(i.id, 'Problem').includes(r.p.id)).length })).filter((x) => x.n > 0);
  const shown = pf ? ins.filter((i) => m.links.targets(i.id, 'Problem').includes(pf)) : ins;
  const action = src.action ? m.actionById.get(src.action) : undefined;
  const body = src.body ? bodyMarkdown(src.body, m) : undefined;
  // The company is the name of a session, or the label of a source when it differs from the title (read.ts)
  const org = s ? s.name : src.title && src.label !== src.title ? src.label : undefined;
  const setSrc = (field: string, v: string) => edit ? edit.run(['source', 'set', src.id, field, v]) : Promise.resolve(false);
  // Links to sources in the body switch the details without reloading the page
  const openLink = (e: React.MouseEvent) => {
    const a = (e.target as HTMLElement).closest('a');
    const h = a?.getAttribute('href');
    if (!h?.startsWith('#sources:')) return;
    e.preventDefault();
    const to = m.sourceById.get(decodeURIComponent(h.slice(9)));
    if (to) select(to.session ? { k: 'session', id: to.session } : { k: 'source', id: to.id });
  };
  const insightsBody = (
    <>
        {counts.length > 1 && (
          <div className="mb-1">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="mr-1 text-[12px] text-ink2">{L.source.byProblem}</span>
              {counts.map(({ r, n }) => (
                <Tip key={r.p.id} text={r.p.name}><button type="button" aria-pressed={pf === r.p.id} onClick={() => setPf(pf === r.p.id ? null : r.p.id)} className={cx('inline-flex h-7 items-center gap-1.5 rounded-lg border pl-1 pr-2 text-[12px] tabular-nums transition-colors', pf === r.p.id ? 'border-ink bg-sunken' : 'border-hair hover:border-axis')}>
                  <CodePill code={r.p.id} ci={r.ci} />{n}
                </button></Tip>
              ))}
            </div>
            {pf && (
              <div className="mt-2 flex items-center gap-2 rounded-lg bg-sunken px-3 py-2 text-[12px] text-ink2">
                <span className="min-w-0 flex-1">{L.source.onlyFor[0]}<b className="font-semibold text-ink">{m.problems.get(pf)?.p.name}</b>{L.source.onlyFor[1]}</span>
                <button type="button" onClick={() => setPf(null)} className="shrink-0 underline decoration-axis underline-offset-4 hover:text-ink">{L.source.showAll}</button>
              </div>
            )}
          </div>
        )}
        {ins.length ? <ul className="m-0 list-none p-0">{shown.map((i) => <InputInsight key={i.id} i={i} hide={pf ?? undefined} on={i.id === focus} />)}</ul> : <p className="m-0 text-[14px] text-ink2">{L.source.noInsights}</p>}
    </>
  );
  return (
    <>
      <PanelHead actions={links.length > 0 && links.map((l) => (
        <a key={l.url} href={l.url} target="_blank" rel="noreferrer" className="inline-flex h-6 items-center gap-1 whitespace-nowrap rounded-md border border-hair px-2 text-[12px] text-ink2 hover:border-axis hover:text-ink"><ExternalLink size={12} aria-hidden />{l.label}</a>
      ))}>
          {coll && <span>{coll.name}</span>}
          {['research', 'plan', 'record'].includes(group) ? <span>{L.sourceGroup[group]}</span> : <VocabTag e={mediumOf(m.d.vocab, src.medium)} />}
          {s ? <span className="tabular-nums">{L.fmt.dayTime(s.day, s.time)}</span> : dayOf(src) && <span className="tabular-nums">{dayOf(src)}</span>}
          {(src.taken || edit) && (
            <Pick<Taken> label={L.edit.taken} value={src.taken ?? ('' as Taken)} options={Object.entries(L.taken) as [Taken, string][]} onChange={(v) => void edit?.run(['source', 'set', src.id, 'taken', v])}>
              {src.taken ? <span>{L.taken[src.taken]}</span> : <Badge dashed>{L.edit.taken}</Badge>}
            </Pick>
          )}
          <RolePick id={src.id} role={src.role} />
          <GroupsPick id={src.id} kind="source" groups={src.groups} />
      </PanelHead>
      <h2 className="mb-1 mt-2 text-[20px] font-bold leading-snug [text-wrap:balance] [word-break:auto-phrase]">
        <EditableText value={title} label={L.edit.sourceTitle} block onSave={(v) => setSrc('title', v)}>{title}</EditableText>
      </h2>
      {sub && !edit && <p className="text-[12px] text-ink2">{sub}</p>}
      {/* In edit mode the line under the title is the company, the speaker of a session and the URL, each rewritten in place */}
      {edit && (
        <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[12px] text-ink2">
          <EditableText value={org} label={L.edit.org} onSave={(v) => setSrc('org', v)}>{org}</EditableText>
          {s && <EditableText value={s.who} label={L.edit.who} onSave={(v) => setSrc('who', v)}>{s.who}</EditableText>}
          <EditableText value={src.url} label={L.edit.url} onSave={(v) => setSrc('url', v)}><span className="break-all">{src.url}</span></EditableText>
        </p>
      )}
      {action && (
        <p className="mt-2 text-[12px] text-ink2">
          {L.source.resultOf[0]}<button type="button" onClick={() => { setMode('aboard'); select({ k: 'action', id: action.id }); }} className="underline decoration-axis underline-offset-4 hover:text-ink">{action.id} {action.name}</button>{L.source.resultOf[1]}
        </p>
      )}

      {pictures.length > 0 && (
        <Fold id="input-pictures" title={L.fmt.withCount(L.source.pictures, pictures.length)} extra={pictures.slice(0, 4).map((ph, k) => <img key={k} src={ph.t} alt="" className="h-7 w-10 rounded object-cover" />)}>
          <div className="grid grid-cols-2 gap-2">
            {pictures.map((ph, k) => (
              <Tip key={k} text={L.photo.open}><button type="button" onClick={() => setLbp(k)} className="aspect-[16/10] cursor-zoom-in overflow-hidden rounded-lg border border-hair bg-sunken hover:border-axis">
                <img src={ph.t} alt={L.photo.alt(title, k + 1)} loading="lazy" className="block size-full object-contain" />
              </button></Tip>
            ))}
          </div>
        </Fold>
      )}
      {body ? (
        <>
          <div role="tablist" aria-label={L.source.tabs} className="mt-4 flex gap-5 border-b border-hair">
            {([['doc', L.source.note, undefined], ['ins', L.noun.insights, ins.length]] as const).map(([k, l, n]) => (
              <button key={k} role="tab" type="button" aria-selected={tab === k} onClick={() => setTab(k)} className={cx('-mb-px flex items-baseline gap-1.5 border-b-2 pb-2 text-[14px] font-semibold', tab === k ? 'border-ink text-ink' : 'border-transparent text-ink2 hover:text-ink')}>
                {l}{n != null && <span className="text-[12px] font-normal tabular-nums">{n}</span>}
              </button>
            ))}
          </div>
          {tab === 'doc' ? (
            <>
              {s?.take && (
                <div className="mt-5 rounded-lg bg-sunken px-4 py-3">
                  <div className="text-[12px] font-semibold text-ink2">{L.source.take}</div>
                  <EditableText value={s.take} label={L.source.take} block onSave={(v) => setSrc('take', v)}><p className="m-0 mt-1 text-[15px] leading-[1.8]">{s.take}</p></EditableText>
                </div>
              )}
              <div className="md-main mt-5" onClick={openLink}><Markdown src={body} compact /></div>
            </>
          ) : <div className="mt-4 text-[15px] leading-[1.8]">{insightsBody}</div>}
        </>
      ) : (
        <>
          {(sum || points?.length || edit) ? (
            <Fold id="input-summary" tier="body" title={L.source.summary}><div className="text-[15px] leading-[1.8]">
              {(sum || edit) && <EditableText value={sum} label={L.source.summary} block onSave={(v) => setSrc('sum', v)}><p className="m-0">{sum}</p></EditableText>}
              {points?.length ? <div className={cx(sum && 'mt-2')}><Bullets list={points} heads /></div> : null}
            </div></Fold>
          ) : null}
          {(s?.take || edit) && <Fold id="input-take" tier="body" title={L.source.take}><EditableText value={s?.take} label={L.source.take} block onSave={(v) => setSrc('take', v)}><p className="m-0 text-[15px] leading-[1.8]">{s?.take}</p></EditableText></Fold>}
          <Fold id="input-insights" title={L.fmt.withCount(L.noun.insights, pf ? shown.length : ins.length)}><div className="text-[15px] leading-[1.8]">{insightsBody}</div></Fold>
        </>
      )}
      {photos.length > 0 && (
        <Fold id="input-photos" title={L.fmt.withCount(L.source.photos, photos.length)} initial={false} extra={photos.slice(0, 4).map((ph, k) => <img key={k} src={ph.t} alt="" className="h-7 w-10 rounded object-cover" />)}>
          <div className="grid grid-cols-3 gap-2">
            {photos.map((ph, k) => (
              <Tip key={k} text={L.photo.open}><button type="button" onClick={() => setLb(k)} className="aspect-[3/2] cursor-zoom-in overflow-hidden rounded-lg border border-hair bg-sunken hover:border-axis">
                <img src={ph.t} alt={L.photo.alt(title, k + 1)} loading="lazy" className="block size-full object-cover" />
              </button></Tip>
            ))}
          </div>
        </Fold>
      )}
      {m.sourceLinksOf(id).length > 0 && <Fold id="input-links" title={L.fmt.withCount(L.source.links, m.sourceLinksOf(id).length)} initial={false}><SourceLinks id={id} /></Fold>}
      {lbp !== null && <Lightbox list={pictures} i={lbp} title={title} onClose={() => setLbp(null)} onStep={(d) => setLbp((lbp + d + pictures.length) % pictures.length)} />}
      {lb !== null && <Lightbox list={photos} i={lb} title={title} onClose={() => setLb(null)} onStep={(d) => setLb((lb + d + photos.length) % photos.length)} />}
    </>
  );
}
