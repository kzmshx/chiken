// Focusing the map scene on goals (ADR-0063, ADR-0065, ADR-0075). The diagrams draw the frames of those goals alone, in rows that fit the screen,
// from the coordinates decided at build time: the coordinates inside a goal frame depend only on what is in it, so nothing is laid out again on the screen.
// Kept apart from the store as a plain function, so it can be tested without a browser

import { FLOW, type FlowLayout } from '../payload';

// The frame of no goal on the diagrams grouped by goal
export const NO_GOAL = '-';

// The margin left and right of each focused frame holds the marks of links to items in goals not shown (ADR-0063). Between two frames, both margins
export const FOCUS_SIDE = 140;

// The space between two rows of frames
export const FOCUS_ROW_GAP = 80;

// The width of the diagram on a screen 1600 wide, in pixels: the width the fit divides (ADR-0075)
export const FOCUS_SCREEN = 1584;

// How wide a row of frames may be on a screen this wide (in pixels): what fits it at the smallest zoom of a focused diagram
export const focusRoom = (screen: number) => screen / FLOW.readable;

// How much longer than the shortest an arrangement may run down the screen to bring linked frames together: one that runs at most 1 / 0.8 of the shortest
// is taken when its lines between frames are shorter on the screen
export const FOCUS_KEEP = 0.8;

// Orders tried to bring linked frames together. Beyond this many frames, only the given order (6 frames make 720 orders)
const MAX_PERMUTED = 5;

const permutations = <T,>(xs: T[]): T[][] => (xs.length <= 1 ? [xs] : xs.flatMap((x, i) => permutations([...xs.slice(0, i), ...xs.slice(i + 1)]).map((r) => [x, ...r])));

// The layout of the frames of these goals alone: the frames, cards and routes inside each, moved so the frames sit in rows from the top left,
// with room at the sides for the marks of links leaving them (ADR-0063, ADR-0065, ADR-0075).
// The diagram is fitted to the width of the screen (screen, in pixels) and not below FLOW.readable, and scrolls down. So rows are at most as wide as fits the screen
// at that zoom, and of those arrangements the one that runs least down the screen is taken: rows as full as they can be read.
// links are the links between cards (from, to). Where some join two of the frames, the frames may leave the given order so the lines between them are shorter on the screen,
// as long as the whole runs at most 1 / FOCUS_KEEP of the shortest; without such links, the given order is kept. Goals without a frame are skipped; null if none has one
export function focusLayout(layout: FlowLayout, goals: string[], links: { from: string; to: string }[] = [], screen = FOCUS_SCREEN): FlowLayout | null {
  const gs = goals.map((id) => layout.frames.find((f) => f.kind === 'goal' && f.id === id)).filter((f): f is NonNullable<typeof f> => !!f);
  if (!gs.length) return null;
  const pad = FLOW.rootPad;
  const { w: W, h: H } = layout.card;
  const slot = (g: { w: number }) => g.w + FOCUS_SIDE * 2;
  const inFrame = (g: (typeof gs)[number], c: { x: number; y: number; h?: number }) => c.x >= g.x && c.y >= g.y && c.x + W <= g.x + g.w && c.y + (c.h ?? H) <= g.y + g.h;
  // The frame each card of the focused goals is in, and the links that join two of them
  const frameOf = new Map<string, number>();
  for (const [id, c] of Object.entries(layout.cards)) { const i = gs.findIndex((g) => inFrame(g, c)); if (i >= 0) frameOf.set(id, i); }
  const between = links.filter((l) => frameOf.has(l.from) && frameOf.has(l.to) && frameOf.get(l.from) !== frameOf.get(l.to));
  // The top left of each frame (by its index in gs) when the frames go in this order in rows at most limit wide, and the size of the whole
  const place = (order: number[], limit: number) => {
    const at: { left: number; top: number }[] = [];
    let left = FOCUS_SIDE;
    let top = pad;
    let rowH = 0;
    let width = 0;
    for (const i of order) {
      const g = gs[i];
      if (left > FOCUS_SIDE && left - FOCUS_SIDE + slot(g) > limit) { top += rowH + FOCUS_ROW_GAP; left = FOCUS_SIDE; rowH = 0; }
      at[i] = { left, top };
      left += slot(g);
      rowH = Math.max(rowH, g.h);
      width = Math.max(width, left - FOCUS_SIDE);
    }
    return { at, width, height: top + rowH + pad };
  };
  // The zoom the screen draws the whole at, and how far the whole runs down the screen
  const zoom = (p: ReturnType<typeof place>) => Math.min(1, Math.max(FLOW.readable, screen / p.width));
  const down = (p: ReturnType<typeof place>) => p.height * zoom(p);
  // The length of the lines between frames on the screen
  const span = (p: ReturnType<typeof place>) => zoom(p) * between.reduce((n, l) => {
    const [a, b] = [frameOf.get(l.from)!, frameOf.get(l.to)!];
    const [ca, cb] = [layout.cards[l.from], layout.cards[l.to]];
    return n + Math.hypot(ca.x - gs[a].x + p.at[a].left - (cb.x - gs[b].x + p.at[b].left), ca.y - gs[a].y + p.at[a].top - (cb.y - gs[b].y + p.at[b].top));
  }, 0);
  // Rows from all in one to one goal each, and the widest that fits the screen at the readable zoom, in the given order (and the other orders when links join the frames).
  // Of those that fit the screen (a frame wider than that alone in its row), the one that runs least down the screen, or, among those within FOCUS_KEEP of it,
  // the one with the shortest lines between frames. The given order comes first, so it wins a tie
  const total = gs.reduce((n, g) => n + slot(g), 0);
  const widest = Math.max(...gs.map(slot));
  const room = Math.max(widest, focusRoom(screen));
  const limits = [...gs.map((_, k) => Math.max(widest, total / (k + 1))), room];
  const given = gs.map((_, i) => i);
  const orders = between.length && gs.length <= MAX_PERMUTED ? permutations(given) : [given];
  const tried = orders.flatMap((o) => limits.map((limit) => place(o, Math.min(limit, room)))).filter((p) => p.width <= room + 1e-9);
  const least = Math.min(...tried.map(down));
  const best = tried.filter((p) => down(p) <= least / (between.length ? FOCUS_KEEP : 1) + 1e-9).reduce((a, b) => (span(b) < span(a) - 1e-9 ? b : a));
  const at = slide(best, gs, between, frameOf, layout.cards, slot);
  const frames: FlowLayout['frames'] = [];
  const cards: FlowLayout['cards'] = {};
  const routes: FlowLayout['routes'] = {};
  gs.forEach((g, i) => {
    const dx = g.x - at[i].left;
    const dy = g.y - at[i].top;
    const inside = (x: number, y: number, w: number, h: number) => x >= g.x && y >= g.y && x + w <= g.x + g.w && y + h <= g.y + g.h;
    const mine = new Set<string>();
    for (const [id, c] of Object.entries(layout.cards)) if (inside(c.x, c.y, W, c.h ?? H)) { cards[id] = { ...c, x: c.x - dx, y: c.y - dy }; mine.add(id); }
    for (const f of layout.frames) if (inside(f.x, f.y, f.w, f.h)) frames.push({ ...f, x: f.x - dx, y: f.y - dy });
    for (const [k, pts] of Object.entries(layout.routes)) { const [a, b] = k.split('>'); if (mine.has(a) && mine.has(b)) routes[k] = pts.map((q) => ({ x: q.x - dx, y: q.y - dy })); }
  });
  return { ...layout, width: best.width, height: best.height, frames, cards, routes };
}

