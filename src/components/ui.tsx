// 画面の部品。余白・文字の大きさ・アイコンと文字の間隔は、ここで決めたものだけを使う。

import type { CSSProperties, ReactNode } from 'react';
import { Archive, Check, ChevronDown, ChevronRight, Circle, CircleCheck, CircleDot, CircleSlash, Pencil, Search, Sparkles, X } from 'lucide-react';
import { col } from '../model/color';
import { L } from '../model/i18n';

export const ICON = { size: 15, strokeWidth: 2 } as const;

const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(' ');

export function IconButton({ children, onClick, label, className, pressed, disabled }: { children: ReactNode; onClick: () => void; label: string; className?: string; pressed?: boolean; disabled?: boolean }) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      aria-pressed={pressed}
      disabled={disabled}
      onClick={onClick}
      className={cx('grid size-7 shrink-0 place-items-center rounded-lg border transition-colors disabled:opacity-40', pressed ? 'border-ink bg-ink text-surface' : 'border-hair bg-surface text-ink2 hover:border-axis hover:text-ink', className)}
    >
      {children}
    </button>
  );
}

export function Segmented<T extends string>({
  value, options, onChange, label,
}: { value: T; options: { v: T; label: string; icon: ReactNode; title: string }[]; onChange: (v: T) => void; label: string }) {
  return (
    <div role="group" aria-label={label} className="inline-flex shrink-0 gap-0.5 rounded-xl border border-hair bg-sunken p-0.5">
      {options.map((o) => (
        <button
          key={o.v}
          type="button"
          title={o.title}
          aria-pressed={value === o.v}
          onClick={() => onChange(o.v)}
          className={cx(
            'inline-flex h-7 items-center gap-1.5 whitespace-nowrap rounded-[10px] px-2.5 text-[14px] transition-colors',
            value === o.v ? 'bg-surface font-semibold text-ink shadow-[0_0_0_1px_var(--ring),0_1px_2px_var(--ring)]' : 'text-ink2 hover:text-ink',
          )}
        >
          {o.icon}
          {o.label}
        </button>
      ))}
    </div>
  );
}

