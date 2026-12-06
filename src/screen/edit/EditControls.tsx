// Parts of edit mode. Placed on the views of the detail panel, to edit right from them (ADR-0039). Outside edit mode they draw only the view, or nothing.
// Body sections are not edited on the screen. "Open file" opens the file in the data folder with the OS default editor.

import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { ChevronDown, ExternalLink, Pencil, Plus, TriangleAlert, X } from 'lucide-react';
import { useEdit } from './edit';
import { useStore } from '../state/state';
import { L } from '../data/i18n';
import { AiMark, Badge, cx, REASON_LINE, ReasonLine } from '../parts/ui';
import { Choice, SearchPick, Tip } from '../controls/controls';
import { levelOf } from '../../domain/ids';
import type { Action, Approach } from '../../domain/types';
import { COLOR, PROBLEM_STATUS, SOURCE_ROLE, type Color, type Origin, type ProblemStatus, type SourceRole } from '../../domain/fixed-values';

const SELECT = 'inline-flex h-7 items-center gap-1 rounded-lg border border-hair bg-surface px-2 text-[12px] text-ink hover:border-axis';
const INPUT = 'h-7 min-w-0 flex-1 rounded-lg border border-hair bg-surface px-2 text-[12px] text-ink placeholder:text-ink2';

export function Select<T extends string>({ value, options, onChange, label, placeholder, className }: { value: T | ''; options: [T, string][]; onChange: (v: T) => void; label: string; placeholder?: string; className?: string }) {
  const e = useEdit();
  return (
    <Choice<T> label={label} value={value} options={options} onChange={(v) => { if (v) onChange(v); }} placeholder={placeholder} disabled={e?.busy} className={cx(SELECT, className)} />
  );
}

// A remove button. Shown only in edit mode
export function RemoveButton({ label, onClick }: { label: string; onClick: () => void }) {
  const e = useEdit();
  if (!e) return null;
  return (
    <Tip text={label}><button type="button" aria-label={label} disabled={e.busy} onClick={onClick} className="ml-1 inline-grid size-5 shrink-0 place-items-center rounded-md text-ink2 hover:bg-sunken hover:text-ink disabled:opacity-50">
      <X size={12} strokeWidth={2.5} />
    </button></Tip>
  );
}

// A field to add a link. Pick the target, kind and reason, then add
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
      <SearchPick label={L.edit.linkTo} value={other} options={options} onPick={setOther} placeholder={L.edit.linkToPick} disabled={e.busy} className="w-full" />
      <div className="flex gap-2">
        <Select label={L.edit.kind} value={kind} options={kinds} onChange={setKind} />
        <input value={reason} onChange={(ev) => setReason(ev.target.value)} onKeyDown={(ev) => { if (ev.key === 'Enter') void submit(); }} placeholder={L.edit.reasonPlaceholder} aria-label={L.edit.reason} className={INPUT} />
        <button type="button" disabled={e.busy || !other || !reason.trim()} onClick={() => void submit()} className="h-7 rounded-lg border border-ink px-3 text-[12px] font-semibold text-ink disabled:opacity-40">{L.edit.add}</button>
        <button type="button" onClick={() => setOpen(false)} className="h-7 rounded-lg px-2 text-[12px] text-ink2 hover:text-ink">{L.edit.cancel}</button>
      </div>
    </div>
  );
}

// Add an earlier problem to a problem (the order is written on the later problem)
export function ProblemLinkAdder({ id }: { id: string }) {
  const e = useEdit();
  const { m } = useStore();
  if (!e) return null;
  const options: [string, string][] = m.order.filter((r) => r.p.id !== id).map((r) => [r.p.id, `${r.p.id} ${r.p.name}`]);
  return <LinkAdder label={L.edit.addUp} options={options} kinds={Object.entries(L.linkKind)} onAdd={(other, kind, reason) => e.run(['link', '--from', other, '--to', id, `--kind=${kind}`, `--reason=${reason}`])} />;
}

// Add a problem an action or approach also moves forward
export function AlsoAdder({ id, kind = 'action' }: { id: string; kind?: 'action' | 'approach' }) {
  const e = useEdit();
  const { m } = useStore();
  const x = kind === 'action' ? m.actionById.get(id) : m.approachById.get(id);
  if (!e || !x) return null;
  const has = new Set([kind === 'action' ? m.problemOf(x as Action) : (x as Approach).problem, ...(x.also ?? [])]);
  return (
    <SearchPick label={L.edit.addAlso} placeholder={L.edit.addAlsoPlaceholder} options={m.order.filter((r) => !has.has(r.p.id)).map((r) => [r.p.id, `${r.p.id} ${r.p.name}`])} onPick={(v) => void e.run([kind, 'set', id, 'also', v, '--add'])} disabled={e.busy} className="w-full max-w-[320px]" />
  );
}

