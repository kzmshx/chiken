// Routes the links of a map diagram (ADR-0100): every link, inside a frame or across frames, is one orthogonal polyline that goes around the cards and the title rows of the frames.
// It runs on the screen over the final layout, since focusing on goals moves the frames after the build.
// Each line leaves its card from a side, on a short stub, and the route between the stubs is the cheapest path on a sparse grid made of the edges of the obstacles near them
// (length, and a cost for each bend). Lines sharing a channel are then spread apart a few pixels so they can be told apart.

import { FLOW, type FlowLayout } from '../payload';

export type Pt = { x: number; y: number };
type Rect = { l: number; t: number; r: number; b: number };
type Side = 'l' | 'r' | 't' | 'b';
// A link to route: from a box to a box (a card, or a frame for a line of "also"), or between a box and a fixed point (the mark of an item outside the focused goals).
// The side of a point is where the line meets it, as for a card: r for a line that leaves it to the right, l for a line that comes in from its left
export type Box = { x: number; y: number; w: number; h: number };
export type RouteEnd = { id: string; box: Box } | { at: Pt; side: Side };
export type RouteLink = { key: string; from: RouteEnd; to: RouteEnd };

const ROOM = 4; // Kept free around a card, so a line does not touch it
// The straight part at each end before the line may turn, from the side of the card: long enough at the end for the arrow, and shorter where the room is short (cards packed side by side are 12px apart)
const STUBS = { from: [14, 6], to: [18, 6] };
const BEND = 36; // What a bend costs, in pixels of length
const ARROW_GAP = 2; // The end of a line stops short of the card, for the arrow
const SPREAD = 5; // Between lines that share a channel
const WINDOW = 200; // How far around the two ends the grid reaches before the whole diagram is tried

const DIRS: Record<Side, Pt> = { l: { x: -1, y: 0 }, r: { x: 1, y: 0 }, t: { x: 0, y: -1 }, b: { x: 0, y: 1 } };
const DIR_INDEX: Record<Side, number> = { r: 0, b: 1, l: 2, t: 3 };
const DXY = [[1, 0], [0, 1], [-1, 0], [0, -1]];
const OPPOSITE: Record<Side, Side> = { l: 'r', r: 'l', t: 'b', b: 't' };

// What lines go around: the cards with some room, and the title rows of the frames
export function obstaclesOf(layout: FlowLayout): Rect[] {
  const { w: W, h: H } = layout.card;
  const out: Rect[] = Object.values(layout.cards).map((c) => ({ l: c.x - ROOM, t: c.y - ROOM, r: c.x + W + ROOM, b: c.y + (c.h ?? H) + ROOM }));
  // The title rows of the outermost frames reach a little beyond the frame, so lines between frames run in the gap and not on a border
  for (const f of layout.frames) {
    const outer = f.kind === 'goal' || f.kind === 'area';
    const head = outer ? (f.head ?? FLOW.area.padTop) : f.kind === 'problem' ? FLOW.group.padTop : f.kind === 'approach' ? FLOW.approach.padTop : f.kind === 'note' ? 32 : 0;
    const m = outer ? 12 : 0;
    if (head) out.push({ l: f.x - m, t: f.y - m, r: f.x + f.w + m, b: f.y + head - 6 });
  }
  return out;
}

// Buckets of obstacles, so a test looks at the few near a point
class Index {
  private cells = new Map<string, Rect[]>();
  constructor(readonly rects: Rect[], private size = 160) {
    for (const r of rects) for (let i = Math.floor(r.l / size); i <= Math.floor(r.r / size); i++) for (let j = Math.floor(r.t / size); j <= Math.floor(r.b / size); j++) {
      const k = `${i},${j}`;
      const xs = this.cells.get(k);
      if (xs) xs.push(r); else this.cells.set(k, [r]);
    }
  }
  inside(x: number, y: number): boolean {
    for (const r of this.cells.get(`${Math.floor(x / this.size)},${Math.floor(y / this.size)}`) ?? []) if (x > r.l && x < r.r && y > r.t && y < r.b) return true;
    return false;
  }
  // Whether a horizontal or vertical part from a to b stays out of every obstacle (it may run along an edge)
  clear(a: Pt, b: Pt): boolean {
    const w = { l: Math.min(a.x, b.x), r: Math.max(a.x, b.x), t: Math.min(a.y, b.y), b: Math.max(a.y, b.y) };
    return !this.near(w).some((r) => (a.x === b.x
      ? a.x > r.l && a.x < r.r && w.b > r.t && w.t < r.b
      : a.y > r.t && a.y < r.b && w.r > r.l && w.l < r.r));
  }
  near(w: Rect): Rect[] {
    return this.rects.filter((r) => r.r >= w.l && r.l <= w.r && r.b >= w.t && r.t <= w.b);
  }
}

