// 編集モードの Goal のページの操作（ADR-0037）。構想と Goal のカードの取っ手から線を伸ばし、行き先のカードの横で理由を書いて結ぶ。
// 構想から「新しい Goal」の受け口へ伸ばすと書きかけのカードで Goal を立て、Goal から「新しい課題」の受け口へ伸ばすと課題を足して束ねる。押したまま動かして離しても、押して離してから行き先を押してもよい。Esc でやめる。
// 編集モードでないときは何も描かない。書き換えは CLI と同じ命令（tag・link・goal add --grounds）に落とす

import { useCallback, useEffect, useRef, useState, type FormEvent, type PointerEvent as ReactPointerEvent } from 'react';
import { Plus } from 'lucide-react';
import { useEdit } from '../edit';
import { useStore } from '../state';
import { L } from '../model/i18n';
import { cx, IdPill } from './ui';
import { Select } from './EditControls';

// 新しい Goal・課題の受け口と書きかけのカードの印（data-node と data-drop に使う）
export const NEW_GOAL = '__new-goal';
export const NEW_PROBLEM = '__new-problem';
export const isNew = (id: string) => id === NEW_GOAL || id === NEW_PROBLEM;
// 構想から Goal へ伸ばすか（aim）、Goal から課題へ伸ばすか（goal）
export type Reach = 'aim' | 'goal';
export interface Reaching { from: string; kind: Reach; x: number; y: number; over?: string } // over: 指先が乗っている行き先。線はその左の縁につける
export interface Picked { from: string; kind: Reach; to: string }

// 行き先のカードには data-drop（ID）と data-drop-for（どちらから伸ばしたときの行き先か）を付ける
export const dropProps = (id: string, kind: Reach) => ({ 'data-drop': id, 'data-drop-for': kind });

export function useReach() {
  const [reaching, setReaching] = useState<Reaching | null>(null);
  const [picked, setPicked] = useState<Picked | null>(null);
  // ハンドラーは描き直しを待たずに今の状態を読む（離したあとの click が、終わった伸ばしを拾わないように）
  // pressed は取っ手を押したままか。押したまま動かしたときだけ moved にする（押して離してから動かすのは、行き先を押す前の動き）
  const cur = useRef<(Reaching & { sx: number; sy: number; pressed: boolean; moved: boolean }) | null>(null);
  const stop = useCallback(() => { cur.current = null; setReaching(null); }, []);
  const start = useCallback((from: string, kind: Reach, ev: ReactPointerEvent) => {
    if (ev.button !== 0) return;
    ev.preventDefault();
    cur.current = { from, kind, x: ev.clientX, y: ev.clientY, sx: ev.clientX, sy: ev.clientY, pressed: true, moved: false };
    setPicked(null);
    setReaching({ from, kind, x: ev.clientX, y: ev.clientY });
  }, []);
  // 取っ手をキーで押したとき。構想からはそのまま書きかけのカードを出す。Goal からは、指先で行き先を押す
  const startByKey = useCallback((from: string, kind: Reach, el: HTMLElement) => {
    if (kind === 'aim') { setPicked({ from, kind, to: NEW_GOAL }); return; }
    const r = el.getBoundingClientRect();
    cur.current = { from, kind, x: r.right, y: r.top, sx: r.right, sy: r.top, pressed: false, moved: false };
    setReaching({ from, kind, x: r.right, y: r.top });
  }, []);
  useEffect(() => {
    if (!reaching) return;
    const at = (x: number, y: number) => {
      const c = cur.current;
      const el = c && document.elementFromPoint(x, y)?.closest<HTMLElement>(`[data-drop][data-drop-for="${c.kind}"]`);
      return el?.dataset.drop;
    };
    const finish = (x: number, y: number) => {
      const c = cur.current;
      if (!c) return;
      const to = at(x, y);
      stop();
      if (to) setPicked({ from: c.from, kind: c.kind, to });
    };
    const move = (e: PointerEvent) => {
      const c = cur.current;
      if (!c) return;
      c.x = e.clientX; c.y = e.clientY;
      if (c.pressed && Math.hypot(e.clientX - c.sx, e.clientY - c.sy) > 6) c.moved = true;
      setReaching({ from: c.from, kind: c.kind, x: c.x, y: c.y, over: at(c.x, c.y) });
    };
    // 押したまま動かして離したら、そこで結ぶ。動かさずに離したら、次に押した所で結ぶ
    const up = (e: PointerEvent) => {
      const c = cur.current;
      if (!c?.pressed) return;
      c.pressed = false;
      if (c.moved) finish(e.clientX, e.clientY);
    };
    const click = (e: MouseEvent) => {
      const c = cur.current;
      if (!c) return;
      if (!c.moved && (e.target as HTMLElement).closest('[data-handle]')) return; // 取っ手を押して離した、その click
      e.preventDefault();
      e.stopPropagation(); // 行き先のカードを選ぶ動きにさせない
      finish(e.clientX, e.clientY);
    };
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') stop(); };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('click', click, true);
    window.addEventListener('keydown', key);
    return () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('click', click, true);
      window.removeEventListener('keydown', key);
    };
  }, [reaching !== null, stop]); // eslint-disable-line react-hooks/exhaustive-deps
  return { reaching, picked, start, startByKey, close: useCallback(() => setPicked(null), []) };
}

