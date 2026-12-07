// Lays out the map diagrams with ELK (shape in src/screen/payload.ts).
// Inside a frame, layered (left to right), with unlinked items packed in rows. Frames are packed with rectpacking.
// Links across frames are not given to ELK; the screen draws them as curves (ELK routing them breaks the frame layout).

import ELK from 'elkjs/lib/elk.bundled.js';
import { actionCardH, FLOW, frameHead, frameWidth, NO_MILESTONE, textWidth, type FlowFrame, type FlowLayout, type Flows, type FlowSet } from '../screen/payload';
import type { KnowledgeBase } from '../domain/types';
import { problemsMovedBy } from '../domain/levels';

type Pt = { x: number; y: number };
type ElkEdge = { id: string; sources: string[]; targets: string[]; sections?: { startPoint: Pt; endPoint: Pt; bendPoints?: Pt[] }[] };
type ElkNode = { id: string; x?: number; y?: number; width?: number; height?: number; children?: ElkNode[]; edges?: ElkEdge[]; layoutOptions?: Record<string, string> };
type Link = { from: string; to: string };
type Size = { w: number; h: number };

// How many lines the name of an action card takes (ADR-0078). The width is not measured at build time, so it is estimated from the characters at 14px:
// full width 14px, capitals and digits 8.6, other letters 7.2, a space 3.6, against 224 of the 238px inside a card (the rest for breaks between phrases).
// Fitted on 147 names measured in a browser: 1 took a line more than estimated (cut with … and the whole name on hover), 11 a line less (some room left)
export const nameLines = (name: string): number => Math.max(1, Math.ceil(textWidth(name, 14) / 224));

const pad = (top: number, side: number) => `[top=${top},left=${side},bottom=${side},right=${side}]`;
const packed = (aspect: string, gap: number, p: string) => ({ 'elk.algorithm': 'rectpacking', 'elk.aspectRatio': aspect, 'elk.spacing.nodeNode': String(gap), 'elk.padding': p });
// The default aspect ratio is that of problem frames in the action diagram: about square, so goal frames are narrow and full enough to fit the screen at the readable zoom (ADR-0075)
const layered = (p: string, aspect = '1.2') => ({
  'elk.algorithm': 'layered', 'elk.direction': 'RIGHT', 'elk.separateConnectedComponents': 'true', 'elk.aspectRatio': aspect,
  'elk.spacing.nodeNode': String(FLOW.group.gap), 'elk.spacing.componentComponent': String(FLOW.group.gap),
  'elk.layered.spacing.nodeNodeBetweenLayers': String(FLOW.group.layerGap), 'elk.layered.spacing.edgeNodeBetweenLayers': '12',
  'elk.edgeRouting': 'ORTHOGONAL', 'elk.padding': p,
});

// Cards placed inside, and links closed within them
// size is one size for every card, or the size of each card
// links are looked up by their source (linksFrom), and kept in the order they were given, so the layout is the same as walking every link
function leaf(id: string, cards: string[], links: LinkIndex, size: Size | ((card: string) => Size), opts: Record<string, string>): ElkNode {
  const inside = new Set(cards);
  return {
    id, layoutOptions: opts,
    children: cards.map((c) => { const s = typeof size === 'function' ? size(c) : size; return { id: c, width: s.w, height: s.h }; }),
    edges: linksAmong(links, cards).filter((l) => inside.has(l.to)).map((l, i) => ({ id: `${id}-${i}`, sources: [l.from], targets: [l.to] })),
  };
}

// Links indexed by their source, each with its place in the list
type LinkIndex = { all: Link[]; from: Map<string, number[]> };
function indexLinks(all: Link[]): LinkIndex {
  const from = new Map<string, number[]>();
  all.forEach((l, i) => { const xs = from.get(l.from); if (xs) xs.push(i); else from.set(l.from, [i]); });
  return { all, from };
}
// The links leaving any of the cards, in the order of the list
const linksAmong = (x: LinkIndex, cards: string[]): Link[] => cards.flatMap((c) => x.from.get(c) ?? []).sort((a, b) => a - b).map((i) => x.all[i]);