// A binary heap of states by cost
class Heap {
  private a: number[] = [];
  private p: number[] = [];
  get size() { return this.a.length; }
  push(v: number, pri: number) {
    const { a, p } = this;
    a.push(v); p.push(pri);
    let i = a.length - 1;
    while (i > 0) { const j = (i - 1) >> 1; if (p[j] <= p[i]) break; [a[i], a[j]] = [a[j], a[i]]; [p[i], p[j]] = [p[j], p[i]]; i = j; }
  }
  pop(): number {
    const { a, p } = this;
    const top = a[0];
    const v = a.pop()!; const pr = p.pop()!;
    if (a.length) {
      a[0] = v; p[0] = pr;
      let i = 0;
      for (;;) {
        const l = 2 * i + 1, r = l + 1;
        let m = i;
        if (l < a.length && p[l] < p[m]) m = l;
        if (r < a.length && p[r] < p[m]) m = r;
        if (m === i) break;
        [a[i], a[m]] = [a[m], a[i]]; [p[i], p[m]] = [p[m], p[i]]; i = m;
      }
    }
    return top;
  }
}

const uniq = (xs: number[]) => [...new Set(xs)].sort((a, b) => a - b);
// The grid lines: the edges of the obstacles, the two stubs, and the middle of each gap between them
function lines(edges: number[], keep: number[]): number[] {
  const xs = uniq([...edges, ...keep]);
  const out: number[] = [];
  for (let i = 0; i < xs.length; i++) {
    out.push(xs[i]);
    if (i + 1 < xs.length && xs[i + 1] - xs[i] >= 4) out.push((xs[i] + xs[i + 1]) / 2);
  }
  return out;
}
// Running along the edge of an obstacle costs more than down the middle of a gap, so lines keep off the cards and a line is not taken for a border
const HUG = 1.6;

// The cheapest orthogonal path from a (leaving in direction d0) to b (arriving in direction d1), on the grid of the obstacles in the window. null when there is none
function search(a: Pt, d0: number, b: Pt, d1: number, index: Index, w: Rect): Pt[] | null {
  const near = index.near(w);
  const xs = lines(near.flatMap((r) => [r.l, r.r]).filter((x) => x >= w.l && x <= w.r), [a.x, b.x]);
  const ys = lines(near.flatMap((r) => [r.t, r.b]).filter((y) => y >= w.t && y <= w.b), [a.y, b.y]);
  const nx = xs.length, ny = ys.length;
  const xEdge = new Set(near.flatMap((r) => [r.l, r.r]));
  const yEdge = new Set(near.flatMap((r) => [r.t, r.b]));
  const hugX = Float64Array.from(xs, (x) => (xEdge.has(x) ? HUG : 1));
  const hugY = Float64Array.from(ys, (y) => (yEdge.has(y) ? HUG : 1));
  const ix = (x: number) => xs.indexOf(x);
  const iy = (y: number) => ys.indexOf(y);
  const [ax, ay, bx, by] = [ix(a.x), iy(a.y), ix(b.x), iy(b.y)];
  if (ax < 0 || ay < 0 || bx < 0 || by < 0) return null;
  const id = (i: number, j: number, d: number) => (j * nx + i) * 4 + d;
  const cost = new Float64Array(nx * ny * 4).fill(Infinity);
  const from = new Int32Array(nx * ny * 4).fill(-1);
  const h = (i: number, j: number) => Math.abs(xs[i] - b.x) + Math.abs(ys[j] - b.y);
  const heap = new Heap();
  const s = id(ax, ay, d0);
  cost[s] = 0;
  heap.push(s, h(ax, ay));
  // A step between neighbouring grid points is blocked when its middle is inside an obstacle: the grid lines include every edge, so a step is wholly in or out
  const open = (i: number, j: number, k: number, l: number) => !index.inside((xs[i] + xs[k]) / 2, (ys[j] + ys[l]) / 2);
  while (heap.size) {
    const v = heap.pop();
    const d = v & 3, cell = v >> 2, i = cell % nx, j = (cell - i) / nx;
    // The bend at the end, into the card, is counted when the step arrives, so the first time the end comes off the heap is the cheapest
    if (i === bx && j === by) {
      const pts: Pt[] = [b];
      let u = v;
      while (u >= 0) { const c = u >> 2; const ui = c % nx; const uj = (c - ui) / nx; pts.push({ x: xs[ui], y: ys[uj] }); u = from[u]; }
      return pts.reverse();
    }
    for (let nd = 0; nd < 4; nd++) {
      if (nd === (d + 2) % 4) continue;
      const k = i + DXY[nd][0], l = j + DXY[nd][1];
      if (k < 0 || l < 0 || k >= nx || l >= ny || !open(i, j, k, l)) continue;
      const turn = nd === d ? 0 : BEND;
      const last = k === bx && l === by && nd !== d1 ? BEND : 0;
      // A horizontal step runs along the line ys[j], a vertical one along xs[i]
      const c = cost[v] + Math.abs(xs[k] - xs[i]) * hugY[j] + Math.abs(ys[l] - ys[j]) * hugX[i] + turn + last;
      const u = id(k, l, nd);
      if (c < cost[u]) { cost[u] = c; from[u] = v; heap.push(u, c + h(k, l)); }
    }
  }
  return null;
}

