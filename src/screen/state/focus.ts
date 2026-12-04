// Focusing the map scene on goals (ADR-0063, ADR-0065). The diagrams draw the frames of those goals alone, side by side in the order they were added,
// from the coordinates decided at build time: the coordinates inside a goal frame depend only on what is in it, so nothing is laid out again on the screen.
// Kept apart from the store as a plain function, so it can be tested without a browser

import { FLOW, type FlowLayout } from '../payload';

// The frame of no goal on the diagrams grouped by goal
export const NO_GOAL = '-';

// The margin left and right of each focused frame holds the marks of links to items in goals not shown (ADR-0063). Between two frames, both margins
export const FOCUS_SIDE = 140;

// The layout of the frames of these goals alone: the frames, cards and routes inside each, moved so the frames sit in a row from the top left, in the given order,
// with room at the sides for the marks of links leaving them. Goals without a frame are skipped; null if none has one
export function focusLayout(layout: FlowLayout, goals: string[]): FlowLayout | null {
  const gs = goals.map((id) => layout.frames.find((f) => f.kind === 'goal' && f.id === id)).filter((f): f is NonNullable<typeof f> => !!f);
  if (!gs.length) return null;
  const pad = FLOW.rootPad;
  const { w: W, h: H } = layout.card;
  const frames: FlowLayout['frames'] = [];
  const cards: FlowLayout['cards'] = {};
  const routes: FlowLayout['routes'] = {};
  let left = FOCUS_SIDE;
  for (const g of gs) {
    const dx = g.x - left;
    const dy = g.y - pad;
    const inside = (x: number, y: number, w: number, h: number) => x >= g.x && y >= g.y && x + w <= g.x + g.w && y + h <= g.y + g.h;
    const mine = new Set<string>();
    for (const [id, c] of Object.entries(layout.cards)) if (inside(c.x, c.y, W, H)) { cards[id] = { x: c.x - dx, y: c.y - dy }; mine.add(id); }
    for (const f of layout.frames) if (inside(f.x, f.y, f.w, f.h)) frames.push({ ...f, x: f.x - dx, y: f.y - dy });
    for (const [k, pts] of Object.entries(layout.routes)) { const [a, b] = k.split('>'); if (mine.has(a) && mine.has(b)) routes[k] = pts.map((q) => ({ x: q.x - dx, y: q.y - dy })); }
    left += g.w + FOCUS_SIDE * 2;
  }
  return { ...layout, width: left - FOCUS_SIDE, height: Math.max(...gs.map((g) => g.h)) + pad * 2, frames, cards, routes };
}
