// The machinery of edit mode (chiken serve --edit). Reads data from the server, requests writes, and reloads after them.
// Not used in exported HTML (__EDIT__ is false).

import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import type { Payload } from '../schema/types';
import { L } from './model/i18n';

export interface Edit {
  run: (argv: string[]) => Promise<boolean>; // The same arguments as the CLI (without chiken). The server runs them through the CLI command table
  exec: (argv: string[]) => Promise<{ ok: boolean; result?: unknown }>; // Same as run, and also returns the command result (such as the ID of the created item)
  busy: boolean;
  message: { ok: boolean; text: string } | null;
  clear: () => void;
  open: ((id: string) => void) | null; // Opens the file in the data folder with the OS default app
  file: (id: string) => string | undefined; // Path relative to the data folder
}

// The token the server embedded in the screen HTML. Sent with every API call (node/serve.ts)
const headers: Record<string, string> = { 'x-chiken-token': document.querySelector<HTMLMetaElement>('meta[name="chiken-token"]')?.content ?? '' };

const Ctx = createContext<Edit | null>(null);
// Returns a value only when editing is possible. null in exported HTML and when opened without --edit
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
  // Signals the screenshot tool (tools/shots.ts) waits for. data-ready goes up once data is read, data-busy is set during writes
  useEffect(() => { if (p) { const el = document.documentElement; el.dataset.ready = String(Number(el.dataset.ready ?? 0) + 1); } }, [p]);
  useEffect(() => { document.documentElement.toggleAttribute('data-busy', busy); }, [busy]);
  // With serve --watch, reload when the screen is rebuilt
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
