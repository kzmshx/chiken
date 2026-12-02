// 編集モードの部品。詳細の欄の中に置き、つながりと種類を付け外しする。編集モードでないときは何も描かない。
// 文章は画面では直さず、「ファイルを開く」でデータフォルダのファイルを OS の既定のエディタで開く。

import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { ExternalLink, Pencil, Plus, X } from 'lucide-react';
import { useEdit } from '../edit';
import { useStore } from '../state';
import { L } from '../model/i18n';
import { cx, ReasonLine } from './ui';
import { levelOf } from '../../schema/tree';

const SELECT = 'h-7 min-w-0 max-w-full rounded-lg border border-hair bg-surface px-2 text-[12px] text-ink hover:border-axis disabled:opacity-50';
// 選択で「外す」を表す値。select の空の値は選んでいない扱いになるため
const NONE = '-';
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

// 編集のバー。種類や領域の切り替え、名前の変更、データフォルダのファイルを開く
export function EditBar({ id, name, children }: { id: string; name: string; children?: ReactNode }) {
  const e = useEdit();
  if (!e) return null;
  const file = e.file(id);
  const rename = () => {
    const next = window.prompt(L.edit.renamePrompt, name);
    if (next && next.trim() && next.trim() !== name) void e.run([levelOf(id) ?? 'action', 'rename', id, next.trim(), '--force']);
  };
  return (
    <div className="mb-4 flex flex-wrap items-center gap-2 rounded-xl border border-dashed border-axis px-3 py-2">
      <span className="text-[12px] font-semibold text-ink2">{L.edit.label}</span>
      {children}
      <button type="button" onClick={rename} disabled={e.busy} className="inline-flex h-7 items-center gap-1 rounded-lg border border-hair px-2 text-[12px] text-ink hover:border-axis disabled:opacity-50"><Pencil size={12} />{L.edit.rename}</button>
      {file && e.open && <button type="button" title={file} onClick={() => e.open?.(id)} className="ml-auto inline-flex h-7 items-center gap-1 text-[12px] text-ink2 underline decoration-axis underline-offset-4 hover:text-ink"><ExternalLink size={12} />{L.edit.openFile}</button>}
    </div>
  );
}

// 書き込む欄の部品。Goal のページの欄と、知見のつながりの理由の欄で使う
export const FIELD = 'min-w-0 rounded-lg border border-hair bg-surface px-2 py-1.5 text-[13px] leading-[1.5] text-ink placeholder:text-ink2 hover:border-axis focus:border-ink focus:outline-none';
const BTN = 'inline-flex h-7 items-center rounded-lg px-2.5 text-[12px] disabled:opacity-50';

export function FormButtons({ ok, disabled, onCancel }: { ok: string; disabled: boolean; onCancel: () => void }) {
  return (
    <div className="flex justify-end gap-2">
      <button type="button" onClick={onCancel} className={cx(BTN, 'border border-hair text-ink2 hover:text-ink')}>{L.edit.cancel}</button>
      <button type="submit" disabled={disabled} className={cx(BTN, 'bg-ink font-semibold text-surface')}>{ok}</button>
    </div>
  );
}

// Esc でやめる。Enter（Shift なし）で送る
export const formKeys = (onCancel: () => void) => (ev: React.KeyboardEvent<HTMLElement>) => {
  if (ev.key === 'Escape') { ev.preventDefault(); onCancel(); }
  const t = ev.target;
  if (ev.key === 'Enter' && !ev.shiftKey && !ev.nativeEvent.isComposing && t instanceof HTMLTextAreaElement) { ev.preventDefault(); t.form?.requestSubmit(); }
};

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

