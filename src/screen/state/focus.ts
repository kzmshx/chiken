// Focusing the map scene on one goal (ADR-0063). The diagrams draw the frame of that goal alone, from the coordinates decided at build time:
// the coordinates inside a goal frame depend only on what is in it, so nothing is laid out again on the screen.
// Kept apart from the store as a plain function, so it can be tested without a browser

import { FLOW, type FlowLayout } from '../payload';

// The frame of no goal on the diagrams grouped by goal
export const NO_GOAL = '-';

// The margin left and right of the focused frame holds the marks of links to items in other goals (ADR-0063)
export const FOCUS_SIDE = 140;

// The layout of one goal frame alone: the frames, cards and routes inside it, moved so the frame sits at the top left, with room at the sides for the marks of links leaving it. null if the goal has no frame
export function focusLayout(layout: FlowLayout, goal: string): FlowLayout | null {
  const g = layout.frames.find((f) => f.kind === 'goal' && f.id === goal);
  if (!g) return null;
  const pad = FLOW.rootPad;
  const dx = g.x - FOCUS_SIDE;
  const dy = g.y - pad;
  const { w: W, h: H } = layout.card;
  const inside = (x: number, y: number, w: number, h: number) => x >= g.x && y >= g.y && x + w <= g.x + g.w && y + h <= g.y + g.h;
  const cards = Object.fromEntries(Object.entries(layout.cards).filter(([, c]) => inside(c.x, c.y, W, H)).map(([id, c]) => [id, { x: c.x - dx, y: c.y - dy }]));
  const frames = layout.frames.filter((f) => inside(f.x, f.y, f.w, f.h)).map((f) => ({ ...f, x: f.x - dx, y: f.y - dy }));
  const routes = Object.fromEntries(Object.entries(layout.routes)
    .filter(([k]) => { const [a, b] = k.split('>'); return a in cards && b in cards; })
    .map(([k, pts]) => [k, pts.map((q) => ({ x: q.x - dx, y: q.y - dy }))]));
  return { ...layout, width: g.w + FOCUS_SIDE * 2, height: g.h + pad * 2, frames, cards, routes };
}
