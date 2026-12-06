// Screen parts. Spacing, type sizes and icon-to-text gaps use only what is set here.

import { useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { Archive, Check, ChevronRight, Circle, CircleCheck, CircleDot, CircleHelp, CircleSlash, Pencil, Search, Sparkles, X } from 'lucide-react';
import { col } from '../data/color';
import { L } from '../data/i18n';
import { Choice, MultiChoice, Tip } from '../controls/controls';

export const ICON = { size: 15, strokeWidth: 2 } as const;

const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(' ');

export function IconButton({ children, onClick, label, className, pressed, disabled }: { children: ReactNode; onClick: () => void; label: string; className?: string; pressed?: boolean; disabled?: boolean }) {
  return (
    <Tip text={label}><button
      type="button"
      aria-label={label}
      aria-pressed={pressed}
      disabled={disabled}
      onClick={onClick}
      className={cx('grid size-7 shrink-0 place-items-center rounded-lg border transition-colors disabled:pointer-events-none disabled:border-hair disabled:bg-transparent disabled:text-ink2 disabled:opacity-40', pressed ? 'border-ink bg-ink text-surface' : 'border-hair bg-surface text-ink2 hover:border-axis hover:text-ink', className)}
    >
      {children}
    </button></Tip>
  );
}

// squeeze: when the page toolbar is narrow (such as with the detail panel open), show only the icons and keep the words for screen readers and the tooltip
export function Segmented<T extends string>({
  value, options, onChange, label, squeeze,
}: { value: T; options: { v: T; label: string; icon: ReactNode; title: string }[]; onChange: (v: T) => void; label: string; squeeze?: boolean }) {
  return (
    <div role="group" aria-label={label} className="inline-flex shrink-0 gap-0.5 rounded-xl border border-hair bg-sunken p-0.5">
      {options.map((o) => (
        <Tip key={o.v} text={o.title}><button
          type="button"
          aria-pressed={value === o.v}
          onClick={() => onChange(o.v)}
          className={cx(
            'inline-flex h-7 items-center gap-1.5 whitespace-nowrap rounded-[10px] px-2.5 text-[14px] transition-colors',
            value === o.v ? 'bg-surface font-semibold text-ink shadow-[0_0_0_1px_var(--ring),0_1px_2px_var(--ring)]' : 'text-ink2 hover:text-ink',
          )}
        >
          {o.icon}
          {squeeze ? <span className="@max-[46rem]:sr-only">{o.label}</span> : o.label}
        </button></Tip>
      ))}
    </div>
  );
}

// A filter field picking which values to show (the origins of problems, the statuses of actions...). The entry reads "<field> all" while every value shows, else the values shown.
// It is drawn darker while it differs from where the field starts (base, every value unless given; archived problems start hidden), as the milestone field is
export function FilterMulti<T extends string>({ label, options, value, onToggle, base }: { label: string; options: { id: T; text: string; count: number; icon?: ReactNode }[]; value: ReadonlySet<T>; onToggle: (v: T) => void; base?: readonly T[] }) {
  const all = options.every((o) => value.has(o.id));
  const start = new Set(base ?? options.map((o) => o.id));
  const narrowed = options.some((o) => value.has(o.id) !== start.has(o.id));
  const summary = !all ? options.filter((o) => value.has(o.id)).map((o) => o.text).join(L.fmt.sep) : L.filter.all(label);
  return <MultiChoice label={label} summary={summary} options={options} value={value} onToggle={onToggle} className={cx('inline-flex h-8 w-full items-center justify-between gap-2 rounded-lg border bg-surface pl-3 pr-2.5 text-[14px] transition-colors hover:border-axis', narrowed ? 'border-ink text-ink' : 'border-hair text-ink2')} />;
}

export function CodePill({ code, ci, className }: { code?: string; ci: number; className?: string }) {
  if (!code) return null;
  return (
    <span
      style={{ '--c': col(ci) } as CSSProperties}
      className={cx('tint inline-block shrink-0 whitespace-nowrap rounded-md px-1.5 py-px text-[12px] font-bold tabular-nums tracking-wide', className)}
    >
      {code}
    </span>
  );
}

// The ID of items without an area color (approaches, questions). Same shape as CodePill, in the background color
export function IdPill({ code, className }: { code: string; className?: string }) {
  return <span className={cx('inline-block shrink-0 whitespace-nowrap rounded-md border border-hair bg-sunken px-1.5 py-px text-[12px] font-bold tabular-nums tracking-wide text-ink', className)}>{code}</span>;
}

// The status badge (ADR-0015). The default statuses (idea, open) are not shown. Icon and word side by side, never told apart by color alone
const STATUS_ICON: Record<string, typeof CircleCheck> = { doing: CircleDot, done: CircleCheck, dropped: CircleSlash, resolved: CircleCheck, archived: Archive };
// goal is a goal's status (same values as actions, with done called "achieved"). always shows the default status too (as the entry for changing status in edit mode).
// question is a question's status (ADR-0053): open is shown always, since an undecided question is what the reader looks for
const QUESTION_ICON: Record<string, typeof CircleCheck> = { open: CircleHelp, settled: CircleCheck, dropped: CircleSlash };
// Keeps a number with the word after it on one line: a name written with a space between a digit and a full-width word (as in 1 + space + counter word) would break there
export const keepNumbers = (s: string) => s.replace(/(\d) (?=[^\x00-\x7f])/g, '$1\u00a0');

// compact draws the icon alone, named for screen readers (the head row of an action card, ADR-0078); the caller wraps it in a tip with the label
export function StatusBadge({ status, goal, question, always, compact }: { status: string; goal?: boolean; question?: boolean; always?: boolean; compact?: boolean }) {
  const Icon = question ? QUESTION_ICON[status] : STATUS_ICON[status] ?? (always ? Circle : undefined);
  const label = question ? (L.questionStatus as Record<string, string>)[status] : goal ? (L.goalStatus as Record<string, string>)[status] : (L.actionStatus as Record<string, string>)[status] ?? (L.problemStatus as Record<string, string>)[status];
  if (!Icon || !label) return null;
  return (
    <span className={cx('inline-flex items-center gap-1 whitespace-nowrap rounded-md border px-1.5 text-[12px] leading-5', status === 'doing' || (question && status === 'open') ? 'border-ink text-ink' : 'border-axis text-ink2')}>
      <Icon size={12} strokeWidth={2} aria-hidden />{compact ? <span className="sr-only">{label}</span> : label}
    </span>
  );
}

export function Badge({ children, strong, dashed }: { children: ReactNode; strong?: boolean; dashed?: boolean }) {
  return (
    <span
      className={cx(
        'inline-block whitespace-nowrap rounded-md border px-1.5 text-[12px] leading-5',
        strong ? 'border-ink text-ink' : 'border-axis text-ink2',
        dashed && 'border-dashed',
      )}
    >
      {children}
    </span>
  );
}

// The mark of an AI suggestion. In lists, only this icon in place of text, with the name in the tooltip.
// withLabel also shows the text, where there is room such as the detail panel
export function AiMark({ withLabel, className }: { withLabel?: boolean; className?: string }) {
  if (withLabel) {
    return (
      <span className={cx('inline-flex items-center gap-1 whitespace-nowrap rounded-md border border-dashed border-axis px-1.5 text-[12px] leading-5 text-ink2', className)}>
        <Sparkles size={12} strokeWidth={2} aria-hidden="true" />{L.origin.ai}
      </span>
    );
  }
  return (
    <Tip text={L.origin.ai}><span aria-label={L.origin.ai} role="img" className={cx('inline-block shrink-0 text-ink2', className)}>
      <Sparkles size={14} strokeWidth={2} aria-hidden="true" />
    </span></Tip>
  );
}

export function Dot({ ci, className }: { ci: number; className?: string }) {
  return <span style={{ '--c': col(ci) } as CSSProperties} className={cx('dot inline-block size-2.5 shrink-0 rounded-full', className)} />;
}

// The heading of a section of the item's own text in the detail panel (target state, now, why it may work). The same look as the headings of the action body (Markdown),
// stronger than SectionTitle, which heads what is around the item (links, lists, insights)
export function BodyTitle({ children }: { children: ReactNode }) {
  return <h3 className="mb-2 mt-7 border-t border-hair pt-5 text-[16px] font-bold leading-snug text-ink">{children}</h3>;
}

export function SectionTitle({ children }: { children: ReactNode }) {
  return <h3 className="mb-2.5 mt-7 text-[12px] font-semibold tracking-wide text-ink2">{children}</h3>;
}

// The fold/unfold button. Shared by the problem list and the action list and board
export function FoldButton({ open, label, onToggle }: { open: boolean; label: string; onToggle: () => void }) {
  return (
    <Tip text={open ? L.fold.fold : L.fold.open}><button
      type="button"
      aria-expanded={open}
      aria-label={open ? L.fold.foldWhat(label) : L.fold.openWhat(label)}
      onClick={onToggle}
      className="grid size-7 shrink-0 place-items-center rounded-lg text-ink2 transition-colors hover:bg-sunken hover:text-ink"
    >
      <ChevronRight size={16} strokeWidth={2} className={cx('transition-transform', open && 'rotate-90')} />
    </button></Tip>
  );
}

export function FoldHead({ open, onToggle, label, count, className, children }: { open: boolean; onToggle: () => void; label: string; count: ReactNode; className?: string; children: ReactNode }) {
  return (
    <h2 className={cx('flex items-center gap-2', className)}>
      <FoldButton open={open} label={label} onToggle={onToggle} />
      {/* The title and count flow as text, so when the title wraps the count follows its last line instead of standing at the right end.
          The fold button is the control for the keyboard; pressing the title is a shortcut for the pointer */}
      <span className="min-w-0">
        <span onClick={onToggle} className="cursor-pointer [&>*]:mr-2 [&>*]:align-middle">{children}</span>
        <span className="ml-2 inline-block align-middle">{count}</span>
      </span>
    </h2>
  );
}

export { cx };

// ---- Page toolbar and filter parts ----
// The toolbar stays outside the scroll, with the same height and order on every page (search -> filters -> count)

export function PageToolbar({ children }: { children: ReactNode }) {
  // Wraps when the width is short (such as with the detail panel open). A container, so controls can shorten themselves before it wraps (Segmented squeeze)
  return <div className="@container flex min-h-[52px] shrink-0 flex-wrap items-center gap-2 border-b border-hair bg-surface px-6 py-2.5">{children}</div>;
}

export function SearchBox({ value, onChange, placeholder, label }: { value: string; onChange: (v: string) => void; placeholder: string; label: string }) {
  return (
    <label className="flex h-8 min-w-[160px] max-w-[360px] flex-[1_1_200px] items-center gap-2 rounded-lg border border-hair bg-page px-2.5 transition-colors focus-within:border-ink focus-within:bg-surface">
      <Search size={14} className="shrink-0 text-ink2" aria-hidden="true" />
      <input value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} aria-label={label} className="min-w-0 flex-1 bg-transparent text-[14px] outline-none placeholder:text-ink2" />
      {value && <button type="button" aria-label={L.filter.clear} onClick={() => onChange('')} className="grid size-5 place-items-center rounded text-ink2 hover:text-ink"><X size={12} /></button>}
    </label>
  );
}

