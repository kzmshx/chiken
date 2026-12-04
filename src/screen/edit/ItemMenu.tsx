// The menu at the end of the ID row of a detail panel in edit mode (ADR-0059): remove the item, fold an action into another, or turn an action into an approach.
// Each one first says what will change, and runs only when that is pressed. Removing stops while something is under the item as its main parent, as the CLI does.
// The user presses them on the screen, so an item of the user's own is folded or renamed without the stop the CLI keeps for AI (--force)

import { useState } from 'react';
import { Ellipsis } from 'lucide-react';
import { useEdit } from './edit';
import { useStore } from '../state/state';
import { L } from '../data/i18n';
import { cx, IdPill } from '../parts/ui';
import { PopoverButton, SearchPick } from '../controls/controls';
import { Buttons, FIELD } from './Drafts';
import { isQuestionId, levelOf } from '../../domain/levels';
import type { Model } from '../data/map';

type Step = 'menu' | 'remove' | 'fold' | 'promote';
const kindOf = (id: string) => (isQuestionId(id) ? 'question' : levelOf(id));
const ITEM = 'block w-full rounded-md px-2 py-1.5 text-left text-[13px] text-ink hover:bg-sunken';

// What stops removing: the items whose main parent is this one
function heldBy(m: Model, id: string): string[] {
  const d = m.d;
  return [
    ...d.approaches.filter((x) => x.problem === id).map((x) => x.id),
    ...d.actions.filter((a) => a.problem === id || a.approach === id || a.goal === id).map((a) => a.id),
    ...d.questions.filter((q) => q.problem === id || q.approach === id || q.goal === id).map((q) => q.id),
  ];
}

export function ItemMenu({ id }: { id: string }) {
  const e = useEdit();
  if (!e || !kindOf(id)) return null;
  return (
    <PopoverButton label={L.edit.more} title={L.edit.more} button={<><Ellipsis size={14} aria-hidden /><span className="sr-only">{L.edit.more}</span></>} className="inline-grid size-6 place-items-center rounded-md text-ink2 hover:bg-sunken hover:text-ink aria-expanded:bg-sunken aria-expanded:text-ink">
      {(close) => <MenuBody id={id} close={close} />}
    </PopoverButton>
  );
}

function MenuBody({ id, close }: { id: string; close: () => void }) {
  const e = useEdit()!;
  const { m, select } = useStore();
  const [step, setStep] = useState<Step>('menu');
  const [into, setInto] = useState('');
  const [name, setName] = useState('');
  const kind = kindOf(id)!;
  const a = m.actionById.get(id);
  const held = heldBy(m, id);
  const done = async (argv: string[], next: (r: Record<string, unknown>) => string | null) => {
    const r = await e.exec(argv);
    if (!r.ok) return;
    close();
    const to = next((r.result ?? {}) as Record<string, unknown>);
    if (to) select({ k: levelOf(to) === 'approach' ? 'approach' : 'action', id: to });
    else select({ k: 'root' });
  };
  if (step === 'menu') return (
    <div className="grid w-[240px] gap-0.5 p-1.5">
      {a && !a.approach && !a.goal && <button type="button" className={ITEM} onClick={() => setStep('promote')}>{L.edit.promote}</button>}
      {a && <button type="button" className={ITEM} onClick={() => setStep('fold')}>{L.edit.fold}</button>}
      <button type="button" className={cx(ITEM, 'text-ink')} onClick={() => setStep('remove')}>{L.edit.remove(id)}</button>
    </div>
  );
  const head = (title: string, pill = true) => <span className="flex items-center gap-1.5 text-[12px] font-semibold text-ink">{pill && <IdPill code={id} />}{title}</span>;
  if (step === 'remove') return (
    <form className="grid w-[320px] gap-2 p-3" onSubmit={(ev) => { ev.preventDefault(); if (!held.length) void done([kind, 'rm', id], () => null); }}>
      {head(L.edit.remove(id), false)}
      <p className="text-[12px] leading-[1.7] text-ink2">{held.length ? L.edit.removeHeld(held.join(', ')) : L.edit.removeNote}</p>
      <Buttons ok={L.edit.doRemove} disabled={e.busy || held.length > 0} onCancel={close} />
    </form>
  );
  if (step === 'fold') {
    // Actions under the same main problem (or with no problem) come first, as folding is for actions that overlap
    const pid = a ? m.problemOf(a) : undefined;
    const options = m.d.actions.filter((x) => x.id !== id).sort((x, y) => Number(m.problemOf(y) === pid) - Number(m.problemOf(x) === pid)).map((x): [string, string] => [x.id, `${x.id} ${x.name}`]);
    return (
      <form className="grid w-[360px] gap-2 p-3" onSubmit={(ev) => { ev.preventDefault(); if (into) void done(['action', 'fold', id, '--into', into, '--force'], () => into); }}>
        {head(L.edit.fold)}
        <SearchPick label={L.edit.foldInto} placeholder={L.edit.foldInto} options={options} value={into} onPick={setInto} />
        <p className="text-[12px] leading-[1.7] text-ink2">{L.edit.foldNote}</p>
        <Buttons ok={L.edit.doFold} disabled={e.busy || !into} onCancel={close} />
      </form>
    );
  }
  const n = name.trim();
  return (
    <form className="grid w-[360px] gap-2 p-3" onSubmit={(ev) => { ev.preventDefault(); void done(['action', 'promote', id, ...(n ? [`--name=${n}`, '--force'] : [])], (r) => (typeof r.approach === 'string' ? r.approach : null)); }}>
      {head(L.edit.promote)}
      <p className="text-[12px] leading-[1.7] text-ink2">{L.edit.promoteNote}</p>
      <input aria-label={L.edit.promoteName} placeholder={L.edit.promoteName} value={name} onChange={(ev) => setName(ev.target.value)} className={FIELD} />
      <Buttons ok={L.edit.doPromote} disabled={e.busy} onCancel={close} />
    </form>
  );
}
