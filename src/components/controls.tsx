// 操作の部品の土台（ADR-0040）。React Aria Components を読むのはこのファイルだけにし、画面のほかの場所はここの包みを使う。
// 包みの形（何を渡すと何が出るか）は chiken のもので、下のライブラリは差し替えられる値として扱う。
// 開いた選択肢・ポップオーバー・窓は body の直下に描かれるので、色は :root の変数（bg-surface など）から取る。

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

// 画面の言語を部品に渡す。部品の中の言葉（読み上げの知らせ、選択の空のとき）と書式がこの言語になる。画面の言葉の正本は schema/i18n のカタログ
export function Locale({ children }: { children: ReactNode }) {
  return <I18nProvider locale={L.lang === 'en' ? 'en-US' : 'ja-JP'}>{children}</I18nProvider>;
}

const POPOVER = 'z-40 rounded-xl border border-hair bg-surface shadow-[0_8px_24px_var(--ring)] outline-none';
const LIST = 'max-h-72 min-w-(--trigger-width) overflow-auto p-1 outline-none';
const ITEM = 'flex cursor-default items-center justify-between gap-3 rounded-lg px-2 py-1.5 text-[13px] text-ink outline-none data-[focused]:bg-sunken data-[disabled]:text-ink2 data-[disabled]:opacity-60';

// 値の '' は「選んでいない・すべて」。ライブラリの ID に空の文字を渡さないよう、中で置き換える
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

// 値を選ぶ。children を渡すと、それ（バッジなど）がそのまま開く入口になる。渡さなければ、選んだ値と開く印を出す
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

// 打って絞り込み、選ぶ。value を渡すと選んだものを持ち続け（つなぐ先を選んでから種類と理由を書くとき）、渡さなければ選ぶたびに空に戻す（その場で足すとき）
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
  // その場で足す欄は、選んだら作り直して空に戻す（欄の文字を外から書き換えると、フォーカスがある間に一覧が開き直すため）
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
      // 選ぶたびに空に戻す欄は、打ったときだけ開く（選んだあとに開き直して、画面のほかの場所を覆わない）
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

// ボタンで開くポップオーバー。外を押すか Esc で閉じ、フォーカスはボタンに戻る。ボタンには開いている間 aria-expanded が付くので、見た目は aria-expanded: で変える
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

// 画面を覆う窓。Esc で閉じ、開いている間はフォーカスを中に閉じ込め、閉じたら開く前の場所に戻す。外を押して閉じるかは children が決める
export function Overlay({ label, onClose, children, className }: { label: string; onClose: () => void; children: ReactNode; className?: string }) {
  return (
    <ModalOverlay isOpen onOpenChange={(open) => { if (!open) onClose(); }} className={join('fixed inset-0 z-50', className)}>
      <Modal className="size-full outline-none">
        <Dialog aria-label={label} className="size-full outline-none">{children}</Dialog>
      </Modal>
    </ModalOverlay>
  );
}
