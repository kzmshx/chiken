// 図の中だけを動かす枠の操作。ドラッグで動かし、2 本指のスクロール・ホイール・ピンチで拡大縮小する。Shift とスクロールでも動かせる。
// 枠やカードをダブルクリックすると、そこに寄る。
// マップの図（課題とアクション）で同じものを使う。

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import type React from 'react';

export type View = { x: number; y: number; k: number };
const MIN = 0.1;
const MAX = 2;

export function usePanZoom(width: number) {
  const box = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null); // 動かす中身。操作の途中は React を通さず、この要素の transform だけを書き換える
  const [view, setViewState] = useState<View>({ x: 0, y: 0, k: 1 });
  const cur = useRef<View>(view);
  const timer = useRef<number | undefined>(undefined);
  // 操作の途中は描き直さない（カードが多い図で、1 動きごとに全体を描き直すともたつくため）。止まってから状態に移す
  const setView = useCallback((next: View | ((v: View) => View), now = false) => {
    const v = typeof next === 'function' ? next(cur.current) : next;
    cur.current = v;
    if (stage.current) stage.current.style.transform = `translate(${v.x}px, ${v.y}px) scale(${v.k})`;
    window.clearTimeout(timer.current);
    if (now) setViewState(v);
    else timer.current = window.setTimeout(() => setViewState(cur.current), 120);
  }, []);
  const transform = () => `translate(${cur.current.x}px, ${cur.current.y}px) scale(${cur.current.k})`;
  const fit = useCallback(() => {
    const el = box.current;
    if (!el) return;
    const k = Math.min(1, Math.max(MIN, (el.clientWidth - 16) / width));
    setView({ k, x: Math.max(0, (el.clientWidth - width * k) / 2), y: 0 }, true);
  }, [width, setView]);
  useLayoutEffect(() => { fit(); }, [fit]);

  // 拡大縮小は、指している点を動かさないように行う
  const zoomAt = (k2: number, cx0: number, cy0: number) => {
    setView((v) => {
      const k = Math.min(MAX, Math.max(MIN, k2));
      return { k, x: cx0 - ((cx0 - v.x) * k) / v.k, y: cy0 - ((cy0 - v.y) * k) / v.k };
    });
  };
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const wheel = (e: WheelEvent) => {
      e.preventDefault();
      const r = el.getBoundingClientRect();
      // 2 本指のスクロールとホイールは拡大縮小（地図と同じ）。ピンチは ctrlKey が付いて細かい値で来る。Shift を押しながらなら動かす
      if (!e.shiftKey) {
        setView((v) => {
          const rate = e.ctrlKey || e.metaKey ? 0.01 : e.deltaMode === 1 ? 0.05 : 0.002;
          const k = Math.min(MAX, Math.max(MIN, v.k * Math.exp(-e.deltaY * rate)));
          const cx0 = e.clientX - r.left;
          const cy0 = e.clientY - r.top;
          return { k, x: cx0 - ((cx0 - v.x) * k) / v.k, y: cy0 - ((cy0 - v.y) * k) / v.k };
        });
      } else {
        setView((v) => ({ ...v, x: v.x - (e.deltaX || e.deltaY), y: v.y - (e.deltaX ? e.deltaY : 0) }));
      }
    };
    el.addEventListener('wheel', wheel, { passive: false });
    return () => el.removeEventListener('wheel', wheel);
  }, []);

  // ドラッグで動かす。4px 以上動いたらドラッグとみなし、カードの押下を取り消す
  const drag = useRef<{ x: number; y: number; vx: number; vy: number; moved: boolean } | null>(null);
  const handlers = {
    onPointerDown: (e: React.PointerEvent) => {
      if (e.button !== 0) return;
      drag.current = { x: e.clientX, y: e.clientY, vx: cur.current.x, vy: cur.current.y, moved: false };
    },
    onPointerMove: (e: React.PointerEvent) => {
      const d = drag.current;
      if (!d) return;
      const dx = e.clientX - d.x;
      const dy = e.clientY - d.y;
      if (!d.moved && Math.hypot(dx, dy) < 4) return;
      if (!d.moved) { d.moved = true; (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId); }
      setView((v) => ({ ...v, x: d.vx + dx, y: d.vy + dy }));
    },
    onPointerUp: () => { setTimeout(() => { drag.current = null; }, 0); },
    onPointerCancel: () => { setTimeout(() => { drag.current = null; }, 0); },
    onClickCapture: (e: React.MouseEvent) => { if (drag.current?.moved) { e.stopPropagation(); e.preventDefault(); } },
    // ダブルクリックで、その枠（領域・課題）やカードに寄る。寄せる範囲は data-zoom="x,y,w,h"（図の座標）で受け取る
    onDoubleClick: (e: React.MouseEvent) => {
      const t = e.target instanceof Element ? e.target.closest<HTMLElement>('[data-zoom]') : null;
      if (!t?.dataset.zoom) return;
      const [x, y, w, h] = t.dataset.zoom.split(',').map(Number);
      focusRect({ x, y, w, h });
    },
  };

  // 選んだものが見えなければ、真ん中に寄せる
  const reveal = (p: { x: number; y: number } | null | undefined, w: number, h: number) => {
    const el = box.current;
    if (!p || !el) return;
    setView((v) => {
      const sx = v.x + p.x * v.k;
      const sy = v.y + p.y * v.k;
      const inside = sx >= 0 && sy >= 0 && sx + w * v.k <= el.clientWidth && sy + h * v.k <= el.clientHeight;
      return inside ? v : { ...v, x: el.clientWidth / 2 - (p.x + w / 2) * v.k, y: el.clientHeight / 2 - (p.y + h / 2) * v.k };
    });
  };
  // 図の何もないところを押すか Esc で、選択を外す（ドラッグのあとの押下は onClickCapture で取り消される）
  const clearOn = (clear: () => void) => ({
    onClick: (e: React.MouseEvent) => { if (e.target instanceof Element && !e.target.closest('button, a')) clear(); },
  });
  const useEsc = (active: boolean, clear: () => void) => {
    useEffect(() => {
      if (!active) return;
      const k = (e: KeyboardEvent) => { if (e.key === 'Escape') clear(); };
      window.addEventListener('keydown', k);
      return () => window.removeEventListener('keydown', k);
    }, [active, clear]);
  };
  // 範囲が画面に収まるように寄せる。カード 1 枚でも寄りすぎないよう、倍率は 1.2 までにする
  const focusRect = (r: { x: number; y: number; w: number; h: number }) => {
    const el = box.current;
    if (!el) return;
    const padding = 48;
    const k = Math.min(1.2, MAX, Math.max(MIN, Math.min((el.clientWidth - padding * 2) / r.w, (el.clientHeight - padding * 2) / r.h)));
    setView({ k, x: el.clientWidth / 2 - (r.x + r.w / 2) * k, y: el.clientHeight / 2 - (r.y + r.h / 2) * k }, true);
  };
  const center = () => { const el = box.current; return el ? [el.clientWidth / 2, el.clientHeight / 2] : [0, 0]; };
  const zoomBy = (f: number) => { const [x, y] = center(); zoomAt(cur.current.k * f, x, y); };
  return { box, stage, transform, view, fit, zoomBy, reveal, handlers, clearOn, useEsc };
}