// カードの右の縁の取っ手。寄せたとき（とキーで選んだとき）だけ見せる
export function Handle({ id, kind, on, start, startByKey }: { id: string; kind: Reach; on: boolean } & Pick<ReturnType<typeof useReach>, 'start' | 'startByKey'>) {
  const e = useEdit();
  if (!e) return null;
  const label = kind === 'aim' ? L.edit.setGoal : L.edit.bindProblems;
  return (
    <button
      type="button"
      data-handle
      aria-label={label}
      title={label}
      disabled={e.busy}
      onPointerDown={(ev) => start(id, kind, ev)}
      onClick={(ev) => { if (ev.detail === 0) startByKey(id, kind, ev.currentTarget); }}
      className={cx('absolute -right-[11px] top-[17px] z-10 grid size-[22px] touch-none place-items-center rounded-full border border-ink bg-surface text-ink shadow-[0_1px_4px_var(--ring)] transition-opacity hover:bg-ink hover:text-surface focus-visible:opacity-100 group-hover:opacity-100', on ? 'opacity-100' : 'opacity-0')}
    >
      <Plus size={13} strokeWidth={2.5} aria-hidden />
    </button>
  );
}

// 新しい Goal・課題の受け口。伸ばしている間だけ、立てたあとに入る位置に出す
export function NewDrop({ kind }: { kind: Reach }) {
  const id = kind === 'aim' ? NEW_GOAL : NEW_PROBLEM;
  return (
    <div data-node={id} {...dropProps(id, kind)} className="grid min-h-[64px] place-items-center rounded-xl border border-dashed border-ink px-3.5 py-2.5 text-center text-[12px] text-ink2 hover:bg-sunken">
      <span className="inline-flex items-center gap-1 font-semibold text-ink"><Plus size={13} aria-hidden />{kind === 'aim' ? L.edit.newGoal : L.edit.newProblem}</span>
      <span>{kind === 'aim' ? L.edit.newGoalDrop : L.edit.newProblemDrop}</span>
    </div>
  );
}

const FIELD = 'min-w-0 rounded-lg border border-hair bg-surface px-2 py-1.5 text-[13px] leading-[1.5] text-ink placeholder:text-ink2 hover:border-axis focus:border-ink focus:outline-none';
const BTN = 'inline-flex h-7 items-center rounded-lg px-2.5 text-[12px] disabled:opacity-50';

