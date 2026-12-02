// 編集モード（chiken serve --edit）の仕組み。データをサーバーから読み、書き換えを頼み、終わったら読み直す。
// 書き出した HTML（__EDIT__ が false）では、ここは使われない。

import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import type { Payload } from '../schema/types';
import { L } from './model/i18n';

export interface Edit {
  run: (argv: string[]) => Promise<boolean>; // CLI と同じ引数の並び（chiken を除く）。サーバーが CLI の命令の表で流す
  exec: (argv: string[]) => Promise<{ ok: boolean; result?: unknown }>; // run と同じで、命令の結果（作った項目の ID など）も返す
  busy: boolean;
  message: { ok: boolean; text: string } | null;
  clear: () => void;
  open: ((id: string) => void) | null; // データフォルダのファイルを OS の既定のアプリで開く
  file: (id: string) => string | undefined; // データフォルダからの相対パス
}

// サーバーが画面の HTML に埋めたトークン。API を呼ぶたびに送る（node/serve.ts）
const headers: Record<string, string> = { 'x-chiken-token': document.querySelector<HTMLMetaElement>('meta[name="chiken-token"]')?.content ?? '' };

const Ctx = createContext<Edit | null>(null);
// 編集できるときだけ値を返す。書き出した HTML と、--edit なしで開いたときは null
export const useEdit = () => useContext(Ctx);

export function EditRoot({ children }: { children: (p: Payload) => ReactNode }) {
  const [p, setP] = useState<Payload | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<Edit['message']>(null);
  const [failed, setFailed] = useState<string | null>(null);
  const load = useCallback(async () => {
    try {
      const r = await fetch('/api/payload', { headers });
      if (!r.ok) throw new Error(`${r.status} ${(await r.json().catch(() => ({}))).error ?? ''}`);
      setP(await r.json());
    } catch (e) {
      setFailed((e as Error).message);
    }
  }, []);
  useEffect(() => { void load(); }, [load]);
  // 撮る道具（tools/shots.ts）が待つ印。データを読んだら data-ready を上げ、書き戻しの間は data-busy を付ける
  useEffect(() => { if (p) { const el = document.documentElement; el.dataset.ready = String(Number(el.dataset.ready ?? 0) + 1); } }, [p]);
  useEffect(() => { document.documentElement.toggleAttribute('data-busy', busy); }, [busy]);
  // serve --watch のとき、画面を組み立て直したら読み直す
  useEffect(() => {
    if (!document.querySelector('meta[name="chiken-watch"]')) return;
    let first: number | null = null;
    const t = window.setInterval(async () => {
      const v = await fetch('/api/version', { headers }).then((r) => r.json() as Promise<{ version: number }>).then((x) => x.version).catch(() => null);
      if (v === null) return;
      if (first === null) first = v;
      else if (v !== first) location.reload();
    }, 700);
    return () => window.clearInterval(t);
  }, []);
  const exec = useCallback(async (argv: string[]) => {
    setBusy(true);
    try {
      const r = await fetch('/api/op', { method: 'POST', headers: { ...headers, 'content-type': 'application/json' }, body: JSON.stringify({ argv }) });
      const body = await r.json() as { ok?: boolean; result?: unknown; error?: string; errors?: string[] };
      if (!r.ok || !body.ok) {
        setMessage({ ok: false, text: body.error ?? L.edit.rolledBack((body.errors ?? []).join(' / ')) });
        return { ok: false };
      }
      setMessage({ ok: true, text: L.edit.written });
      await load();
      return { ok: true, result: body.result };
    } catch (e) {
      setMessage({ ok: false, text: L.edit.unreachable((e as Error).message) });
      return { ok: false };
    } finally {
      setBusy(false);
    }
  }, [load]);
  const run = useCallback(async (argv: string[]) => (await exec(argv)).ok, [exec]);
  if (failed) return <p className="p-8 text-ink2">{L.edit.loadFailed(failed)}</p>;
  if (!p) return <p className="p-8 text-ink2">{L.edit.loading}</p>;
  const info = p.edit;
  const value: Edit | null = info ? {
    run, exec, busy, message, clear: () => setMessage(null),
    open: (id) => { void fetch('/api/open', { method: 'POST', headers: { ...headers, 'content-type': 'application/json' }, body: JSON.stringify({ id }) }); },
    file: (id) => info.files[id],
  } : null;
  return <Ctx.Provider value={value}>{children(p)}</Ctx.Provider>;
}