// The parent of an action, question or approach (ADR-0029, ADR-0053, ADR-0057), as a caret next to the link of the parent. An action or question has one parent:
// writing a goal, problem or approach removes the other two. An approach has a problem only
export function ParentPick({ id, kind, parent }: { id: string; kind: 'action' | 'question' | 'approach'; parent?: string }) {
  const e = useEdit();
  const { m } = useStore();
  if (!e) return null;
  const problems = m.order.map((r): [string, string] => [r.p.id, `${r.p.id} ${r.p.name}`]);
  const options: [string, string, boolean?][] = kind === 'approach' ? problems : [
    // Only a keep goal holds actions without a problem (the check stops the others)
    ...m.d.goals.filter((g) => kind === 'question' || g.kind === 'keep').map((g): [string, string] => [g.id, `${g.id} ${g.name}`]),
    ...problems,
    ...m.d.approaches.map((x): [string, string] => [x.id, `${x.id} ${x.name}`]),
  ];
  return (
    <Pick<string> label={L.edit.parent} value={parent ?? ''} options={parent ? options : [['', L.edit.change(L.edit.parent), true], ...options]} onChange={(v) => void e.run([kind, 'set', id, levelOf(v) ?? 'problem', v])} caret>
      <span className="h-[22px]" />
    </Pick>
  );
}

// Add an option to a question (ADR-0053): an approach or action that is not an option of any question yet. The option is written on the item
export function OptionAdder({ id }: { id: string }) {
  const e = useEdit();
  const { m } = useStore();
  if (!e) return null;
  const free = [...m.d.approaches, ...m.d.actions].filter((x) => !x.option);
  return (
    <SearchPick label={L.edit.addOption} placeholder={L.edit.addOptionPlaceholder} options={free.map((x): [string, string] => [x.id, `${x.id} ${x.name}`])} onPick={(v) => void e.run([levelOf(v) ?? 'action', 'set', v, 'option', id])} disabled={e.busy} className="w-full max-w-[320px]" />
  );
}

// Add what has to be finished before a question can be decided (ADR-0053): an action or another question, with a reason
export function QuestionNeedsAdder({ id }: { id: string }) {
  const e = useEdit();
  const { m } = useStore();
  if (!e) return null;
  const has = new Set(m.needsOf(id).map((l) => l.from));
  const options: [string, string][] = [...m.d.actions, ...(m.d.questions ?? []).filter((q) => q.id !== id)].filter((x) => !has.has(x.id)).map((x) => [x.id, `${x.id} ${x.name}`]);
  return <LinkAdder label={L.edit.addQuestionNeeds} options={options} kinds={[['pre', L.actionLinkKind.pre]]} onAdd={(other, kind, reason) => e.run(['link', '--from', other, '--to', id, `--kind=${kind}`, `--reason=${reason}`])} />;
}

// Add an action needed first to an action, or a question it waits for (ADR-0081)
export function ActionLinkAdder({ id }: { id: string }) {
  const e = useEdit();
  const { m } = useStore();
  if (!e) return null;
  // Linked ones stay offered, as linking again rewrites the reason
  const options: [string, string][] = [...m.d.actions.filter((x) => x.id !== id), ...(m.d.questions ?? [])].map((x) => [x.id, `${x.id} ${x.name}`]);
  return <LinkAdder label={L.edit.addNeeds} options={options} kinds={Object.entries(L.actionLinkKind)} onAdd={(other, kind, reason) => e.run(['link', '--from', other, '--to', id, `--kind=${kind}`, `--reason=${reason}`])} />;
}

// Link an insight to a problem or an end condition, or unlink it
// What an insight supports (ADR-0034). Links to any model can be removed. Problems and the end conditions of open goals and of approaches can be added here (ADR-0093); other targets and reasons are linked with the CLI's tag
// The end conditions an insight can support: those of open goals, then those of approaches, as "G04#3 text"
function endOptions(m: ReturnType<typeof useStore>['m']): [string, string][] {
  const owners = [...m.d.goals.filter((g) => g.status === 'open'), ...m.d.approaches];
  return owners.flatMap((o) => (o.ends ?? []).map((c): [string, string] => [`${o.id}#${c.n}`, `${o.id}#${c.n} ${c.text}`]));
}