function Buttons({ ok, disabled, onCancel }: { ok: string; disabled: boolean; onCancel: () => void }) {
  return (
    <div className="flex justify-end gap-2">
      <button type="button" onClick={onCancel} className={cx(BTN, 'border border-hair text-ink2 hover:text-ink')}>{L.edit.cancel}</button>
      <button type="submit" disabled={disabled} className={cx(BTN, 'bg-ink font-semibold text-surface')}>{ok}</button>
    </div>
  );
}

// Esc でやめる。Enter（Shift なし）で送る
const keys = (onCancel: () => void) => (ev: React.KeyboardEvent<HTMLElement>) => {
  if (ev.key === 'Escape') { ev.preventDefault(); onCancel(); }
  const t = ev.target;
  if (ev.key === 'Enter' && !ev.shiftKey && !ev.nativeEvent.isComposing && t instanceof HTMLTextAreaElement) { ev.preventDefault(); t.form?.requestSubmit(); }
};

// 行き先のカードの横に出す理由の欄。結び済みなら今の理由を入れておき、書き換えにも使う。Goal と課題の理由は必須
export function ReasonForm({ picked, onClose }: { picked: Picked; onClose: () => void }) {
  const e = useEdit();
  const { m } = useStore();
  const goal = picked.kind === 'goal';
  const now = goal
    ? m.d.goalLinks.find((l) => l.goal === picked.from && l.problem === picked.to)?.reason
    : m.d.insightLinks.find((l) => l.insight === picked.from && l.to === picked.to)?.reason;
  const [reason, setReason] = useState(now ?? '');
  if (!e) return null;
  const r = reason.trim();
  const submit = async (ev: FormEvent) => {
    ev.preventDefault();
    if (goal && !r) return;
    const argv = goal ? ['link', '--from', picked.from, '--to', picked.to, `--reason=${r}`] : ['tag', picked.from, picked.to, ...(r ? [`--reason=${r}`] : [])];
    if (await e.run(argv)) onClose();
  };
  return (
    <form onSubmit={(ev) => void submit(ev)} onKeyDown={keys(onClose)} className="grid gap-2 rounded-xl border border-ink bg-surface p-3 shadow-[0_8px_24px_var(--ring)]">
      <span className="flex min-w-0 items-center gap-1.5 text-[12px] text-ink2"><IdPill code={goal ? picked.from : picked.to} />{goal && <><span aria-hidden>→</span><IdPill code={picked.to} /></>}</span>
      <textarea autoFocus rows={2} aria-label={goal ? L.edit.bindReason : L.edit.aimReason} placeholder={goal ? L.edit.bindReason : L.edit.aimReason} value={reason} onChange={(ev) => setReason(ev.target.value)} className={cx(FIELD, 'resize-y')} />
      <Buttons ok={L.edit.bind} disabled={e.busy || (goal && !r)} onCancel={onClose} />
    </form>
  );
}