// what は、ツールチップで何を出しているかを言う語（「自分が感じている課題」など）。なければ label
export function ToggleChip({ on, label, what = label, count, onClick, icon }: { on: boolean; label: string; what?: string; count: number; onClick: () => void; icon?: ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={on}
      title={on ? L.filter.shown(what) : L.filter.hidden(what)}
      onClick={onClick}
      className={cx(
        'inline-flex h-7 items-center gap-1.5 whitespace-nowrap rounded-[10px] border pl-1.5 pr-2.5 text-[12px] transition-colors',
        on ? 'border-axis bg-surface text-ink' : 'border-dashed border-hair bg-transparent text-ink2',
      )}
    >
      <span className={cx('grid size-4 place-items-center rounded-[5px] border-[1.5px]', on ? 'border-ink bg-ink text-surface' : 'border-ink2')}>
        {on && <Check size={10} strokeWidth={3} />}
      </span>
      {icon}
      <span className={on ? '' : 'line-through decoration-axis'}>{label}</span>
      <span className="tabular-nums text-ink2">{count}</span>
    </button>
  );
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

// 領域の色を持たないもの（Goal・アプローチ）の ID。CodePill と同じ形で、地の色にする
export function IdPill({ code, className }: { code: string; className?: string }) {
  return <span className={cx('inline-block shrink-0 whitespace-nowrap rounded-md border border-hair bg-sunken px-1.5 py-px text-[12px] font-bold tabular-nums tracking-wide text-ink', className)}>{code}</span>;
}

// 状態のバッジ（ADR-0015）。書かなかったときの状態（候補・向き合っている）は出さない。アイコンと語を並べ、色だけで区別しない
const STATUS_ICON: Record<string, typeof CircleCheck> = { doing: CircleDot, done: CircleCheck, dropped: CircleSlash, resolved: CircleCheck, archived: Archive };
// goal は Goal の状態（値はアクションと同じで、済みを「達した」と呼ぶ）。always は、書かなかったときの状態も出す（編集モードで状態を変える入口にする）
export function StatusBadge({ status, goal, always }: { status: string; goal?: boolean; always?: boolean }) {
  const Icon = STATUS_ICON[status] ?? (always ? Circle : undefined);
  const label = goal ? (L.goalStatus as Record<string, string>)[status] : (L.actionStatus as Record<string, string>)[status] ?? (L.problemStatus as Record<string, string>)[status];
  if (!Icon || !label) return null;
  return (
    <span className={cx('inline-flex items-center gap-1 whitespace-nowrap rounded-md border px-1.5 text-[12px] leading-5', status === 'doing' ? 'border-ink text-ink' : 'border-axis text-ink2')}>
      <Icon size={12} strokeWidth={2} aria-hidden />{label}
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

// AI の提案の目印。一覧では文字の代わりにこのアイコンだけを出し、名前はツールチップで読ませる。
// withLabel は詳細の欄のように場所があるところで、文字も並べる
export function AiMark({ withLabel, className }: { withLabel?: boolean; className?: string }) {
  if (withLabel) {
    return (
      <span className={cx('inline-flex items-center gap-1 whitespace-nowrap rounded-md border border-dashed border-axis px-1.5 text-[12px] leading-5 text-ink2', className)}>
        <Sparkles size={12} strokeWidth={2} aria-hidden="true" />{L.origin.ai}
      </span>
    );
  }
  return (
    <span title={L.origin.ai} aria-label={L.origin.ai} role="img" className={cx('inline-block shrink-0 text-ink2', className)}>
      <Sparkles size={14} strokeWidth={2} aria-hidden="true" />
    </span>
  );
}

export function Dot({ ci, className }: { ci: number; className?: string }) {
  return <span style={{ '--c': col(ci) } as CSSProperties} className={cx('dot inline-block size-2.5 shrink-0 rounded-full', className)} />;
}

export function SectionTitle({ children }: { children: ReactNode }) {
  return <h3 className="mb-2.5 mt-7 text-[12px] font-semibold tracking-wide text-ink2">{children}</h3>;
}

// 畳む・開くのボタン。課題のボードとアクションの一覧で同じものを使う
export function FoldButton({ open, label, onToggle }: { open: boolean; label: string; onToggle: () => void }) {
  return (
    <button
      type="button"
      aria-expanded={open}
      aria-label={open ? L.fold.foldWhat(label) : L.fold.openWhat(label)}
      title={open ? L.fold.fold : L.fold.open}
      onClick={onToggle}
      className="grid size-7 shrink-0 place-items-center rounded-lg text-ink2 transition-colors hover:bg-sunken hover:text-ink"
    >
      <ChevronRight size={16} strokeWidth={2} className={cx('transition-transform', open && 'rotate-90')} />
    </button>
  );
}

export function FoldHead({ open, onToggle, label, count, className, children }: { open: boolean; onToggle: () => void; label: string; count: ReactNode; className?: string; children: ReactNode }) {
  return (
    <h2 className={cx('flex items-center gap-2', className)}>
      <FoldButton open={open} label={label} onToggle={onToggle} />
      <button type="button" onClick={onToggle} aria-expanded={open} className="inline-flex items-center gap-2 text-left">{children}</button>
      {count}
    </h2>
  );
}

export { cx };

// ---- ページのツールバーと、絞り込みの部品 ----
// ツールバーはスクロールの外に置き、どのページでも同じ高さ・同じ並び（探す欄 → 絞り込み → 件数）にする

export function PageToolbar({ children }: { children: ReactNode }) {
  // 幅が足りないとき（詳細の欄を開いたときなど）は折り返す
  return <div className="flex min-h-[52px] shrink-0 flex-wrap items-center gap-2 border-b border-hair bg-surface px-6 py-2.5">{children}</div>;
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

// 絞り込みの選択。選んでいるときは枠を濃くして、絞っていることが分かるようにする
export function FilterSelect<T extends string>({ value, onChange, label, all, options }: { value: T | ''; onChange: (v: T | '') => void; label: string; all: string; options: [T, string][] }) {
  return (
    <span className="relative inline-flex shrink-0">
      <select
        aria-label={label}
        title={label}
        value={value}
        onChange={(e) => onChange(e.target.value as T | '')}
        className={cx('h-8 max-w-[180px] appearance-none truncate rounded-lg border bg-surface pl-3 pr-8 text-[14px] transition-colors hover:border-axis', value ? 'border-ink text-ink' : 'border-hair text-ink2')}
      >
        <option value="">{all}</option>
        {options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
      </select>
      <ChevronDown size={14} className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-ink2" aria-hidden="true" />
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

// 理由の行の形。書き直す欄（EditControls の InsightReason）も同じ形にし、押す前と後で位置と文字を変えない
export const REASON_LINE = 'mt-2 block w-full border-l-2 border-axis pl-3 text-left text-[13px] leading-[1.7] text-ink';

// 知見のつながりの理由の行（ADR-0034・0038）。AI の理由には印を付ける。onEdit があれば、行そのものを押して書き直す
export function ReasonLine({ reason, ai, onEdit }: { reason: string; ai?: boolean; onEdit?: () => void }) {
  const body = <>{L.insight.reasonLine(reason)}{ai && <AiMark className="ml-1.5 align-[-2px]" />}</>;
  const line = REASON_LINE;
  if (!onEdit) return <p className={line} title={ai ? L.insight.aiReason : undefined}>{body}</p>;
  return (
    <button type="button" onClick={onEdit} title={`${L.edit.fixReason}${ai ? `\n${L.insight.aiReason}` : ''}`} className={cx(line, 'group rounded-r-md hover:bg-sunken')}>
      {body}<Pencil size={12} className="ml-1.5 inline-block align-[-1px] text-ink2 opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100" aria-hidden />
    </button>
  );
}