// A filter select. Its border darkens while a value is selected, to show it is filtering.
// In a toolbar it keeps its width up to 180px; full takes the width of its column instead and cuts a long value short (the filter fields)
export function FilterSelect<T extends string>({ value, onChange, label, all, options, full }: { value: T | ''; onChange: (v: T | '') => void; label: string; all: string; options: [T, string][]; full?: boolean }) {
  return (
    <span className={full ? 'flex w-full min-w-0' : 'inline-flex max-w-[180px] shrink-0'}>
      <Choice<T> full={full} label={label} tip={label} value={value} options={[['', all], ...options]} onChange={onChange} className={cx('inline-flex h-8 items-center justify-between gap-2 rounded-lg border bg-surface pl-3 pr-2.5 text-[14px] transition-colors hover:border-axis', full && 'w-full', value ? 'border-ink text-ink' : 'border-hair text-ink2')} />
    </span>
  );
}

export function FilterToggle({ on, onClick, children }: { on: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button type="button" aria-pressed={on} onClick={onClick} className={cx('inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg border px-2.5 text-[14px] transition-colors', on ? 'border-ink text-ink' : 'border-hair text-ink2 hover:border-axis hover:text-ink')}>
      <span className={cx('grid size-4 place-items-center rounded-[5px] border-[1.5px]', on ? 'border-ink bg-ink text-surface' : 'border-ink2')}>{on && <Check size={10} strokeWidth={3} />}</span>
      {children}
    </button>
  );
}