// Converts ELK output to global coordinates. frameKinds is the frame kind per depth (null for depths without frames)
function flatten(out: ElkNode, card: { w: number; h: number }, frameKinds: ('area' | 'goal' | 'problem' | 'approach' | null)[], heads: ReadonlyMap<string, number> = new Map()): FlowLayout {
  const frames: FlowFrame[] = [];
  const cards: FlowLayout['cards'] = {};
  const routes: FlowLayout['routes'] = {};
  const walk = (n: ElkNode, ox: number, oy: number, depth: number) => {
    for (const e of n.edges ?? []) {
      const s = e.sections?.[0];
      if (s) routes[`${e.sources[0]}>${e.targets[0]}`] = [s.startPoint, ...(s.bendPoints ?? []), s.endPoint].map((q) => ({ x: ox + q.x, y: oy + q.y }));
    }
    for (const c of n.children ?? []) {
      const x = ox + (c.x ?? 0);
      const y = oy + (c.y ?? 0);
      const kind = frameKinds[depth];
      if (c.children) {
        const head = depth === 0 ? heads.get(c.id) : undefined;
        if (kind) frames.push({ id: c.id, kind, x, y, w: c.width ?? 0, h: c.height ?? 0, ...(head ? { head } : {}) });
        walk(c, x, y, depth + 1);
      } else cards[c.id] = c.height !== undefined && c.height < card.h ? { x, y, h: c.height } : { x, y };
    }
  };
  walk(out, 0, 0, 0);
  return { width: out.width ?? 0, height: out.height ?? 0, card, frames, cards, routes };
}

const elk = new ELK();
const run = async (g: ElkNode) => (await elk.layout(g as never)) as unknown as ElkNode;

// Makes room for the names of the outermost frames (ADR-0098, ADR-0099). The size of a frame comes from what is inside it, so the name is measured against it after the layout.
// A frame whose name needs more than two lines grows wider, up to FRAME_WIDEST, and the frames inside it with nothing to their right reach its new right side,
// so no empty strip is left beside them; what is inside those frames stays where it is. Then a frame whose name takes more than its title row grows taller,
// and what is inside moves down by as much. Then only the outermost frames are packed again, as boxes of their new size; nothing inside them is laid out again
async function withHeads(out: ElkNode, nameOf: (id: string) => string, counts: boolean, rootOpts: Record<string, string>): Promise<{ out: ElkNode; heads: Map<string, number> }> {
  const heads = new Map<string, number>();
  let grown = false;
  for (const c of out.children ?? []) {
    const name = nameOf(c.id);
    const w0 = c.width ?? 0;
    const w = frameWidth(name, w0, counts);
    if (w > w0) {
      grown = true;
      c.width = w;
      const kids = c.children ?? [];
      const box = (x: ElkNode) => ({ l: x.x ?? 0, r: (x.x ?? 0) + (x.width ?? 0), t: x.y ?? 0, b: (x.y ?? 0) + (x.height ?? 0) });
      const last = kids.filter((x) => x.children && !kids.some((y) => y !== x && box(y).l >= box(x).r && box(y).t < box(x).b && box(y).b > box(x).t));
      for (const x of last) x.width = w - FLOW.area.pad - (x.x ?? 0);
    }
    const head = frameHead(name, w, counts);
    const more = head - FLOW.area.padTop;
    if (more <= 0) continue;
    heads.set(c.id, head);
    c.height = (c.height ?? 0) + more;
    for (const x of c.children ?? []) x.y = (x.y ?? 0) + more;
    for (const e of c.edges ?? []) for (const s of e.sections ?? []) for (const q of [s.startPoint, s.endPoint, ...(s.bendPoints ?? [])]) q.y += more;
  }
  if (!heads.size && !grown) return { out, heads };
  const packed = await run({ id: out.id, layoutOptions: rootOpts, children: (out.children ?? []).map((c) => ({ id: c.id, width: c.width, height: c.height })) });
  const at = new Map((packed.children ?? []).map((c) => [c.id, c]));
  for (const c of out.children ?? []) { const p = at.get(c.id); if (p) { c.x = p.x; c.y = p.y; } }
  return { out: { ...out, width: packed.width, height: packed.height }, heads };
}

// Problems: no frames. Linked problems are layered left to right; unlinked problems (with no similar-structure links either) are packed in rows below under a heading (a note frame)
async function problemsFlat(d: KnowledgeBase, links: LinkIndex): Promise<FlowLayout> {
  const touched = new Set(d.problemLinks.flatMap((l) => [l.up, l.down]));
  const ids = d.problems.map((p) => p.id);
  const linked = flatten(await run(leaf('root', ids.filter((id) => touched.has(id)), links, FLOW.problem, layered(pad(FLOW.rootPad, FLOW.rootPad), '1.8'))), FLOW.problem, []);
  const lone = ids.filter((id) => !touched.has(id));
  if (!lone.length) return linked;
  const width = Math.max(linked.width, FLOW.rootPad * 2 + FLOW.problem.w);
  // Horizontal spacing matches the spacing between layers of linked problems
  const gx = FLOW.group.layerGap;
  const perRow = Math.max(1, Math.floor((width - FLOW.rootPad * 2 + gx) / (FLOW.problem.w + gx)));
  const head = 32;
  const top = (linked.cards && Object.keys(linked.cards).length ? linked.height : FLOW.rootPad) + head;
  const cards = { ...linked.cards };
  lone.forEach((id, i) => { cards[id] = { x: FLOW.rootPad + (i % perRow) * (FLOW.problem.w + gx), y: top + Math.floor(i / perRow) * (FLOW.problem.h + FLOW.group.gap) }; });
  const rows = Math.ceil(lone.length / perRow);
  const h = rows * (FLOW.problem.h + FLOW.group.gap) - FLOW.group.gap;
  return { ...linked, width, height: top + h + FLOW.rootPad, cards, frames: [...linked.frames, { id: 'alone', kind: 'note', x: FLOW.rootPad, y: top - head, w: width - FLOW.rootPad * 2, h: head + h }] };
}

