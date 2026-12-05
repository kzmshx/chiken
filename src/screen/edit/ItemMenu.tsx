// The menu at the end of the ID row of a detail panel in edit mode (ADR-0059): remove the item, fold an action into another, or turn an action into an approach.
// Each one first says what will change, and runs only when that is pressed. Removing stops while something is under the item as its main parent, as the CLI does,
// and lists the links other items hold to it, which go with it; the insight links among them can be moved to another item instead (ADR-0066).
// The user presses them on the screen, so an item of the user's own is folded or renamed without the stop the CLI keeps for AI (--force)

import { useState } from 'react';
import { Ellipsis, Trash2 } from 'lucide-react';
import { useEdit } from './edit';
import { useStore } from '../state/state';
import { L } from '../data/i18n';
import { cx, IdPill } from '../parts/ui';
import { PopoverButton, SearchPick } from '../controls/controls';
import { Buttons, FIELD } from './Drafts';
import { isQuestionId, levelOf } from '../../domain/levels';
import { linksHeldTo } from '../../domain/lost-links';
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
    <PopoverButton label={L.edit.more} title={L.edit.more} placement="bottom end" button={<><Ellipsis size={14} aria-hidden /><span className="sr-only">{L.edit.more}</span></>} className="inline-grid size-6 place-items-center rounded-md text-ink2 hover:bg-sunken hover:text-ink aria-expanded:bg-sunken aria-expanded:text-ink">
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
      {/* Removing comes last, apart from the others, with its own mark; it still asks before anything goes */}
      {a && <span aria-hidden className="mx-2 my-1 h-px bg-hair" />}
      <button type="button" className={cx(ITEM, 'inline-flex items-center gap-2 text-ink')} onClick={() => setStep('remove')}><Trash2 size={14} aria-hidden />{L.edit.remove(id)}</button>
    </div>
  );
  const head = (title: string, pill = true) => <span className="flex items-center gap-1.5 text-[12px] font-semibold text-ink">{pill && <IdPill code={id} />}{title}</span>;
  if (step === 'remove') {
    // The links that go with it. Pressing remove after seeing them is the --force of the CLI
    const links = held.length ? [] : linksHeldTo(m.d, id);
    const grounds = links.filter((l) => l.kind === 'insight');
    const left = into ? links.filter((l) => l.kind !== 'insight') : links;
    const options = [...m.d.goals, ...m.d.problems, ...m.d.approaches, ...m.d.actions, ...m.d.questions].filter((x) => x.id !== id).map((x): [string, string] => [x.id, `${x.id} ${x.name}`]);
    return (
      <form className="grid w-[360px] gap-2 p-3" onSubmit={(ev) => { ev.preventDefault(); if (!held.length) void done([kind, 'rm', id, ...(into ? ['--into', into] : []), ...(links.length ? ['--force'] : [])], () => null); }}>
        {head(L.edit.remove(id), false)}
        <p className="text-[12px] leading-[1.7] text-ink2">{held.length ? L.edit.removeHeld(held.join(', ')) : links.length ? L.edit.removeDrops(left.length) : L.edit.removeNote}</p>
        {left.length > 0 && (
          <ul className="grid max-h-40 gap-1 overflow-y-auto text-[12px] leading-[1.5]">
            {left.map((l) => <li key={`${l.owner}|${l.kind}`} className="border-l-2 border-axis pl-2"><span className="font-semibold tabular-nums">{l.owner}</span> <span className="text-ink2">{L.edit.dropKind(l.kind)}</span>{l.reason && <span className="block text-ink2">{l.reason}</span>}</li>)}
          </ul>
        )}
        {grounds.length > 0 && (
          <>
            <SearchPick label={L.edit.removeInto(grounds.length)} placeholder={L.edit.removeInto(grounds.length)} options={options} value={into} onPick={setInto} />
            <p className="text-[12px] leading-[1.7] text-ink2">{into ? L.edit.removeMoved(grounds.length, into) : L.edit.removeIntoNote}</p>
          </>
        )}
        <Buttons ok={L.edit.doRemove} disabled={e.busy || held.length > 0} onCancel={close} />
      </form>
    );
  }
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