export function Count({ n, total }: { n: number; total: number }) {
  return <span className="ml-auto shrink-0 whitespace-nowrap text-[12px] tabular-nums text-ink2">{n === total ? L.fmt.count(total) : L.fmt.countOf(n, total)}</span>;
}

// The shape of a reason row. The rewrite field (InsightReason in EditControls) takes the same shape, so position and type do not change before and after pressing
export const REASON_LINE = 'mt-2 block w-full border-l-2 border-axis pl-3 text-left text-[13px] leading-[1.7] text-ink';

// The reason row of an insight link (ADR-0034, 0038). AI reasons get a mark. With onEdit, pressing the row itself rewrites it
export function ReasonLine({ reason, ai, onEdit }: { reason: string; ai?: boolean; onEdit?: () => void }) {
  const body = <>{L.insight.reasonLine(reason)}{ai && <AiMark className="ml-1.5 align-[-2px]" />}</>;
  const line = REASON_LINE;
  if (!onEdit) return <Tip text={ai ? L.insight.aiReason : undefined}><p className={line}>{body}</p></Tip>;
  return (
    <Tip text={`${L.edit.fixReason}${ai ? `\n${L.insight.aiReason}` : ''}`}><button type="button" onClick={onEdit} className={cx(line, 'group rounded-r-md hover:bg-sunken')}>
      {body}<Pencil size={12} className="ml-1.5 inline-block align-[-1px] text-ink2 opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100" aria-hidden />
    </button></Tip>
  );
}