// The diagrams of the whole map, then of each milestone and of what no milestone has, laid out again with only what the milestone filter of the screen keeps (ADR-0068):
// the action diagrams with the actions in it, the problem diagrams with the problems they move (for NO_MILESTONE, the problems no action in a milestone moves).
// Laying out a milestone takes time in proportion to the actions in it
export async function flowLayouts(d: KnowledgeBase): Promise<Flows> {
  const whole = await layoutsOf(d, d);
  if (!d.milestones.length) return whole;
  const byMilestone: Record<string, FlowSet> = {};
  for (const key of [...d.milestones.map((x) => x.id), NO_MILESTONE]) {
    const inIt = (a: KnowledgeBase['actions'][number]) => (key === NO_MILESTONE ? !a.milestone : a.milestone === key);
    const moved = problemsMovedBy(d.approaches, d.actions.filter((a) => (key === NO_MILESTONE ? !!a.milestone : inIt(a))));
    const keep = (pid: string) => moved.has(pid) === (key !== NO_MILESTONE);
    const actions = d.actions.filter(inIt);
    const ids = new Set(actions.map((a) => a.id));
    const problems = d.problems.filter((p) => keep(p.id));
    byMilestone[key] = await layoutsOf(
      { ...d, actions, actionLinks: d.actionLinks.filter((l) => ids.has(l.from) && ids.has(l.to)) },
      { ...d, problems, problemLinks: d.problemLinks.filter((l) => keep(l.up) && keep(l.down)) },
    );
  }
  return { ...whole, byMilestone };
}