// Rows start at the left and frames at the top of their row. Where links join frames, slides them toward the other ends of those links, within the room they already have,
// so the size of the whole does not change (ADR-0079): a row to the right, into the space its row leaves, toward the frames above it is linked with;
// then a frame shorter than its row down, toward the frames above and beside it is linked with. Each moves by the mean of what its links ask, as far as the room goes
function slide(
  best: { at: { left: number; top: number }[]; width: number },
  gs: { x: number; y: number; w: number; h: number }[],
  between: { from: string; to: string }[],
  frameOf: Map<string, number>,
  cards: FlowLayout['cards'],
  slot: (g: { w: number }) => number,
) {
  const at = best.at.map((p) => ({ ...p }));
  if (!between.length) return at;
  const pos = (i: number, id: string) => ({ x: cards[id].x - gs[i].x + at[i].left, y: cards[id].y - gs[i].y + at[i].top });
  const mean = (xs: number[]) => xs.reduce((n, x) => n + x, 0) / xs.length;
  const clamp = (v: number, hi: number) => Math.min(hi, Math.max(0, v));
  // Each link as seen from frame i: the card of i and the card at the other end, in frame j
  const ends = (i: number) => between.flatMap((l) => {
    const [a, b] = [frameOf.get(l.from)!, frameOf.get(l.to)!];
    return a === i ? [{ mine: l.from, j: b, other: l.to }] : b === i ? [{ mine: l.to, j: a, other: l.from }] : [];
  });
  for (const top of [...new Set(at.map((p) => p.top))].sort((a, b) => a - b)) {
    const row = gs.map((_, i) => i).filter((i) => at[i].top === top);
    const free = best.width - (Math.max(...row.map((i) => at[i].left + slot(gs[i]))) - FOCUS_SIDE);
    const up = row.flatMap((i) => ends(i).filter((e) => at[e.j].top < top).map((e) => pos(e.j, e.other).x - pos(i, e.mine).x));
    if (up.length && free > 0) { const dx = clamp(mean(up), free); for (const i of row) at[i].left += dx; }
    const rowH = Math.max(...row.map((i) => gs[i].h));
    for (const i of row) {
      const near = ends(i).filter((e) => at[e.j].top <= top).map((e) => pos(e.j, e.other).y - pos(i, e.mine).y);
      if (near.length && rowH > gs[i].h) at[i].top += clamp(mean(near), rowH - gs[i].h);
    }
  }
  return at;
}

