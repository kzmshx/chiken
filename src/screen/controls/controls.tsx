// The base of the control parts (ADR-0040). Only this file reads React Aria Components; the rest of the screen uses the wrappers here.
// The shape of the wrappers (what goes in, what comes out) belongs to chiken; the library underneath is treated as replaceable.
// Open options, popovers and dialogs are drawn right under body, so colors come from the :root variables (bg-surface, etc.).

import { cloneElement, useEffect, useRef, useState, type ComponentProps, type ContextType, type PointerEvent, type ReactElement, type ReactNode } from 'react';
import { Check, ChevronDown } from 'lucide-react';
import {
  Button,
  ComboBox,
  Dialog,
  DialogTrigger,
  Focusable,
  I18nProvider,
  Input,
  ListBox,
  ListBoxItem,
  Modal,
  ModalOverlay,
  Popover,
  Select,
  SelectValue,
  Tooltip,
  TooltipTrigger,
  TooltipTriggerStateContext,
} from 'react-aria-components';
import { L } from '../data/i18n';

const join = (...xs: (string | false | undefined)[]) => xs.filter(Boolean).join(' ');

// Passes the screen language to the parts. Words inside the parts (screen reader announcements, empty selection) and formats follow it. The source of the screen words is the catalog in schema/i18n
export function Locale({ children }: { children: ReactNode }) {
  return <I18nProvider locale={L.lang === 'en' ? 'en-US' : 'ja-JP'}>{children}</I18nProvider>;
}

const POPOVER = 'z-40 rounded-xl border border-[var(--popline)] bg-surface shadow-[0_8px_24px_var(--ring)] outline-none';
// Long names (goals, problems) wrap inside the list instead of widening it past the popover that holds the picker
const LIST = 'max-h-72 min-w-(--trigger-width) max-w-[320px] overflow-auto p-1 outline-none';
const ITEM = 'flex cursor-default items-center justify-between gap-3 rounded-lg px-2 py-1.5 text-[13px] leading-snug text-ink outline-none data-[focused]:bg-sunken data-[disabled]:text-ink2 data-[disabled]:opacity-60';

// The value '' means "none selected / all". Replaced inside so the library never gets an empty ID
const EMPTY = '\u0000';
const toKey = (v: string) => (v === '' ? EMPTY : v);
const fromKey = (k: string) => (k === EMPTY ? '' : k);

function Items({ options }: { options: [string, string, boolean?][] }) {
  return options.map(([v, text, off]) => (
    <ListBoxItem key={toKey(v)} id={toKey(v)} textValue={text} isDisabled={off} className={ITEM}>
      {({ isSelected }) => <>{text}{isSelected && <Check size={14} className="shrink-0 text-ink2" aria-hidden />}</>}
    </ListBoxItem>
  ));
}

// Picks any number of values (a filter field): the entry shows what is picked, and the list stays open while picking. Each row has a check, an optional mark, the name and a count.
// onToggle gets the one value pressed, so a store that refuses to drop the last value keeps its rule
export function MultiChoice<T extends string>({ label, summary, options, value, onToggle, className }: {
  label: string;
  summary: ReactNode;
  options: { id: T; text: string; count: number; icon?: ReactNode }[];
  value: ReadonlySet<T>;
  onToggle: (v: T) => void;
  className?: string;
}) {
  return (
    <Select<object, 'multiple'> aria-label={label} selectionMode="multiple" value={[...value]} onChange={(keys) => { for (const o of options) if (keys.includes(o.id) !== value.has(o.id)) onToggle(o.id); }} className="flex w-full min-w-0">
      <Button className={join('min-w-0 cursor-pointer outline-none data-[focus-visible]:shadow-[0_0_0_2px_var(--ink)]', className)}>
        <span className="min-w-0 truncate">{summary}</span>
        <ChevronDown size={14} className="shrink-0 text-ink2" aria-hidden />
      </Button>
      <Popover placement="bottom start" offset={4} className={POPOVER}>
        <ListBox className={LIST}>
          {options.map((o) => (
            <ListBoxItem key={o.id} id={o.id} textValue={o.text} className={join(ITEM, 'justify-start', o.count === 0 && 'text-ink2')}>
              {({ isSelected }) => (
                <>
                  <span className={join('grid size-4 shrink-0 place-items-center rounded-[5px] border-[1.5px]', isSelected ? 'border-ink bg-ink text-surface' : 'border-ink2')}>{isSelected && <Check size={10} strokeWidth={3} />}</span>
                  {o.icon}
                  <span className="min-w-0 flex-1">{o.text}</span>
                  <span className="shrink-0 text-[12px] tabular-nums text-ink2">{o.count}</span>
                </>
              )}
            </ListBoxItem>
          ))}
        </ListBox>
      </Popover>
    </Select>
  );
}