// Drops points in the middle of straight runs
function simplify(pts: Pt[]): Pt[] {
  const out: Pt[] = [];
  for (const p of pts) {
    if (out.length && out[out.length - 1].x === p.x && out[out.length - 1].y === p.y) continue;
    if (out.length >= 2) {
      const [a, b] = [out[out.length - 2], out[out.length - 1]];
      if ((a.x === b.x && b.x === p.x) || (a.y === b.y && b.y === p.y)) out.pop();
    }
    out.push(p);
  }
  return out;
}

// Where each link leaves and enters: the sides facing each other (left and right if the boxes are apart sideways, else top and bottom),
// with the lines on one side spread along it in the order of the other ends, so they do not cross at the cards
function ports(links: RouteLink[], index: Index): Map<string, { p: Pt; s1: Side; q: Pt; s2: Side }> {
  const box = (e: RouteEnd): Box => ('box' in e ? e.box : { x: e.at.x, y: e.at.y, w: 0, h: 0 });
  const center = (e: RouteEnd) => { const b = box(e); return { x: b.x + b.w / 2, y: b.y + b.h / 2 }; };
  const sideOf = (a: RouteEnd, b: RouteEnd): [Side, Side] => {
    if (!('box' in b)) return [OPPOSITE[b.side], b.side];
    if (!('box' in a)) return [a.side, OPPOSITE[a.side]];
    const [x, y] = [box(a), box(b)];
    if (x.x + x.w <= y.x) return ['r', 'l'];
    if (y.x + y.w <= x.x) return ['l', 'r'];
    return x.y < y.y ? ['b', 't'] : ['t', 'b'];
  };
  // A side whose stub would end in an obstacle (the top of the first card under a frame title, a card close beside) gives way to the next side toward the other end
  const free = (e: RouteEnd, side: Side) => {
    if (!('box' in e)) return true;
    const b = box(e);
    const n = STUBS.from[1];
    const m = side === 'l' ? { x: b.x - n, y: b.y + b.h / 2 } : side === 'r' ? { x: b.x + b.w + n, y: b.y + b.h / 2 } : side === 't' ? { x: b.x + b.w / 2, y: b.y - n } : { x: b.x + b.w / 2, y: b.y + b.h + n };
    return !index.inside(m.x, m.y);
  };
  const pick = (e: RouteEnd, side: Side, other: RouteEnd): Side => {
    if (free(e, side)) return side;
    const [c, o] = [center(e), center(other)];
    const sideways: Side = o.x < c.x ? 'l' : 'r';
    const upright: Side = o.y < c.y ? 't' : 'b';
    return ((side === 't' || side === 'b' ? [sideways, upright, OPPOSITE[sideways], OPPOSITE[upright]] : [upright, sideways, OPPOSITE[upright], OPPOSITE[sideways]]) as Side[]).find((x) => x !== side && free(e, x)) ?? side;
  };
  const slots = new Map<string, { key: string; other: Pt }[]>();
  const plan = links.map((l) => {
    const [t1, t2] = sideOf(l.from, l.to);
    const [s1, s2] = [pick(l.from, t1, l.to), pick(l.to, t2, l.from)];
    for (const [end, side, other] of [[l.from, s1, l.to], [l.to, s2, l.from]] as const) {
      if (!('box' in end)) continue;
      const k = `${end.id}:${side}`;
      const xs = slots.get(k);
      const v = { key: l.key, other: center(other) };
      if (xs) xs.push(v); else slots.set(k, [v]);
    }
    return { l, s1, s2 };
  });
  for (const [k, xs] of slots) { const side = k.slice(k.lastIndexOf(':') + 1); xs.sort((a, b) => (side === 'l' || side === 'r' ? a.other.y - b.other.y : a.other.x - b.other.x)); }
  const at = (e: RouteEnd, side: Side, key: string, gap: number): Pt => {
    if (!('box' in e)) return e.at;
    const b = box(e);
    const xs = slots.get(`${e.id}:${side}`)!;
    const t = (xs.findIndex((x) => x.key === key) + 1) / (xs.length + 1);
    // Spread over the middle of the side, away from the rounded corners
    const along = (n: number) => n * 0.2 + n * 0.6 * t;
    if (side === 'l') return { x: b.x - gap, y: Math.round(b.y + along(b.h)) };
    if (side === 'r') return { x: b.x + b.w + gap, y: Math.round(b.y + along(b.h)) };
    if (side === 't') return { x: Math.round(b.x + along(b.w)), y: b.y - gap };
    return { x: Math.round(b.x + along(b.w)), y: b.y + b.h + gap };
  };
  return new Map(plan.map(({ l, s1, s2 }) => [l.key, { p: at(l.from, s1, l.key, 0), s1, q: at(l.to, s2, l.key, 'box' in l.to ? ARROW_GAP : 0), s2 }]));
}

