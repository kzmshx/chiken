// アクションの詳細。詳細の欄に出し、左のアクションの一覧は残す。
// 決まった形の Markdown（確かめること・終わりの条件・効きそうな理由・前提・手順・構成図）を描き、
// 根拠の知見とほかのアクションとのつながりを添える。詳細のあるアクションはノートの本文を使い、なければ見出しの項目から組み立てる。

import { useStore } from '../../state';
import { ACTION_KIND, ACTION_LINK, ORIGIN_LABEL } from '../../model/map';
import type { Action, Insight } from '../../types';
import { Markdown } from '../Markdown';
import { InsightList, PLink } from '../blocks';
import { AiMark, Badge, SectionTitle, StatusBadge } from '../ui';
import { dayOf } from '../../model/source';
import { ActionEditBar, ActionLinkAdder, AlsoAdder, RemoveButton } from '../EditControls';
import { useEdit } from '../../edit';

export function actionMarkdown(a: Action): string {
  if (a.doc) return a.doc;
  const out: string[] = [];
  const sec = (h: string, body?: string | string[], ordered = false) => {
    if (!body || (Array.isArray(body) && !body.length)) return;
    out.push(`## ${h}`, '', Array.isArray(body) ? body.map((t, i) => `${ordered ? `${i + 1}.` : '-'} ${t}`).join('\n') : body, '');
  };
  sec('確かめること', a.check);
  sec('終わりの条件', a.done);
  sec('効きそうな理由', a.why);
  return out.join('\n');
}

// データフォルダの [[パス|名前]] は、名前だけにする（地図はエディタがなくても読めるようにする）
function wikiLinks(md: string): string {
  return md.replace(/\[\[([^\]|]+)(?:\|([^\]]+))?\]\]/g, (_m, target: string, label?: string) => label ?? target.split('/').pop() ?? target);
}

export function ActionPanel({ a }: { a: Action }) {
  const { m, select, setMode } = useStore();
  const edit = useEdit();
  const ol = ORIGIN_LABEL;
  const basis = (a.basis ?? []).map((id) => m.insightById.get(id)).filter((x): x is Insight => !!x);
  const links = m.actionLinksOf(a.id);
  const results = m.resultsOf(a.id);
  const linkText = (l: (typeof links)[number]) => (l.kind === 'alt' ? 'どちらか' : l.from === a.id ? 'この後に続く' : 'この前に要る');
  return (
    <>
      <div className="mb-2 flex flex-wrap items-center gap-2">
        <span className="text-[12px] font-semibold tabular-nums text-ink2">{a.id}</span>
        <Badge strong={a.kind === 'change'}>{ACTION_KIND[a.kind]}</Badge>
        <StatusBadge status={a.status} />
        {a.origin === 'ai' ? <AiMark withLabel /> : <Badge>{ol[a.origin]}</Badge>}
        {a.groups?.map((g) => <Badge key={g} dashed>{g}</Badge>)}
      </div>
      <h2 className="mb-4 text-[20px] font-bold leading-snug [text-wrap:balance] [word-break:auto-phrase]">{a.name}</h2>
      {__EDIT__ && <ActionEditBar id={a.id} />}
      <dl className="m-0 grid grid-cols-[minmax(0,1fr)] gap-y-1 rounded-xl bg-sunken px-4 py-3 [&>dd]:mb-2 [&>dd:last-child]:mb-0">
        <dt className="text-[12px] font-semibold text-ink2">主な課題</dt>
        <dd className="m-0"><PLink id={a.problem} /></dd>
        {a.also?.length || edit ? (
          <>
            <dt className="text-[12px] font-semibold text-ink2">あわせて進む課題</dt>
            <dd className="m-0 grid gap-1">
              {(a.also ?? []).map((id) => <span key={id} className="inline-flex max-w-full items-start"><PLink id={id} /><RemoveButton label="あわせて進む課題から外す" onClick={() => void edit?.run('set', a.id, 'also', (a.also ?? []).filter((x) => x !== id))} /></span>)}
              {__EDIT__ && <span><AlsoAdder id={a.id} /></span>}
            </dd>
          </>
        ) : null}
      </dl>
      <div className="mt-6"><Markdown src={wikiLinks(actionMarkdown(a))} compact /></div>
      {(links.length > 0 || edit) && (
        <>
          <SectionTitle>ほかのアクションとのつながり</SectionTitle>
          <ul className="m-0 grid list-none gap-2 p-0">
            {links.map((l, i) => {
              const other = m.actionById.get(l.from === a.id ? l.to : l.from);
              if (!other) return null;
              return (
                <li key={i} className="rounded-xl border border-hair px-4 py-3">
                  <button type="button" onClick={() => select({ k: 'action', id: other.id })} className="text-left hover:underline hover:decoration-axis hover:underline-offset-4">
                    <Badge dashed={l.kind === 'alt'}>{linkText(l)}</Badge> <span className="font-semibold">{other.name}</span>
                  </button>
                  <RemoveButton label="このつながりを外す" onClick={() => void edit?.run('link', l.to, l.from, null)} />
                  <p className="mt-1 text-[12px] leading-[1.7] text-ink2">{ACTION_LINK[l.kind]}: {l.reason}</p>
                </li>
              );
            })}
          </ul>
          {__EDIT__ && <ActionLinkAdder id={a.id} />}
        </>
      )}
      {results.length > 0 && (
        <>
          <SectionTitle>結果</SectionTitle>
          <div className="grid gap-4">
            {results.map((r) => (
              <div key={r.id}>
                <button type="button" onClick={() => { setMode('sources'); select({ k: 'source', id: r.id }); }} className="mb-2 flex w-full items-baseline gap-3 text-left hover:underline hover:decoration-axis hover:underline-offset-4">
                  {dayOf(r) && <span className="shrink-0 text-[12px] tabular-nums text-ink2">{dayOf(r)}</span>}
                  <span className="min-w-0 text-[14px] font-semibold">{r.title ?? r.label}</span>
                </button>
                {m.insightsFrom(r.id).length ? <InsightList list={m.insightsFrom(r.id)} flat withProblems inSource /> : <p className="text-[14px] text-ink2">分かったこと（知見）はまだない。</p>}
              </div>
            ))}
          </div>
        </>
      )}
      <SectionTitle>根拠の知見（{basis.length}）</SectionTitle>
      <InsightList list={basis} onRemove={edit ? (id) => void edit.run('set', a.id, 'basis', (a.basis ?? []).filter((x) => x !== id)) : undefined} />
    </>
  );
}