// Brings a row of a list into view when the selection moves to it from elsewhere (the panel, the URL). A row already in view stays where it is, so a click does not move the list;
// one out of view comes to the middle, away from the sticky heads at the top and bottom
export function reveal(el: HTMLElement | null) {
  if (!el) return;
  let box: HTMLElement | null = el.parentElement;
  while (box && !/(auto|scroll)/.test(getComputedStyle(box).overflowY)) box = box.parentElement;
  const r = el.getBoundingClientRect();
  const b = box?.getBoundingClientRect() ?? { top: 0, bottom: window.innerHeight };
  if (r.top >= b.top + 48 && r.bottom <= b.bottom - 16) return;
  // Scroll only the list that holds the row. scrollIntoView also scrolls the page itself, which pushes the top bar out of the window
  if (box) box.scrollBy({ top: r.top + r.height / 2 - (b.top + b.bottom) / 2 });
}

// The look of the selected row of a table: the grey of hover and a bar at its left edge, which still shows in dark where the grey is faint
export const ROW_ON = 'bg-sunken shadow-[inset_3px_0_0_var(--ink)]';

// Cards of different heights in columns at least min wide, each card put in order in the shortest column, so a short card leaves no band below it as a grid row would.
// The heights are weights given by the caller (estimated from what a card holds), not measured: a card opened or folded does not move the others
export function Columns({ min, gap, items }: { min: number; gap: number; items: { key: string; weight: number; node: ReactNode }[] }) {
  const box = useRef<HTMLDivElement>(null);
  const [n, setN] = useState(1);
  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    const measure = () => setN(Math.max(1, Math.floor((el.clientWidth + gap) / (min + gap))));
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [min, gap]);
  const cols: { h: number; list: typeof items }[] = Array.from({ length: Math.min(n, Math.max(1, items.length)) }, () => ({ h: 0, list: [] }));
  for (const it of items) {
    const c = cols.reduce((a, b) => (b.h < a.h ? b : a));
    c.list.push(it);
    c.h += it.weight + gap;
  }
  return (
    <div ref={box} className="grid items-start" style={{ gap, gridTemplateColumns: `repeat(${Math.max(n, 1)}, minmax(0, 1fr))` }}>
      {cols.map((c, i) => <div key={i} className="grid min-w-0 content-start" style={{ gap }}>{c.list.map((it) => <div key={it.key} className="grid min-w-0">{it.node}</div>)}</div>)}
    </div>
  );
}