// 書きかけの Goal のカード。構想から立てる Goal は本人が書いたもの（origin: self）で、状態は候補（goal add の既定）
export function GoalDraft({ from, onClose }: { from: string; onClose: () => void }) {
  const e = useEdit();
  const { select } = useStore();
  const [name, setName] = useState('');
  const [kind, setKind] = useState<'improve' | 'keep'>('improve');
  const [state, setState] = useState('');
  const [reason, setReason] = useState('');
  if (!e) return null;
  const n = name.trim();
  const submit = async (ev: FormEvent) => {
    ev.preventDefault();
    if (!n) return;
    const st = state.trim();
    const made = await e.exec(['goal', 'add', `--name=${n}`, `--kind=${kind}`, '--origin=self', `--grounds=${from}`, ...(st ? [`--state=${st}`] : [])]);
    const id = (made.result as { id?: string } | undefined)?.id;
    if (!made.ok || !id) return;
    // 理由は 2 回目の書き換えで書く。失敗しても Goal と結び付きは残り、理由が欠けるだけ
    if (reason.trim()) await e.run(['tag', from, id, `--reason=${reason.trim()}`]);
    onClose();
    select({ k: 'goal', id });
  };
  return (
    <form data-node={NEW_GOAL} onSubmit={(ev) => void submit(ev)} onKeyDown={keys(onClose)} className="grid gap-2 rounded-xl border border-dashed border-ink bg-surface p-3">
      <span className="flex items-center gap-1.5 text-[12px] font-semibold text-ink"><Plus size={13} aria-hidden />{L.edit.newGoal}</span>
      <input autoFocus aria-label={L.edit.goalName} placeholder={L.edit.goalName} value={name} onChange={(ev) => setName(ev.target.value)} className={cx(FIELD, 'font-semibold')} />
      <Select label={L.edit.kind} value={kind} options={Object.entries(L.goalKind) as ['improve' | 'keep', string][]} onChange={setKind} className="justify-self-start" />
      <textarea rows={2} aria-label={L.edit.goalState} placeholder={L.edit.goalState} value={state} onChange={(ev) => setState(ev.target.value)} className={cx(FIELD, 'resize-y')} />
      <textarea rows={2} aria-label={L.edit.aimReason} placeholder={L.edit.aimReason} value={reason} onChange={(ev) => setReason(ev.target.value)} className={cx(FIELD, 'resize-y')} />
      <Buttons ok={L.edit.create} disabled={e.busy || !n} onCancel={onClose} />
    </form>
  );
}

// 書きかけの課題のカード。Goal から足す課題は本人が書いたもの（origin: self）で、同じ書き換えでその Goal に束ねる（理由は必須）。
// 画面で書くのは名前・領域・今の状態だけ。気にしていることと自分の見立ては、詳細の欄の「ファイルを開く」で書く
export function ProblemDraft({ goal, onClose }: { goal: string; onClose: () => void }) {
  const e = useEdit();
  const { m, select } = useStore();
  const [name, setName] = useState('');
  const [area, setArea] = useState(m.d.areas[0]?.id ?? '');
  const [now, setNow] = useState('');
  const [reason, setReason] = useState('');
  if (!e) return null;
  const n = name.trim(), w = now.trim(), r = reason.trim();
  const submit = async (ev: FormEvent) => {
    ev.preventDefault();
    if (!n || !w || !r || !area) return;
    const made = await e.exec(['problem', 'add', `--name=${n}`, `--area=${area}`, `--now=${w}`, '--origin=self', `--goal=${goal}`, `--reason=${r}`]);
    const id = (made.result as { id?: string } | undefined)?.id;
    if (!made.ok || !id) return;
    onClose();
    select({ k: 'problem', id });
  };
  return (
    <form data-node={NEW_PROBLEM} onSubmit={(ev) => void submit(ev)} onKeyDown={keys(onClose)} className="grid gap-2 rounded-xl border border-dashed border-ink bg-surface p-3">
      <span className="flex items-center gap-1.5 text-[12px] font-semibold text-ink"><Plus size={13} aria-hidden />{L.edit.newProblem}<span aria-hidden className="font-normal text-ink2">←</span><IdPill code={goal} /></span>
      <input autoFocus aria-label={L.edit.problemName} placeholder={L.edit.problemName} value={name} onChange={(ev) => setName(ev.target.value)} className={cx(FIELD, 'font-semibold')} />
      <Select label={L.edit.area} value={area} options={m.d.areas.map((a): [string, string] => [a.id, a.name])} onChange={setArea} className="justify-self-start" />
      <textarea rows={2} aria-label={L.edit.problemNow} placeholder={L.edit.problemNow} value={now} onChange={(ev) => setNow(ev.target.value)} className={cx(FIELD, 'resize-y')} />
      <textarea rows={2} aria-label={L.edit.bindReason} placeholder={L.edit.bindReason} value={reason} onChange={(ev) => setReason(ev.target.value)} className={cx(FIELD, 'resize-y')} />
      <Buttons ok={L.edit.add} disabled={e.busy || !n || !w || !r || !area} onCancel={onClose} />
    </form>
  );
}