// 課題の編集のバー
export function ProblemEditBar({ id }: { id: string }) {
  const e = useEdit();
  const { m } = useStore();
  const r = m.problems.get(id);
  if (!e || !r) return null;
  return (
    <EditBar id={id} name={r.p.name}>
      <Select label={L.edit.area} value={r.area.id} options={m.d.areas.map((a) => [a.id, a.name])} onChange={(v) => void e.run(['problem', 'set', id, 'area', v])} />
      <Select label={L.edit.origin} value={r.p.origin} options={Object.entries(L.origin)} onChange={(v) => void e.run(['problem', 'set', id, 'origin', v])} />
      <Select label={L.edit.status} value={r.p.status} options={Object.entries(L.problemStatus)} onChange={(v) => void e.run(['problem', 'set', id, 'status', v === 'open' ? '' : v])} />
    </EditBar>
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

// アクションの編集のバー
export function ActionEditBar({ id }: { id: string }) {
  const e = useEdit();
  const { m } = useStore();
  const a = m.actionById.get(id);
  if (!e || !a) return null;
  return (
    <EditBar id={id} name={a.name}>
      <Select label={L.edit.kind} value={a.kind} options={Object.entries(L.actionKind)} onChange={(v) => void e.run(['action', 'set', id, 'kind', v])} />
      <Select label={L.edit.status} value={a.status} options={Object.entries(L.actionStatus)} onChange={(v) => void e.run(['action', 'set', id, 'status', v === 'idea' ? '' : v])} />
      {/* 主の親を課題にすると、アプローチと Goal は外れる（ADR-0029）。アプローチか Goal の下のものは、ここでは付け替えない */}
      {!a.approach && !a.goal && <Select label={L.action.problem} value={a.problem ?? ''} options={m.order.map((r) => [r.p.id, `${r.p.id} ${r.p.name}`])} onChange={(v) => void e.run(['action', 'set', id, 'problem', v])} />}
      <Select label={L.action.sp} value={a.sp === undefined ? NONE : String(a.sp) as '1'} options={[[NONE, L.plan.unsized], ['1', L.plan.sp(1)], ['2', L.plan.sp(2)], ['3', L.plan.sp(3)]]} onChange={(v) => void e.run(['action', 'set', id, 'sp', v === NONE ? '' : v])} />
      {m.d.milestones.length > 0 && <Select label={L.action.milestone} value={a.milestone ?? NONE} options={[[NONE, `${L.action.milestone}: ${L.action.noMilestone}`], ...m.d.milestones.map((x): [string, string] => [x.id, x.id])]} onChange={(v) => void e.run(['action', 'set', id, 'milestone', v === NONE ? '' : v])} />}
    </EditBar>
  );
}

// Goal の編集のバー。種類と状態
export function GoalEditBar({ id }: { id: string }) {
  const e = useEdit();
  const { m } = useStore();
  const g = m.goalById.get(id);
  if (!e || !g) return null;
  return (
    <EditBar id={id} name={g.name}>
      <Select label={L.edit.kind} value={g.kind} options={Object.entries(L.goalKind)} onChange={(v) => void e.run(['goal', 'set', id, 'kind', v])} />
      <Select label={L.edit.status} value={g.status} options={Object.entries(L.goalStatus)} onChange={(v) => void e.run(['goal', 'set', id, 'status', v === 'idea' ? '' : v])} />
    </EditBar>
  );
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

// 知見のつながりの理由を書く・直す欄（ADR-0038）。理由を書くと、その知見はその項目の手がかりになる。
// 書いてある理由は、行そのものを押すとその場で書き直す欄になる。理由がなければ「理由を書く」を出す。
// --by を付けずに書くので、AI が書いた理由も、ここで書けば本人の理由になる
export function InsightReason({ insight, target, now, ai }: { insight: string; target: string; now?: string; ai?: boolean }) {
  const e = useEdit();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState(now ?? '');
  if (!e) return now ? <ReasonLine reason={now} ai={ai} /> : null;
  const close = () => { setOpen(false); setReason(now ?? ''); };
  if (!open) {
    if (now) return <ReasonLine reason={now} ai={ai} onEdit={() => setOpen(true)} />;
    return (
      <button type="button" onClick={() => setOpen(true)} className="mt-1 inline-flex h-6 items-center gap-1 rounded-md px-1.5 text-[12px] text-ink2 hover:bg-sunken hover:text-ink">
        <Pencil size={12} aria-hidden />{L.edit.writeReason}
      </button>
    );
  }
  const r = reason.trim();
  const submit = async (ev: FormEvent) => {
    ev.preventDefault();
    if (!r) return;
    if (await e.run(['tag', insight, target, `--reason=${r}`])) setOpen(false);
  };
  return (
    <form onSubmit={(ev) => void submit(ev)} onKeyDown={formKeys(close)} className="mt-2 grid w-full gap-2">
      <textarea autoFocus rows={2} aria-label={L.edit.reasonFor} placeholder={L.edit.reasonFor} value={reason} onChange={(ev) => setReason(ev.target.value)} className={cx(FIELD, 'resize-y')} />
      <FormButtons ok={L.edit.write} disabled={e.busy || !r || (r === now && !ai)} onCancel={close} />
    </form>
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