export function InsightTags({ id, targets, chips = true }: { id: string; targets: string[]; chips?: boolean }) {
  const e = useEdit();
  const { m } = useStore();
  if (!e) return null;
  const has = new Set(targets);
  return (
    <div className="mt-2 flex flex-wrap items-center gap-1.5 border-t border-dashed border-axis pt-2">
      {chips && <span className="text-[12px] text-ink2">{L.edit.tagged}</span>}
      {chips && targets.map((p) => (
        <span key={p} className="inline-flex h-6 items-center rounded-md border border-hair pl-1.5 text-[12px] tabular-nums">
          {p}<RemoveButton label={L.edit.untag(p)} onClick={() => void e.run(['untag', id, p])} />
        </span>
      ))}
      <SearchPick label={L.edit.tag} placeholder={L.edit.tagPlaceholder} options={[...m.order.map((r): [string, string] => [r.p.id, `${r.p.id} ${r.p.name}`]), ...endOptions(m)].filter(([v]) => !has.has(v))} onPick={(v) => void e.run(['tag', id, v])} disabled={e.busy} className="w-[240px] max-w-full" />
    </div>
  );
}

// A field to rewrite in place (ADR-0038, ADR-0039). It becomes a field at the same position and in the same type as the view before pressing. No buttons:
// Enter writes, Esc cancels, and moving out of the field writes. Nothing is written when empty or unchanged (unless force).
// Pass the same className as the view before pressing. prefix and after stay before and after the field as they are (the "Reason:" prefix, the AI mark)
// fail is what to say in the screen's language when a write is refused (a value of the wrong form); without it, the message of the write is shown
export function InlineText({ value, onSave, onClose, label, className, prefix, after, force, hint, fail }: { value: string; onSave: (next: string) => Promise<boolean>; onClose: () => void; label: string; className?: string; prefix?: ReactNode; after?: ReactNode; force?: boolean; hint?: string; fail?: string }) {
  const e = useEdit();
  const [text, setText] = useState(value);
  const ref = useRef<HTMLTextAreaElement>(null);
  const done = useRef(false); // So the blur after Enter or Esc does not write again
  const [failed, setFailed] = useState(false);
  // Fit the height to the content, starting at the same height as before pressing
  useLayoutEffect(() => { const t = ref.current; if (t) { t.style.height = '0'; t.style.height = `${t.scrollHeight}px`; } }, [text]);
  const finish = async (write: boolean) => {
    if (done.current) return;
    done.current = true;
    const next = text.trim();
    if (!write || !next || (next === value && !force)) { onClose(); return; }
    if (await onSave(next)) onClose();
    // A write that failed keeps the text, selected so typing again replaces it instead of adding to it, and says why next to the field
    else { done.current = false; setFailed(true); ref.current?.focus(); ref.current?.select(); }
  };
  const why = failed && e?.message && !e.message.ok ? fail ?? e.message.text : undefined;
  return (
    <span className={cx(className, 'flex-col')}>
    <label className={cx('flex w-full items-start rounded-md bg-sunken', why && 'shadow-[0_0_0_1.5px_var(--ink)]')}>
      {prefix && <span className="shrink-0 whitespace-pre">{prefix}</span>}
      <textarea
        ref={ref}
        autoFocus
        rows={1}
        value={text}
        disabled={e?.busy}
        aria-label={label}
        placeholder={hint ?? label}
        onFocus={(ev) => { const t = ev.currentTarget; t.setSelectionRange(t.value.length, t.value.length); }}
        onChange={(ev) => { setText(ev.target.value); setFailed(false); }}
        onKeyDown={(ev) => {
          if (ev.key === 'Escape') { ev.preventDefault(); ev.stopPropagation(); void finish(false); }
          if (ev.key === 'Enter' && !ev.nativeEvent.isComposing) { ev.preventDefault(); void finish(true); }
        }}
        onBlur={() => void finish(true)}
        className="min-w-0 flex-1 resize-none overflow-hidden bg-transparent p-0 text-inherit outline-none [font:inherit] placeholder:font-normal placeholder:text-ink2"
      />
      {after}
    </label>
    {why && <span role="alert" className="mt-1 flex items-start gap-1 text-[12px] font-semibold leading-snug text-wait"><TriangleAlert size={13} strokeWidth={2} className="mt-px shrink-0" aria-hidden />{why}</span>}
    </span>
  );
}

