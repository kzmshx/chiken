// Pan and zoom inside the frame only. Drag to pan; two-finger scroll, wheel and pinch zoom. Shift with scroll also pans.
// Double-clicking a frame or card zooms to it.
// Shared by the map diagrams (problems and actions).

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import type React from 'react';

export type View = { x: number; y: number; k: number };
const MIN = 0.1;
const MAX = 2;

// floor is the smallest zoom the diagram is fitted at. A diagram focused on goals keeps its cards readable and scrolls sideways instead of shrinking to fit.
// shape names what is drawn (the outer frames): the diagram fits again only when it changes, not when a write moves cards inside the same frames (ADR-0080)
export function usePanZoom(width: number, floor = MIN, shape = String(width)) {
  const box = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null); // The content that moves. During a gesture, only its transform is rewritten, bypassing React
  const [view, setViewState] = useState<View>({ x: 0, y: 0, k: 1 });
  const cur = useRef<View>(view);
  const timer = useRef<number | undefined>(undefined);
  // No redraw during a gesture (redrawing everything on each move lags on diagrams with many cards). Moved into state once it stops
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
    const k = Math.min(1, Math.max(floor, (el.clientWidth - 16) / width));
    setView({ k, x: Math.max(8, (el.clientWidth - width * k) / 2), y: 0 }, true);
  }, [width, floor, setView]);
  // The diagram fits again when its shape changes (frames added to or taken off a focus, ADR-0065). The zoom before that is kept for a moment,
  // so revealing the selected item right after (the item whose goal was just added) shows it at the zoom it was read at, not at the fitted one
  const mounted = useRef(false);
  const fitFrom = useRef<number | null>(null);
  useLayoutEffect(() => {
    const k0 = cur.current.k;
    fit();
    if (!mounted.current) { mounted.current = true; return; }
    fitFrom.current = k0 > cur.current.k ? k0 : null;
    const t = window.setTimeout(() => { fitFrom.current = null; }, 0);
    return () => window.clearTimeout(t);
  }, [shape, floor]); // eslint-disable-line react-hooks/exhaustive-deps

  // Zoom keeps the point under the pointer in place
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
      // Two-finger scroll and wheel zoom (like a map). Pinch comes with ctrlKey and fine values. With Shift held, pan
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

  // Drag to pan. Moving 4px or more counts as a drag and cancels the press on a card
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
    // Double-click zooms to that frame (area, problem) or card. The range comes as data-zoom="x,y,w,h" (diagram coordinates)
    onDoubleClick: (e: React.MouseEvent) => {
      const t = e.target instanceof Element ? e.target.closest<HTMLElement>('[data-zoom]') : null;
      if (!t?.dataset.zoom) return;
      const [x, y, w, h] = t.dataset.zoom.split(',').map(Number);
      focusRect({ x, y, w, h });
    },
  };

  // If the selected item is not visible, center it. Right after the diagram fitted to a new width, center it at the zoom before
  const reveal = (p: { x: number; y: number } | null | undefined, w: number, h: number) => {
    const el = box.current;
    if (!p || !el) return;
    const k = fitFrom.current;
    fitFrom.current = null;
    if (k) { setView({ k, x: el.clientWidth / 2 - (p.x + w / 2) * k, y: el.clientHeight / 2 - (p.y + h / 2) * k }, true); return; }
    setView((v) => {
      const sx = v.x + p.x * v.k;
      const sy = v.y + p.y * v.k;
      const inside = sx >= 0 && sy >= 0 && sx + w * v.k <= el.clientWidth && sy + h * v.k <= el.clientHeight;
      return inside ? v : { ...v, x: el.clientWidth / 2 - (p.x + w / 2) * v.k, y: el.clientHeight / 2 - (p.y + h / 2) * v.k };
    });
  };
  // Pressing empty space in the diagram or Esc clears the selection (a press after a drag is cancelled in onClickCapture)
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
  // Zoom so the range fits on screen. Zoom is capped at 1.2 so a single card is not zoomed in too far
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
