// 編集モードの部品。詳細の欄の表示の上に置き、表示からそのまま直す（ADR-0039）。編集モードでないときは表示だけを描くか、何も描かない。
// 本文の節は画面では直さず、「ファイルを開く」でデータフォルダのファイルを OS の既定のエディタで開く。

import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { ChevronDown, ExternalLink, Pencil, Plus, X } from 'lucide-react';
import { useEdit } from '../edit';
import { useStore } from '../state';
import { L } from '../model/i18n';
import { AiMark, cx, REASON_LINE, ReasonLine } from './ui';
import { levelOf } from '../../schema/tree';
import { PROBLEM_STATUS, type ProblemStatus } from '../../schema/vocab';

const SELECT = 'h-7 min-w-0 max-w-full rounded-lg border border-hair bg-surface px-2 text-[12px] text-ink hover:border-axis disabled:opacity-50';
const INPUT = 'h-7 min-w-0 flex-1 rounded-lg border border-hair bg-surface px-2 text-[12px] text-ink placeholder:text-ink2';

export function Select<T extends string>({ value, options, onChange, label, placeholder, className }: { value: T | ''; options: [T, string][]; onChange: (v: T) => void; label: string; placeholder?: string; className?: string }) {
  const e = useEdit();
  return (
    <select aria-label={label} title={label} value={value} disabled={e?.busy} onChange={(ev) => ev.target.value && onChange(ev.target.value as T)} className={cx(SELECT, className)}>
      {placeholder !== undefined && <option value="">{placeholder}</option>}
      {options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
    </select>
  );
}

// 外すボタン。編集モードでだけ出す
export function RemoveButton({ label, onClick }: { label: string; onClick: () => void }) {
  const e = useEdit();
  if (!e) return null;
  return (
    <button type="button" title={label} aria-label={label} disabled={e.busy} onClick={onClick} className="ml-1 inline-grid size-5 shrink-0 place-items-center rounded-md text-ink2 hover:bg-sunken hover:text-ink disabled:opacity-50">
      <X size={12} strokeWidth={2.5} />
    </button>
  );
}

// つながりを足す欄。つなぐ先・種類・理由を選んで足す
export function LinkAdder({ label, options, kinds, onAdd }: { label: string; options: [string, string][]; kinds: [string, string][]; onAdd: (other: string, kind: string, reason: string) => Promise<boolean> }) {
  const e = useEdit();
  const [open, setOpen] = useState(false);
  const [other, setOther] = useState('');
  const [kind, setKind] = useState(kinds[0][0]);
  const [reason, setReason] = useState('');
  if (!e) return null;
  if (!open) {
    return (
      <button type="button" onClick={() => setOpen(true)} className="mt-2 inline-flex h-7 items-center gap-1 rounded-lg border border-dashed border-axis px-2 text-[12px] text-ink2 hover:text-ink">
        <Plus size={12} />{label}
      </button>
    );
  }
  const submit = async () => {
    if (!other || !reason.trim()) return;
    if (await onAdd(other, kind, reason.trim())) { setOpen(false); setOther(''); setReason(''); }
  };
  return (
    <div className="mt-2 grid gap-2 rounded-xl border border-dashed border-axis p-3">
      <Select label={L.edit.linkTo} value={other} options={options} onChange={setOther} placeholder={L.edit.linkToPick} className="w-full" />
      <div className="flex gap-2">
        <Select label={L.edit.kind} value={kind} options={kinds} onChange={setKind} />
        <input value={reason} onChange={(ev) => setReason(ev.target.value)} onKeyDown={(ev) => { if (ev.key === 'Enter') void submit(); }} placeholder={L.edit.reasonPlaceholder} aria-label={L.edit.reason} className={INPUT} />
        <button type="button" disabled={e.busy || !other || !reason.trim()} onClick={() => void submit()} className="h-7 rounded-lg border border-ink px-3 text-[12px] font-semibold text-ink disabled:opacity-40">{L.edit.add}</button>
        <button type="button" onClick={() => setOpen(false)} className="h-7 rounded-lg px-2 text-[12px] text-ink2 hover:text-ink">{L.edit.cancel}</button>
      </div>
    </div>
  );
}

// 課題の「前にある課題」を足す（前後のつながりは後の課題の側に書く）
export function ProblemLinkAdder({ id }: { id: string }) {
  const e = useEdit();
  const { m } = useStore();
  if (!e) return null;
  const options: [string, string][] = m.order.filter((r) => r.p.id !== id).map((r) => [r.p.id, `${r.p.id} ${r.p.name}`]);
  return <LinkAdder label={L.edit.addUp} options={options} kinds={Object.entries(L.linkKind)} onAdd={(other, kind, reason) => e.run(['link', '--from', other, '--to', id, `--kind=${kind}`, `--reason=${reason}`])} />;
}

// あわせて進む課題を足す
export function AlsoAdder({ id }: { id: string }) {
  const e = useEdit();
  const { m } = useStore();
  const a = m.actionById.get(id);
  if (!e || !a) return null;
  const has = new Set([m.problemOf(a), ...(a.also ?? [])]);
  return (
    <Select label={L.edit.addAlso} value="" placeholder={L.edit.addAlsoPlaceholder} options={m.order.filter((r) => !has.has(r.p.id)).map((r) => [r.p.id, `${r.p.id} ${r.p.name}`])} onChange={(v) => void e.run(['action', 'set', id, 'also', v, '--add'])} />
  );
}

// アクションの「前に要るアクション」を足す
export function ActionLinkAdder({ id }: { id: string }) {
  const e = useEdit();
  const { m } = useStore();
  if (!e) return null;
  const options: [string, string][] = m.d.actions.filter((x) => x.id !== id).map((x) => [x.id, `${x.id} ${x.name}`]);
  return <LinkAdder label={L.edit.addNeeds} options={options} kinds={Object.entries(L.actionLinkKind)} onAdd={(other, kind, reason) => e.run(['link', '--from', other, '--to', id, `--kind=${kind}`, `--reason=${reason}`])} />;
}

// 知見を課題に結ぶ・外す
// 知見の結ぶ先（ADR-0034）。どのモデルの行き先も外せる。足すのは課題だけ（ほかの行き先と理由は CLI の tag で結ぶ）
export function InsightTags({ id, targets }: { id: string; targets: string[] }) {
  const e = useEdit();
  const { m } = useStore();
  if (!e) return null;
  const has = new Set(targets);
  return (
    <div className="mt-2 flex flex-wrap items-center gap-1.5 border-t border-dashed border-axis pt-2">
      <span className="text-[12px] text-ink2">{L.edit.tagged}</span>
      {targets.map((p) => (
        <span key={p} className="inline-flex h-6 items-center rounded-md border border-hair pl-1.5 text-[12px] tabular-nums">
          {p}<RemoveButton label={L.edit.untag(p)} onClick={() => void e.run(['untag', id, p])} />
        </span>
      ))}
      <Select label={L.edit.tag} value="" placeholder={L.edit.tagPlaceholder} options={m.order.filter((r) => !has.has(r.p.id)).map((r) => [r.p.id, `${r.p.id} ${r.p.name}`])} onChange={(v) => void e.run(['tag', id, v])} />
    </div>
  );
}

// その場で書き直す欄（ADR-0038・ADR-0039）。押す前の表示と同じ位置・同じ文字の形のまま欄になる。ボタンは置かず、
// Enter で書き、Esc でやめ、欄の外へ移ると書く。空のときと、変えなかったとき（force でなければ）は書かない。
// className は押す前の表示と同じものを渡す。prefix と after は欄の前後にそのまま残すもの（「理由:」の前置き、AI の印）
export function InlineText({ value, onSave, onClose, label, className, prefix, after, force }: { value: string; onSave: (next: string) => Promise<boolean>; onClose: () => void; label: string; className?: string; prefix?: ReactNode; after?: ReactNode; force?: boolean }) {
  const e = useEdit();
  const [text, setText] = useState(value);
  const ref = useRef<HTMLTextAreaElement>(null);
  const done = useRef(false); // Enter・Esc で済ませたあとの blur で、もう一度書かない
  // 中身に合わせて高さを変え、押す前と同じ高さで書き始める
  useLayoutEffect(() => { const t = ref.current; if (t) { t.style.height = '0'; t.style.height = `${t.scrollHeight}px`; } }, [text]);
  const finish = async (write: boolean) => {
    if (done.current) return;
    done.current = true;
    const next = text.trim();
    if (!write || !next || (next === value && !force)) { onClose(); return; }
    if (await onSave(next)) onClose();
    else { done.current = false; ref.current?.focus(); }
  };
  return (
    <label className={cx(className, 'flex items-start rounded-md bg-sunken')}>
      {prefix && <span className="shrink-0 whitespace-pre">{prefix}</span>}
      <textarea
        ref={ref}
        autoFocus
        rows={1}
        value={text}
        disabled={e?.busy}
        aria-label={label}
        placeholder={label}
        onFocus={(ev) => { const t = ev.currentTarget; t.setSelectionRange(t.value.length, t.value.length); }}
        onChange={(ev) => setText(ev.target.value)}
        onKeyDown={(ev) => {
          if (ev.key === 'Escape') { ev.preventDefault(); ev.stopPropagation(); void finish(false); }
          if (ev.key === 'Enter' && !ev.nativeEvent.isComposing) { ev.preventDefault(); void finish(true); }
        }}
        onBlur={() => void finish(true)}
        className="min-w-0 flex-1 resize-none overflow-hidden bg-transparent p-0 text-inherit outline-none [font:inherit] placeholder:font-normal placeholder:text-ink2"
      />
      {after}
    </label>
  );
}

// 題（名前）。編集モードでは押すとその場で書き直す。本人が書いた課題・アクションの名前も、本人が直すので --force で流す
export function EditableTitle({ id, name, className }: { id: string; name: string; className: string }) {
  const e = useEdit();
  const [open, setOpen] = useState(false);
  if (!e) return <h2 className={className}>{name}</h2>;
  if (open) return <h2 className={cx(className, 'font-bold')}><InlineText value={name} label={L.edit.rename} onClose={() => setOpen(false)} onSave={(next) => e.run([levelOf(id) ?? 'action', 'rename', id, next, '--force'])} /></h2>;
  return (
    <h2 className={className}>
      <button type="button" title={L.edit.rename} onClick={() => setOpen(true)} className="w-full rounded-md text-left [font:inherit] hover:bg-sunken focus-visible:bg-sunken">{name}</button>
    </h2>
  );
}

// 表示のバッジや値を、そのまま選択の入口にする。押すとその位置で選択肢が開く。編集モードでないときは表示だけ。
// 見え方は表示と変えず、寄せたときに地の色を濃くするだけにする。caret は、表示に値がなく入口が見えないところ（リンクの横など）にだけ付ける
export function Pick<T extends string>({ label, value, options, onChange, children, caret }: { label: string; value: T; options: [T, string, boolean?][]; onChange: (v: T) => void; children: ReactNode; caret?: boolean }) {
  const e = useEdit();
  if (!e) return <>{children}</>;
  return (
    <span title={L.edit.change(label)} className="relative inline-flex max-w-full cursor-pointer items-center rounded-md hover:bg-sunken hover:shadow-[0_0_0_3px_var(--sunken)] has-[:focus-visible]:shadow-[0_0_0_2px_var(--ink)]">
      {children}
      {caret && <ChevronDown size={14} className="shrink-0 text-ink2" aria-hidden />}
      <select aria-label={L.edit.change(label)} value={value} disabled={e.busy} onChange={(ev) => { if (ev.target.value !== value) onChange(ev.target.value as T); }} className="absolute inset-0 size-full cursor-pointer appearance-none opacity-0">
        {options.map(([v, t, off]) => <option key={v} value={v} disabled={off}>{t}</option>)}
      </select>
    </span>
  );
}

// 課題の状態（ADR-0039）。作った時点で向き合っている課題なので、選ぶのではなく、閉じる操作と戻す操作を並べる
export function ProblemStatusPick({ id, status, children }: { id: string; status: ProblemStatus; children: ReactNode }) {
  const e = useEdit();
  const ops = PROBLEM_STATUS.filter((s) => s !== status).map((s): [ProblemStatus, string] => [s, L.edit.problemOps[s]]);
  return (
    <Pick<ProblemStatus> label={L.edit.status} value={status} options={[[status, L.edit.now(L.problemStatus[status]), true], ...ops]} onChange={(v) => void e?.run(['problem', 'set', id, 'status', v === 'open' ? '' : v])}>
      {children}
    </Pick>
  );
}

// データフォルダのファイルを開く。詳細の欄の上の行の右端に、印だけで置く（語は指先を寄せると出す）
export function OpenFile({ id }: { id: string }) {
  const e = useEdit();
  const file = e?.file(id);
  if (!e?.open || !file) return null;
  return (
    <button type="button" title={`${L.edit.openFile}\n${file}`} aria-label={L.edit.openFile} onClick={() => e.open?.(id)} className="ml-auto inline-grid size-6 place-items-center rounded-md text-ink2 hover:bg-sunken hover:text-ink">
      <ExternalLink size={14} aria-hidden />
    </button>
  );
}

// 知見のつながりの理由を書く・直す欄（ADR-0038）。理由を書くと、その知見はその項目の手がかりになる。
// 書いてある理由は、行そのものを押すとその場で書き直す。理由がなければ「理由を書く」を出す。
// --by を付けずに書くので、AI が書いた理由も、ここで書けば（そのままでも）本人の理由になる
export function InsightReason({ insight, target, now, ai }: { insight: string; target: string; now?: string; ai?: boolean }) {
  const e = useEdit();
  const [open, setOpen] = useState(false);
  if (!e) return now ? <ReasonLine reason={now} ai={ai} /> : null;
  if (open) {
    return (
      <InlineText
        value={now ?? ''}
        force={ai}
        label={L.edit.reasonFor}
        className={cx(REASON_LINE, 'rounded-l-none border-ink')}
        prefix={L.insight.reasonLine('')}
        after={ai && <AiMark className="ml-1.5 mt-[3px]" />}
        onClose={() => setOpen(false)}
        onSave={(next) => e.run(['tag', insight, target, `--reason=${next}`])}
      />
    );
  }
  if (now) return <ReasonLine reason={now} ai={ai} onEdit={() => setOpen(true)} />;
  return (
    <button type="button" onClick={() => setOpen(true)} className="mt-1 inline-flex h-6 items-center gap-1 rounded-md px-1.5 text-[12px] text-ink2 hover:bg-sunken hover:text-ink">
      <Pencil size={12} aria-hidden />{L.edit.writeReason}
    </button>
  );
}

// 書き戻した結果の知らせ。画面の下に数秒だけ出す
export function EditToast() {
  const e = useEdit();
  const msg = e?.message;
  useEffect(() => {
    if (!msg?.ok) return;
    const t = window.setTimeout(() => e?.clear(), 2500);
    return () => window.clearTimeout(t);
  }, [msg]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!e || !msg) return null;
  return (
    <div role="status" className={cx('fixed bottom-6 left-1/2 z-30 flex max-w-[720px] -translate-x-1/2 items-start gap-2 rounded-xl border px-4 py-2.5 text-[14px] shadow-[0_8px_24px_var(--ring)]', msg.ok ? 'border-hair bg-surface text-ink' : 'border-ink bg-surface text-ink')}>
      <span className="min-w-0">{msg.text}</span>
      <button type="button" aria-label={L.common.close} onClick={e.clear} className="shrink-0 text-ink2 hover:text-ink"><X size={14} /></button>
    </div>
  );
}

export function EditBadge() {
  const e = useEdit();
  if (!e) return null;
  return <span className="rounded-full border border-ink px-2.5 text-[12px] leading-5 text-ink">{L.edit.mode}{e.busy ? L.edit.busy : ''}</span>;
}