// The space between columns and between stacked cards when the cross links are drawn alone
export const CHAIN_GAP = { x: 72, y: 16 };

// The links across focused goals alone (ADR-0082): each link between cards of two goal frames, and the cards it follows from and leads to
// (all that comes before its later card, and all that comes after it, followed through the links inside the goals shown).
// Laid out on the screen without ELK, as the chains of prerequisites in the plan scene are: a band per goal in the order of the frames,
// the cards in columns by the longest run of cards before them, stacked in the order they had in their goal where they share a column.
// null when no link joins two of the goals shown
// headOf gives the title row of a goal band at its width, which differs from the width of the goal frame (ADR-0098)
export function chainLayout(layout: FlowLayout, links: { from: string; to: string }[], headOf: (goal: string, w: number) => number = () => FLOW.area.padTop): FlowLayout | null {
  const goals = layout.frames.filter((f) => f.kind === 'goal');
  const { w: W, h: H } = layout.card;
  const goalOf = new Map<string, number>();
  for (const [id, c] of Object.entries(layout.cards)) {
    const i = goals.findIndex((g) => c.x >= g.x && c.y >= g.y && c.x + W <= g.x + g.w && c.y + (c.h ?? H) <= g.y + g.h);
    if (i >= 0) goalOf.set(id, i);
  }
  const inside = links.filter((l) => goalOf.has(l.from) && goalOf.has(l.to));
  const cross = inside.filter((l) => goalOf.get(l.from) !== goalOf.get(l.to));
  if (!cross.length) return null;
  const up = new Map<string, string[]>();
  const down = new Map<string, string[]>();
  for (const l of inside) { up.set(l.to, [...(up.get(l.to) ?? []), l.from]); down.set(l.from, [...(down.get(l.from) ?? []), l.to]); }
  const keep = new Set<string>();
  const walk = (id: string, next: Map<string, string[]>) => { const stack = [id]; while (stack.length) { const x = stack.pop()!; for (const y of next.get(x) ?? []) if (!keep.has(y)) { keep.add(y); stack.push(y); } } };
  for (const l of cross) { keep.add(l.to); walk(l.to, up); walk(l.to, down); }
  // The column of a card: the longest run of kept cards before it
  const depth = new Map<string, number>();
  const depthOf = (id: string): number => {
    const d = depth.get(id);
    if (d !== undefined) return d;
    depth.set(id, 0); // A cycle is an error of the check; this keeps a broken folder from looping
    const v = Math.max(-1, ...(up.get(id) ?? []).filter((x) => keep.has(x)).map(depthOf)) + 1;
    depth.set(id, v);
    return v;
  };
  for (const id of keep) depthOf(id);
  const cols = Math.max(...depth.values()) + 1;
  const pad = FLOW.area.pad;
  const width = FOCUS_SIDE * 2 + pad * 2 + cols * W + (cols - 1) * CHAIN_GAP.x;
  const frames: FlowLayout['frames'] = [];
  const cards: FlowLayout['cards'] = {};
  let top = FLOW.rootPad;
  goals.forEach((g, i) => {
    const mine = [...keep].filter((id) => goalOf.get(id) === i).sort((a, b) => layout.cards[a].y - layout.cards[b].y || layout.cards[a].x - layout.cards[b].x);
    if (!mine.length) return;
    let tallest = 0;
    const head = headOf(g.id, width - FOCUS_SIDE * 2);
    for (let d = 0; d < cols; d++) {
      let y = top + head;
      for (const id of mine.filter((x) => depth.get(x) === d)) {
        const c = layout.cards[id];
        cards[id] = { x: FOCUS_SIDE + pad + d * (W + CHAIN_GAP.x), y, ...(c.h !== undefined ? { h: c.h } : {}) };
        y += (c.h ?? H) + CHAIN_GAP.y;
      }
      tallest = Math.max(tallest, y - CHAIN_GAP.y - top - head);
    }
    const h = head + tallest + pad;
    frames.push({ id: g.id, kind: g.kind, x: FOCUS_SIDE, y: top, w: width - FOCUS_SIDE * 2, h, ...(head > FLOW.area.padTop ? { head } : {}) });
    top += h + FOCUS_ROW_GAP;
  });
  return { ...layout, width, height: top - FOCUS_ROW_GAP + FLOW.rootPad, frames, cards, routes: {} };
}