// The five diagrams: the action diagrams from da, the problem diagrams from dp (the same knowledge base unless a milestone narrows them apart)
async function layoutsOf(da: KnowledgeBase, dp: KnowledgeBase): Promise<FlowSet> {
  const d = da;
  // Actions under an approach go in that problem's frame (ADR-0029)
  // Everything looked up per problem is indexed once here: a diagram walks every problem, and a lookup per problem over every item grew with the square of the map
  const approachOf = new Map(d.approaches.map((x) => [x.id, x]));
  const problemOf = (a: KnowledgeBase['actions'][number]) => a.problem ?? (a.approach ? approachOf.get(a.approach)?.problem : undefined);
  const actionsOf = new Map<string, KnowledgeBase['actions']>();
  for (const a of d.actions) { const p = problemOf(a); if (p) { const xs = actionsOf.get(p); if (xs) xs.push(a); else actionsOf.set(p, [a]); } }
  const approachesOf = new Map<string, KnowledgeBase['approaches']>();
  for (const x of d.approaches) { const xs = approachesOf.get(x.problem); if (xs) xs.push(x); else approachesOf.set(x.problem, [x]); }
  const actionLinks = indexLinks(d.actionLinks.map((l) => ({ from: l.from, to: l.to })));
  const problemLinks = indexLinks(dp.problemLinks.filter((l) => l.kind !== 'same').map((l) => ({ from: l.up, to: l.down })));
  const rootOpts = packed('1.6', FLOW.rootGap, pad(FLOW.rootPad, FLOW.rootPad));
  const areaOpts = packed('1.2', FLOW.area.gap, pad(FLOW.area.padTop, FLOW.area.pad));
  const goalIds = [...d.goals].map((g) => g.id).sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
  const known = new Set(goalIds);
  const goalLinksOf = new Map<string, KnowledgeBase['goalLinks']>();
  for (const l of d.goalLinks) { const xs = goalLinksOf.get(l.problem); if (xs) xs.push(l); else goalLinksOf.set(l.problem, [l]); }
  const mainOf = (pid: string) => { const ls = goalLinksOf.get(pid) ?? []; const g = (ls.find((l) => l.main) ?? ls[0])?.goal; return g && known.has(g) ? g : '-'; };

  // The frame of a problem in the nested map (ADR-0062): the frames of its approaches with their actions, then the actions directly under it, layered left to right.
  // Links between actions of one approach, or between actions directly under the problem, are routed by ELK. Links that leave an approach order the frames
  // (one link per pair of frames) and are drawn by the screen as curves
  // Each action card is as tall as its name (ADR-0078)
  const names = new Map(d.actions.map((a) => [a.id, a.name]));
  const cardOf = (id: string): Size => ({ w: FLOW.action.w, h: actionCardH(nameLines(names.get(id) ?? '')) });
  const problemFrame = (pid: string): ElkNode => {
    const acts = actionsOf.get(pid) ?? [];
    const used = new Set(acts.map((a) => a.approach));
    const aps = (approachesOf.get(pid) ?? []).filter((x) => used.has(x.id));
    const apIds = new Set(aps.map((x) => x.id));
    const holder = new Map(acts.map((a) => [a.id, a.approach && apIds.has(a.approach) ? a.approach : a.id]));
    const direct = acts.filter((a) => holder.get(a.id) === a.id).map((a) => a.id);
    const node = leaf(pid, direct, actionLinks, cardOf, layered(pad(FLOW.group.padTop, FLOW.group.pad)));
    node.children!.unshift(...aps.map((x) => leaf(x.id, acts.filter((a) => a.approach === x.id).map((a) => a.id), actionLinks, cardOf, layered(pad(FLOW.approach.padTop, FLOW.approach.pad), '1.6'))));
    const order = new Set<string>();
    for (const l of linksAmong(actionLinks, acts.map((a) => a.id))) {
      const [f, t] = [holder.get(l.from), holder.get(l.to)];
      if (f && t && f !== t && (apIds.has(f) || apIds.has(t))) order.add(`${f}>${t}`);
    }
    node.edges!.push(...[...order].map((k, i) => { const [f, t] = k.split('>'); return { id: `${pid}-o${i}`, sources: [f], targets: [t] }; }));
    return node;
  };
  const withActions = (p: KnowledgeBase['problems'][number]) => actionsOf.has(p.id);
  // Actions: area > problem > approach > action
  // The names of the outermost frames, which take as many lines as they need (ADR-0098). The problem diagrams show counts after them
  const frameNames = new Map<string, string>([...d.areas.map((a) => [a.id, a.name] as const), ...d.goals.map((g) => [g.id, g.name] as const)]);
  const headed = async (counts: boolean, g: ElkNode) => withHeads(await run(g), (id) => frameNames.get(id) ?? '', counts, rootOpts);
  const actionsGrouped = await headed(false, {
    id: 'root', layoutOptions: rootOpts,
    children: d.areas.map((area) => ({
      id: area.id, layoutOptions: areaOpts,
      children: d.problems.filter((p) => p.area === area.id && withActions(p)).map((p) => problemFrame(p.id)),
    })).filter((a) => a.children.length),
  });
  // Problems: area > problem
  const problemsGrouped = await headed(true, {
    id: 'root', layoutOptions: rootOpts,
    children: d.areas.map((area) => leaf(area.id, dp.problems.filter((p) => p.area === area.id).map((p) => p.id), problemLinks, FLOW.problem, layered(pad(FLOW.area.padTop, FLOW.area.pad), '1.4')))
      .filter((a) => a.children?.length),
  });
  // Actions: goal > problem > approach > action (ADR-0051, ADR-0062), with problems in the frame of their main goal as below
  const actionsByGoal = await headed(false, {
    id: 'root', layoutOptions: rootOpts,
    children: [...goalIds, '-'].map((gid) => ({
      id: gid, layoutOptions: areaOpts,
      children: d.problems.filter((p) => mainOf(p.id) === gid && withActions(p)).map((p) => problemFrame(p.id)),
    })).filter((g) => g.children.length),
  });
  // Problems: goal > problem (ADR-0051). A problem is in the frame of its main goal only; problems bundled into no goal are in the last frame ('-')
  const problemsByGoal = await headed(true, {
    id: 'root', layoutOptions: rootOpts,
    children: [...goalIds, '-'].map((gid) => leaf(gid, dp.problems.filter((p) => mainOf(p.id) === gid).map((p) => p.id), problemLinks, FLOW.problem, layered(pad(FLOW.area.padTop, FLOW.area.pad), '1.4')))
      .filter((g) => g.children?.length),
  });
  return {
    actionsGrouped: flatten(actionsGrouped.out, FLOW.action, ['area', 'problem', 'approach'], actionsGrouped.heads),
    actionsByGoal: flatten(actionsByGoal.out, FLOW.action, ['goal', 'problem', 'approach'], actionsByGoal.heads),
    problemsGrouped: flatten(problemsGrouped.out, FLOW.problem, ['area'], problemsGrouped.heads),
    problemsByGoal: flatten(problemsByGoal.out, FLOW.problem, ['goal'], problemsByGoal.heads),
    problemsFlat: await problemsFlat(dp, problemLinks),
  };
}