// The title (name). In edit mode, pressing it rewrites it in place. Names of problems and actions the user wrote are also passed with --force, since the user is the one editing
export function EditableTitle({ id, name, className }: { id: string; name: string; className: string }) {
  const e = useEdit();
  const [open, setOpen] = useState(false);
  if (!e) return <h2 className={className}>{name}</h2>;
  if (open) return <h2 className={cx(className, 'font-bold')}><InlineText value={name} label={L.edit.rename} onClose={() => setOpen(false)} onSave={(next) => e.run([levelOf(id) ?? 'action', 'rename', id, next, '--force'])} /></h2>;
  return (
    <h2 className={className}>
      <Tip text={L.edit.rename}><button type="button" onClick={() => setOpen(true)} className="w-full rounded-md text-left [font:inherit] hover:bg-sunken focus-visible:bg-sunken">{name}</button></Tip>
    </h2>
  );
}

// A short text field of the view (ADR-0057). In edit mode pressing it rewrites it in place, as names are; with no value, a dashed entry stands in.
// Writes run as the CLI's set. An empty text does not write (clearing goes through the CLI). Outside edit mode, only the view
// The empty value shows a dashed box with + and the words of entryText (default: the label). Where the label already stands above the value, pass a short entryText,
// so the box does not repeat it. The box grows with its words: a long label wraps inside it instead of running over its edge
export function EditableText({ value, label, onSave, children, block, className, entry, entryText, hint, fail }: { value?: string; label: string; onSave: (next: string) => Promise<boolean>; children?: ReactNode; block?: boolean; className?: string; entry?: ReactNode; entryText?: string; hint?: string; fail?: string }) {
  const e = useEdit();
  const [open, setOpen] = useState(false);
  if (!e) return <>{children}</>;
  if (open) return <InlineText value={value ?? ''} label={label} hint={hint} fail={fail} onClose={() => setOpen(false)} onSave={onSave} className={cx(block ? 'w-full' : 'inline-flex min-w-[8em]', className)} />;
  return (
    <Tip text={L.edit.change(label)}>
      <button type="button" onClick={() => setOpen(true)} className={cx('rounded-md text-left [font:inherit] hover:bg-sunken focus-visible:bg-sunken', block ? 'block w-full' : 'inline', className)}>
        {value ? children : entry ?? <span className="inline-flex min-h-6 items-center gap-1 rounded-md border border-dashed border-axis px-2 py-0.5 text-[12px] leading-[1.5] text-ink2 [word-break:auto-phrase]"><Plus size={12} className="shrink-0" />{entryText ?? label}</span>}
      </button>
    </Tip>
  );
}

// Makes a badge or value of the view the entry to a selection. Pressing it opens the options at that spot. Outside edit mode, only the view.
// Looks the same as the view, only darkening the background on hover. A caret is added only where the view has no value and the entry would be invisible (next to a link, etc.)
export function Pick<T extends string>({ label, value, options, onChange, children, caret }: { label: string; value: T; options: [T, string, boolean?][]; onChange: (v: T) => void; children: ReactNode; caret?: boolean }) {
  const e = useEdit();
  if (!e) return <>{children}</>;
  return (
    <Choice<T> label={L.edit.change(label)} tip={L.edit.change(label)} value={value} options={options} onChange={(v) => { if (v) onChange(v); }} disabled={e.busy} className="inline-flex items-center rounded-md hover:bg-sunken hover:shadow-[0_0_0_3px_var(--sunken)]">
      <span className="inline-flex max-w-full items-center">
        {children}
        {caret && <ChevronDown size={14} className="shrink-0 text-ink2" aria-hidden />}
      </span>
    </Choice>
  );
}

// The color of a goal or a problem (ADR-0055), picked from the palette on its ID. Default clears it: a goal goes back to the color of its ID, a problem to that of its area
const NO_COLOR = '-';
export function ColorPick({ id, kind, color, fallback, children }: { id: string; kind: 'goal' | 'problem'; color?: Color; fallback: string; children: ReactNode }) {
  const e = useEdit();
  const options: [string, string][] = [[NO_COLOR, L.edit.colorDefault(fallback)], ...COLOR.map((c): [string, string] => [c, L.color[c]])];
  return <Pick label={L.edit.color} value={color ?? NO_COLOR} options={options} onChange={(v) => void e?.run([kind, 'set', id, 'color', v === NO_COLOR ? '' : v])}>{children}</Pick>;
}

// Who made a goal, problem, approach, action or question (ADR-0057). The view is the AI mark or the badge of the user
export function OriginPick({ id, kind, origin }: { id: string; kind: 'goal' | 'problem' | 'approach' | 'action' | 'question'; origin: Origin }) {
  const e = useEdit();
  return (
    <Pick<Origin> label={L.edit.origin} value={origin} options={Object.entries(L.origin) as [Origin, string][]} onChange={(v) => void e?.run([kind, 'set', id, 'origin', v])}>
      {origin === 'ai' ? <AiMark withLabel /> : <Badge>{L.origin[origin]}</Badge>}
    </Pick>
  );
}