// Spreads apart the parts of lines that run along the same grid line over the same stretch. The first and last parts (the stubs at the cards) stay
function spread(routes: Map<string, Pt[]>, index: Index) {
  for (const axis of ['x', 'y'] as const) {
    const other = axis === 'x' ? 'y' : 'x';
    const groups = new Map<number, { pts: Pt[]; i: number; lo: number; hi: number }[]>();
    for (const pts of routes.values()) for (let i = 1; i < pts.length - 2; i++) {
      const [a, b] = [pts[i], pts[i + 1]];
      if (a[axis] !== b[axis]) continue;
      const g = groups.get(a[axis]) ?? [];
      g.push({ pts, i, lo: Math.min(a[other], b[other]), hi: Math.max(a[other], b[other]) });
      groups.set(a[axis], g);
    }
    for (const [at, segs] of groups) {
      segs.sort((s, t) => s.lo - t.lo);
      // Clusters of parts whose stretches overlap
      let run: typeof segs = [];
      let end = -Infinity;
      const flush = () => {
        if (run.length > 1) {
          // Ordered by where they go after the shared part, so they do not cross when they leave it
          run.sort((s, t) => s.pts[s.i + 2][axis] - t.pts[t.i + 2][axis]);
          run.forEach((s, k) => {
            const v = at + (k - (run.length - 1) / 2) * SPREAD;
            const [z, a, b, c] = [s.pts[s.i - 1], s.pts[s.i], s.pts[s.i + 1], s.pts[s.i + 2]];
            const [a2, b2] = [{ ...a, [axis]: v }, { ...b, [axis]: v }];
            // The part and the two next to it, which stretch or shrink, stay out of the obstacles
            // A part next to a card is its stub, which runs through the room kept around the card: that one only keeps its turn out of the obstacles
            const first = s.i - 1 === 0, last = s.i + 2 === s.pts.length - 1;
            if (!index.clear(a2, b2) || (first ? index.inside(a2.x, a2.y) : !index.clear(z, a2)) || (last ? index.inside(b2.x, b2.y) : !index.clear(b2, c))) return;
            a[axis] = v; b[axis] = v;
          });
        }
        run = [];
      };
      for (const s of segs) { if (s.lo >= end) { flush(); end = -Infinity; } run.push(s); end = Math.max(end, s.hi); }
      flush();
    }
  }
}

// The route of each link. A link with no route found (no way around) is a straight line between its ends
export function routeLinks(layout: FlowLayout, links: RouteLink[]): Map<string, Pt[]> {
  const index = new Index(obstaclesOf(layout));
  const byKey = new Map(links.map((l) => [l.key, l]));
  const out = new Map<string, Pt[]>();
  const step = (p: Pt, s: Side, n: number) => ({ x: p.x + DIRS[s].x * n, y: p.y + DIRS[s].y * n });
  const all: Rect = { l: -40, t: -40, r: layout.width + 40, b: layout.height + 40 };
  for (const [key, { p, s1, q, s2 }] of ports(links, index)) {
    // The longest stub whose turn is out of the obstacles
    const stub = (o: Pt, s: Side, lens: number[], gap: number) => lens.map((n) => step(o, s, n - gap)).find((x) => !index.inside(x.x, x.y)) ?? step(o, s, lens[lens.length - 1] - gap);
    const a = stub(p, s1, STUBS.from, 0);
    const b = stub(q, s2, STUBS.to, 'box' in byKey.get(key)!.to ? ARROW_GAP : 0);
    const into = (DIR_INDEX[s2] + 2) % 4; // The direction of the last part, into the card
    const around: Rect = { l: Math.min(a.x, b.x) - WINDOW, t: Math.min(a.y, b.y) - WINDOW, r: Math.max(a.x, b.x) + WINDOW, b: Math.max(a.y, b.y) + WINDOW };
    const path = search(a, DIR_INDEX[s1], b, into, index, around) ?? search(a, DIR_INDEX[s1], b, into, index, all);
    out.set(key, path ? simplify([p, ...path, q]) : [p, q]);
  }
  spread(out, index);
  return out;
}