// Picks a value. With children, they (a badge, etc.) become the entry that opens it. Without, it shows the selected value and an open mark. tip shows on hover and focus
export function Choice<T extends string>({ label, tip, value, options, onChange, placeholder, disabled, className, children, full }: {
  label: string;
  tip?: ReactNode;
  value: T | '';
  options: [T | '', string, boolean?][];
  onChange: (v: T | '') => void;
  placeholder?: string;
  disabled?: boolean;
  className?: string;
  children?: ReactNode;
  full?: boolean; // as wide as its box (a field of the filters)
}) {
  return (
    <Select aria-label={label} selectedKey={toKey(value)} onSelectionChange={(k) => { if (k !== null && fromKey(String(k)) !== value) onChange(fromKey(String(k)) as T | ''); }} isDisabled={disabled} placeholder={placeholder} className={full ? 'flex w-full min-w-0' : 'inline-flex min-w-0 max-w-full'}>
      <ButtonTip text={tip}>
        <Button className={join('min-w-0 max-w-full cursor-pointer outline-none data-[focus-visible]:shadow-[0_0_0_2px_var(--ink)] data-[disabled]:cursor-default data-[disabled]:opacity-50', className)}>
          {children ?? (
            <>
              <SelectValue className="truncate data-[placeholder]:text-ink2" />
              <ChevronDown size={14} className="shrink-0 text-ink2" aria-hidden />
            </>
          )}
        </Button>
      </ButtonTip>
      <Popover placement="bottom start" offset={4} className={POPOVER}>
        <ListBox className={LIST}><Items options={options} /></ListBox>
      </Popover>
    </Select>
  );
}

// Type to filter, then pick. With value, it keeps the selection (when picking the target before writing kind and reason); without, it clears after each pick (when adding in place)
export function SearchPick({ label, placeholder, options, value, onPick, disabled, className }: {
  label: string;
  placeholder?: string;
  options: [string, string][];
  value?: string;
  onPick: (v: string) => void;
  disabled?: boolean;
  className?: string;
}) {
  const keep = value !== undefined;
  // A field that adds in place is recreated empty after each pick (rewriting its text from outside reopens the list while it has focus)
  const [round, setRound] = useState(0);
  return (
    <ComboBox
      key={round}
      aria-label={label}
      selectedKey={keep && value ? value : null}
      onSelectionChange={(k) => {
        if (k === null) return;
        onPick(String(k));
        if (!keep) setRound((r) => r + 1);
      }}
      // A field that clears after each pick opens only on typing (so it does not reopen after a pick and cover other parts of the screen)
      menuTrigger={keep ? 'focus' : 'input'}
      isDisabled={disabled}
      allowsEmptyCollection
      className={join('relative flex min-w-0', className)}
    >
      <Input placeholder={placeholder} className="h-7 min-w-0 flex-1 rounded-lg border border-hair bg-surface pl-2 pr-7 text-[12px] text-ink outline-none placeholder:text-ink2 hover:border-axis data-[focused]:border-ink data-[disabled]:opacity-50" />
      <Button className="absolute right-1 top-1/2 grid size-5 -translate-y-1/2 place-items-center rounded text-ink2 outline-none hover:text-ink"><ChevronDown size={14} aria-hidden /></Button>
      <Popover placement="bottom start" offset={4} className={POPOVER}>
        <ListBox className={LIST} renderEmptyState={() => <div className="px-2 py-1.5 text-[13px] text-ink2">{L.common.noMatch}</div>}>
          {options.map(([v, text]) => <ListBoxItem key={v} id={v} textValue={text} className={ITEM}>{text}</ListBoxItem>)}
        </ListBox>
      </Popover>
    </ComboBox>
  );
}

// A popover opened by a button. Pressing outside or Esc closes it, and focus returns to the button. The button has aria-expanded while open, so style it with aria-expanded:
// children may be a function that gets close, for forms that close the popover once they are sent
export function PopoverButton({ label, title, button, className, placement = 'bottom start', children }: { label: string; title?: string; button: ReactNode; className?: string; placement?: 'bottom start' | 'bottom end'; children: ReactNode | ((close: () => void) => ReactNode) }) {
  return (
    <DialogTrigger>
      <ButtonTip text={title}>
        <Button className={join('outline-none data-[focus-visible]:shadow-[0_0_0_2px_var(--ink)]', className)}>{button}</Button>
      </ButtonTip>
      {/* React Aria caps the height to the room below the button; scroll inside so the bottom of a tall form stays reachable on a short window */}
      <Popover placement={placement} offset={8} className={join(POPOVER, 'overflow-y-auto overscroll-contain')}>
        <Dialog aria-label={label} className="outline-none">{typeof children === 'function' ? ({ close }) => children(close) : children}</Dialog>
      </Popover>
    </DialogTrigger>
  );
}