// The groups of an item (ADR-0011, ADR-0057), as dashed badges. In edit mode, pressing them puts on or takes off one of the names used in the data
// (private is always offered); with none, a dashed entry stands in. New names are given with the CLI
export function GroupsPick({ id, kind, groups }: { id: string; kind: 'goal' | 'problem' | 'approach' | 'action' | 'question' | 'source' | 'insight'; groups?: string[] }) {
  const e = useEdit();
  const { m } = useStore();
  const on = groups ?? [];
  const view = on.map((g) => <Badge key={g} dashed>{g}</Badge>);
  if (!e) return on.length ? <>{view}</> : null;
  const names = [...new Set(['private', ...m.groupNames, ...on])];
  const toggle = (g: string) => void e.run([kind, 'set', id, 'groups', (on.includes(g) ? on.filter((x) => x !== g) : [...on, g]).join(',')]);
  return (
    <Pick<string> label={L.edit.groups} value="" options={names.map((g): [string, string] => [g, on.includes(g) ? L.edit.groupOff(g) : L.edit.groupOn(g)])} onChange={toggle}>
      <span className="inline-flex items-center gap-1">{on.length ? view : <Badge dashed>{L.edit.noGroups}</Badge>}</span>
    </Pick>
  );
}

// The role of a source (ADR-0035, ADR-0057). Shown only in edit mode when it has none, as the entry to give one
const NO_ROLE = '-';
export function RolePick({ id, role }: { id: string; role?: SourceRole }) {
  const e = useEdit();
  if (!e && !role) return null;
  const options: [string, string][] = [[NO_ROLE, L.edit.roleNone], ...SOURCE_ROLE.map((r): [string, string] => [r, L.edit.roleOf(L.sourceRole[r])])];
  return (
    <Pick<string> label={L.edit.role} value={role ?? NO_ROLE} options={options} onChange={(v) => void e?.run(['source', 'set', id, 'role', v === NO_ROLE ? '' : v])}>
      {role ? <Badge>{L.edit.roleOf(L.sourceRole[role])}</Badge> : <Badge dashed>{L.edit.roleNone}</Badge>}
    </Pick>
  );
}

// The status of a problem (ADR-0039). A problem is faced from the moment it is made, so instead of a selection, show a close action and a reopen action
export function ProblemStatusPick({ id, status, children }: { id: string; status: ProblemStatus; children: ReactNode }) {
  const e = useEdit();
  const ops = PROBLEM_STATUS.filter((s) => s !== status).map((s): [ProblemStatus, string] => [s, L.edit.problemOps[s]]);
  return (
    <Pick<ProblemStatus> label={L.edit.status} value={status} options={[[status, L.edit.now(L.problemStatus[status]), true], ...ops]} onChange={(v) => void e?.run(['problem', 'set', id, 'status', v === 'open' ? '' : v])}>
      {children}
    </Pick>
  );
}

// Opens the file in the data folder. Placed at the right end of the top row of the detail panel, as an icon only (the word shows on hover)
export function OpenFile({ id }: { id: string }) {
  const e = useEdit();
  const file = e?.file(id);
  if (!e?.open || !file) return null;
  return (
    <Tip text={`${L.edit.openFile}\n${file}`}><button type="button" aria-label={L.edit.openFile} onClick={() => e.open?.(id)} className="ml-auto inline-grid size-6 place-items-center rounded-md text-ink2 hover:bg-sunken hover:text-ink">
      <ExternalLink size={14} aria-hidden />
    </button></Tip>
  );
}

// A field to write or edit the reason of an insight link (ADR-0038). With a reason, the insight becomes grounds for that item.
// An existing reason is rewritten in place by pressing the row itself. Without a reason, "Write a reason" is shown.
// Written without --by, so writing here turns a reason by AI (even unchanged) into the user's reason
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

// A notice of the result of a write. Shown at the bottom of the screen for a few seconds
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
  // A state, not a switch: filled with a dot, and the tip says what it means
  return <Tip text={L.edit.modeTitle}><span className="inline-flex items-center gap-1.5 rounded-full bg-ink px-2.5 text-[12px] leading-5 text-surface"><span aria-hidden className="size-1.5 rounded-full bg-surface" />{L.edit.mode}{e.busy ? L.edit.busy : ''}</span></Tip>;
}
