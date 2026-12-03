// The base of the control parts (ADR-0040). Only this file reads React Aria Components; the rest of the screen uses the wrappers here.
// The shape of the wrappers (what goes in, what comes out) belongs to chiken; the library underneath is treated as replaceable.
// Open options, popovers and dialogs are drawn right under body, so colors come from the :root variables (bg-surface, etc.).

import { useState, type ReactNode } from 'react';
import { Check, ChevronDown } from 'lucide-react';
import {
  Button,
  ComboBox,
  Dialog,
  DialogTrigger,
  I18nProvider,
  Input,
  ListBox,
  ListBoxItem,
  Modal,
  ModalOverlay,
  Popover,
  Select,
  SelectValue,
} from 'react-aria-components';
import { L } from '../model/i18n';

const join = (...xs: (string | false | undefined)[]) => xs.filter(Boolean).join(' ');

// Passes the screen language to the parts. Words inside the parts (screen reader announcements, empty selection) and formats follow it. The source of the screen words is the catalog in schema/i18n
export function Locale({ children }: { children: ReactNode }) {
  return <I18nProvider locale={L.lang === 'en' ? 'en-US' : 'ja-JP'}>{children}</I18nProvider>;
}

const POPOVER = 'z-40 rounded-xl border border-hair bg-surface shadow-[0_8px_24px_var(--ring)] outline-none';
const LIST = 'max-h-72 min-w-(--trigger-width) overflow-auto p-1 outline-none';
const ITEM = 'flex cursor-default items-center justify-between gap-3 rounded-lg px-2 py-1.5 text-[13px] text-ink outline-none data-[focused]:bg-sunken data-[disabled]:text-ink2 data-[disabled]:opacity-60';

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

// Picks a value. With children, they (a badge, etc.) become the entry that opens it. Without, it shows the selected value and an open mark
export function Choice<T extends string>({ label, value, options, onChange, placeholder, disabled, className, children }: {
  label: string;
  value: T | '';
  options: [T | '', string, boolean?][];
  onChange: (v: T | '') => void;
  placeholder?: string;
  disabled?: boolean;
  className?: string;
  children?: ReactNode;
}) {
  return (
    <Select aria-label={label} selectedKey={toKey(value)} onSelectionChange={(k) => { if (k !== null && fromKey(String(k)) !== value) onChange(fromKey(String(k)) as T | ''); }} isDisabled={disabled} placeholder={placeholder} className="inline-flex min-w-0 max-w-full">
      <Button className={join('min-w-0 max-w-full cursor-pointer outline-none data-[focus-visible]:shadow-[0_0_0_2px_var(--ink)] data-[disabled]:cursor-default data-[disabled]:opacity-50', className)}>
        {children ?? (
          <>
            <SelectValue className="truncate data-[placeholder]:text-ink2" />
            <ChevronDown size={14} className="shrink-0 text-ink2" aria-hidden />
          </>
        )}
      </Button>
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
export function PopoverButton({ label, title, button, className, children }: { label: string; title?: string; button: ReactNode; className?: string; children: ReactNode }) {
  return (
    <DialogTrigger>
      <Button className={join('outline-none data-[focus-visible]:shadow-[0_0_0_2px_var(--ink)]', className)}>
        <span title={title} className="contents">{button}</span>
      </Button>
      <Popover placement="bottom start" offset={8} className={POPOVER}>
        <Dialog aria-label={label} className="outline-none">{children}</Dialog>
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
