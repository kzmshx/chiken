// Focusing the map scene on goals (ADR-0063, ADR-0065). The diagrams draw the frames of those goals alone, side by side in the order they were added,
// from the coordinates decided at build time: the coordinates inside a goal frame depend only on what is in it, so nothing is laid out again on the screen.
// Kept apart from the store as a plain function, so it can be tested without a browser

import { FLOW, type FlowLayout } from '../payload';

// The frame of no goal on the diagrams grouped by goal
export const NO_GOAL = '-';

// The margin left and right of each focused frame holds the marks of links to items in goals not shown (ADR-0063). Between two frames, both margins
export const FOCUS_SIDE = 140;

// The space between two rows of frames
export const FOCUS_ROW_GAP = 80;

// The layout of the frames of these goals alone: the frames, cards and routes inside each, moved so the frames sit in rows from the top left, in the given order,
// with room at the sides for the marks of links leaving them. Frames wrap to the next row where that makes the whole larger when fitted to a screen of this shape
// (aspect, width over height): in one row, many goals shrink until no card can be read. Goals without a frame are skipped; null if none has one
export function focusLayout(layout: FlowLayout, goals: string[], aspect = 1.6): FlowLayout | null {
  const gs = goals.map((id) => layout.frames.find((f) => f.kind === 'goal' && f.id === id)).filter((f): f is NonNullable<typeof f> => !!f);
  if (!gs.length) return null;
  const pad = FLOW.rootPad;
  const { w: W, h: H } = layout.card;
  const slot = (g: (typeof gs)[number]) => g.w + FOCUS_SIDE * 2;
  // The top left of each frame when rows are at most limit wide, and the size of the whole
  const place = (limit: number) => {
    const at: { left: number; top: number }[] = [];
    let left = FOCUS_SIDE;
    let top = pad;
    let rowH = 0;
    let width = 0;
    for (const g of gs) {
      if (left > FOCUS_SIDE && left - FOCUS_SIDE + slot(g) > limit) { top += rowH + FOCUS_ROW_GAP; left = FOCUS_SIDE; rowH = 0; }
      at.push({ left, top });
      left += slot(g);
      rowH = Math.max(rowH, g.h);
      width = Math.max(width, left - FOCUS_SIDE);
    }
    return { at, width, height: top + rowH + pad };
  };
  // Try 1 row up to one goal a row, and keep the layout that is largest fitted to the screen
  const total = gs.reduce((n, g) => n + slot(g), 0);
  const widest = Math.max(...gs.map(slot));
  const fit = (p: ReturnType<typeof place>) => Math.min(aspect / p.width, 1 / p.height);
  const best = gs.map((_, k) => place(Math.max(widest, total / (k + 1)))).reduce((a, b) => (fit(b) > fit(a) ? b : a));
  const frames: FlowLayout['frames'] = [];
  const cards: FlowLayout['cards'] = {};
  const routes: FlowLayout['routes'] = {};
  gs.forEach((g, i) => {
    const dx = g.x - best.at[i].left;
    const dy = g.y - best.at[i].top;
    const inside = (x: number, y: number, w: number, h: number) => x >= g.x && y >= g.y && x + w <= g.x + g.w && y + h <= g.y + g.h;
    const mine = new Set<string>();
    for (const [id, c] of Object.entries(layout.cards)) if (inside(c.x, c.y, W, H)) { cards[id] = { x: c.x - dx, y: c.y - dy }; mine.add(id); }
    for (const f of layout.frames) if (inside(f.x, f.y, f.w, f.h)) frames.push({ ...f, x: f.x - dx, y: f.y - dy });
    for (const [k, pts] of Object.entries(layout.routes)) { const [a, b] = k.split('>'); if (mine.has(a) && mine.has(b)) routes[k] = pts.map((q) => ({ x: q.x - dx, y: q.y - dy })); }
  });
  return { ...layout, width: best.width, height: best.height, frames, cards, routes };
}