// A dialog over the screen. Esc closes it; while open, focus is trapped inside and returns to where it was on close. children decide whether pressing outside closes it
export function Overlay({ label, onClose, children, className }: { label: string; onClose: () => void; children: ReactNode; className?: string }) {
  return (
    <ModalOverlay isOpen onOpenChange={(open) => { if (!open) onClose(); }} className={join('fixed inset-0 z-50', className)}>
      <Modal className="size-full outline-none">
        <Dialog aria-label={label} className="size-full outline-none">{children}</Dialog>
      </Modal>
    </ModalOverlay>
  );
}

// A tip: a short note shown next to a part. It replaces the title attribute, which shows late, looks like the OS and never shows on touch or keyboard.
// On a control (button, a, summary, input, select) it shows on hover and on keyboard focus, and screen readers read it as the description of the control.
// On anything else it shows on mouse hover only, so that no tab stops are added. Screen readers read it from hidden text unless full is set
// (full: the tip is the whole text of what is shown cut short, so reading it again would repeat it).
// Controls that show only an icon still need their own name (aria-label); the tip is not a name.
const TIP = 'z-50 max-w-80 whitespace-pre-line rounded-lg border border-hair bg-surface px-2 py-1 text-[12px] leading-[1.5] text-ink shadow-[0_4px_12px_var(--ring)] outline-none';
const TIP_DELAY = 400;
const CONTROL = new Set(['button', 'a', 'summary', 'input', 'select']);
type TipChild = ReactElement<{ ref?: unknown; onPointerEnter?: (e: PointerEvent) => void; onPointerLeave?: (e: PointerEvent) => void; onPointerDown?: (e: PointerEvent) => void; children?: ReactNode }>;

export function Tip({ text, full, children }: { text: ReactNode; full?: boolean; children: TipChild }) {
  if (text === undefined || text === null || text === '') return children;
  if (typeof children.type === 'string' && CONTROL.has(children.type)) {
    return (
      <TooltipTrigger delay={TIP_DELAY} closeDelay={0}>
        <Focusable>{children as ComponentProps<typeof Focusable>['children']}</Focusable>
        <Tooltip offset={6} className={TIP}>{text}</Tooltip>
      </TooltipTrigger>
    );
  }
  return <HoverTip text={text} full={full}>{children}</HoverTip>;
}

// The tip of a control that is already a React Aria Button
function ButtonTip({ text, children }: { text?: ReactNode; children: ReactElement }) {
  if (text === undefined || text === null || text === '') return children;
  return (
    <TooltipTrigger delay={TIP_DELAY} closeDelay={0}>
      {children}
      <Tooltip offset={6} className={TIP}>{text}</Tooltip>
    </TooltipTrigger>
  );
}

// Whether the text of an element is cut by line-clamp or truncate, here or in the element it wraps
const cut = (el: HTMLElement | null): boolean => !!el && [el, ...el.querySelectorAll<HTMLElement>('*')].some((x) => x.scrollHeight > x.clientHeight + 1 || x.scrollWidth > x.clientWidth + 1);

function HoverTip({ text, full, children }: { text: ReactNode; full?: boolean; children: TipChild }) {
  const ref = useRef<HTMLElement>(null);
  const [open, setOpen] = useState(false);
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  const p = children.props;
  const state: ContextType<typeof TooltipTriggerStateContext> = { isOpen: open, open: () => setOpen(true), close: () => setOpen(false), shouldSkipAnimation: false };
  return (
    <>
      {cloneElement(children, {
        ref: (el: HTMLElement | null) => {
          ref.current = el;
          const r = p.ref;
          if (typeof r === 'function') r(el);
          else if (r && typeof r === 'object') (r as { current: unknown }).current = el;
        },
        onPointerEnter: (e: PointerEvent) => {
          p.onPointerEnter?.(e);
          if (e.pointerType !== 'mouse') return;
          window.clearTimeout(timer.current);
          // A tip with the full text of a name says nothing new while the name is not cut
          if (full && !cut(ref.current)) return;
          timer.current = window.setTimeout(() => setOpen(true), TIP_DELAY);
        },
        // Pressing changes what is under the pointer (a scene opens, the map pans) without the pointer leaving, so the tip would stay where it was
        onPointerDown: (e: PointerEvent) => {
          p.onPointerDown?.(e);
          window.clearTimeout(timer.current);
          setOpen(false);
        },
        onPointerLeave: (e: PointerEvent) => {
          p.onPointerLeave?.(e);
          window.clearTimeout(timer.current);
          setOpen(false);
        },
        children: full ? p.children : <>{p.children}<span className="sr-only">{text}</span></>,
      })}
      {/* A Tooltip outside TooltipTrigger still reads its state from this context while it is open */}
      <TooltipTriggerStateContext.Provider value={state}>
        <Tooltip triggerRef={ref} offset={6} className={TIP}>{text}</Tooltip>
      </TooltipTriggerStateContext.Provider>
    </>
  );
}
