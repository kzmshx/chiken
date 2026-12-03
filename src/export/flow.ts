// Lays out the map diagrams with ELK (shape in src/screen/payload.ts).
// Inside a frame, layered (left to right), with unlinked items packed in rows. Frames are packed with rectpacking.
// Links across frames are not given to ELK; the screen draws them as curves (ELK routing them breaks the frame layout).

import ELK from 'elkjs/lib/elk.bundled.js';
import { FLOW, type FlowFrame, type FlowLayout, type Flows } from '../screen/payload';
import type { KnowledgeBase } from '../domain/types';
import { problemOfAction } from '../domain/levels';

type Pt = { x: number; y: number };
type ElkEdge = { id: string; sources: string[]; targets: string[]; sections?: { startPoint: Pt; endPoint: Pt; bendPoints?: Pt[] }[] };
type ElkNode = { id: string; x?: number; y?: number; width?: number; height?: number; children?: ElkNode[]; edges?: ElkEdge[]; layoutOptions?: Record<string, string> };
type Link = { from: string; to: string };

const pad = (top: number, side: number) => `[top=${top},left=${side},bottom=${side},right=${side}]`;
const packed = (aspect: string, gap: number, p: string) => ({ 'elk.algorithm': 'rectpacking', 'elk.aspectRatio': aspect, 'elk.spacing.nodeNode': String(gap), 'elk.padding': p });
const layered = (p: string, aspect = '2.2') => ({
  'elk.algorithm': 'layered', 'elk.direction': 'RIGHT', 'elk.separateConnectedComponents': 'true', 'elk.aspectRatio': aspect,
  'elk.spacing.nodeNode': String(FLOW.group.gap), 'elk.spacing.componentComponent': String(FLOW.group.gap),
  'elk.layered.spacing.nodeNodeBetweenLayers': String(FLOW.group.layerGap), 'elk.layered.spacing.edgeNodeBetweenLayers': '12',
  'elk.edgeRouting': 'ORTHOGONAL', 'elk.padding': p,
});

// Cards placed inside, and links closed within them
function leaf(id: string, cards: string[], links: Link[], size: { w: number; h: number }, opts: Record<string, string>): ElkNode {
  const inside = new Set(cards);
  return {
    id, layoutOptions: opts,
    children: cards.map((c) => ({ id: c, width: size.w, height: size.h })),
    edges: links.filter((l) => inside.has(l.from) && inside.has(l.to)).map((l, i) => ({ id: `${id}-${i}`, sources: [l.from], targets: [l.to] })),
  };
}

// Converts ELK output to global coordinates. frameKinds is the frame kind per depth (null for depths without frames)
function flatten(out: ElkNode, card: { w: number; h: number }, frameKinds: ('area' | 'goal' | 'problem' | null)[]): FlowLayout {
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
        if (kind) frames.push({ id: c.id, kind, x, y, w: c.width ?? 0, h: c.height ?? 0 });
        walk(c, x, y, depth + 1);
      } else cards[c.id] = { x, y };
    }
  };
  walk(out, 0, 0, 0);
  return { width: out.width ?? 0, height: out.height ?? 0, card, frames, cards, routes };
}

const elk = new ELK();
const run = async (g: ElkNode) => (await elk.layout(g as never)) as unknown as ElkNode;

// Problems: no frames. Linked problems are layered left to right; unlinked problems (with no similar-structure links either) are packed in rows below under a heading (a note frame)
async function problemsFlat(d: KnowledgeBase, links: Link[]): Promise<FlowLayout> {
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

export async function flowLayouts(d: KnowledgeBase): Promise<Flows> {
  // Actions under an approach go in that problem's frame (ADR-0029)
  const problemOf = (a: KnowledgeBase['actions'][number]) => problemOfAction(d.approaches, a);
  const actionLinks: Link[] = d.actionLinks.map((l) => ({ from: l.from, to: l.to }));
  const problemLinks: Link[] = d.problemLinks.filter((l) => l.kind !== 'same').map((l) => ({ from: l.up, to: l.down }));
  const rootOpts = packed('1.6', FLOW.rootGap, pad(FLOW.rootPad, FLOW.rootPad));
  const areaOpts = packed('1.2', FLOW.area.gap, pad(FLOW.area.padTop, FLOW.area.pad));
  const goalIds = [...d.goals].map((g) => g.id).sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
  const known = new Set(goalIds);
  const mainOf = (pid: string) => { const ls = d.goalLinks.filter((l) => l.problem === pid); const g = (ls.find((l) => l.main) ?? ls[0])?.goal; return g && known.has(g) ? g : '-'; };

  // Actions: area > problem > action
  const actionsGrouped = await run({
    id: 'root', layoutOptions: rootOpts,
    children: d.areas.map((area) => ({
      id: area.id, layoutOptions: areaOpts,
      children: d.problems.filter((p) => p.area === area.id && d.actions.some((a) => problemOf(a) === p.id))
        .map((p) => leaf(p.id, d.actions.filter((a) => problemOf(a) === p.id).map((a) => a.id), actionLinks, FLOW.action, layered(pad(FLOW.group.padTop, FLOW.group.pad)))),
    })).filter((a) => a.children.length),
  });
  // Actions: no frames. Linked ones left to right, unlinked ones packed in rows
  const actionsFlat = await run(leaf('root', d.actions.map((a) => a.id), actionLinks, FLOW.action, layered(pad(FLOW.rootPad, FLOW.rootPad), '1.8')));
  // Problems: area > problem
  const problemsGrouped = await run({
    id: 'root', layoutOptions: rootOpts,
    children: d.areas.map((area) => leaf(area.id, d.problems.filter((p) => p.area === area.id).map((p) => p.id), problemLinks, FLOW.problem, layered(pad(FLOW.area.padTop, FLOW.area.pad), '1.4')))
      .filter((a) => a.children?.length),
  });
  // Actions: goal > problem > action (ADR-0051), with problems in the frame of their main goal as below
  const actionsByGoal = await run({
    id: 'root', layoutOptions: rootOpts,
    children: [...goalIds, '-'].map((gid) => ({
      id: gid, layoutOptions: areaOpts,
      children: d.problems.filter((p) => mainOf(p.id) === gid && d.actions.some((a) => problemOf(a) === p.id))
        .map((p) => leaf(p.id, d.actions.filter((a) => problemOf(a) === p.id).map((a) => a.id), actionLinks, FLOW.action, layered(pad(FLOW.group.padTop, FLOW.group.pad)))),
    })).filter((g) => g.children.length),
  });
  // Problems: goal > problem (ADR-0051). A problem is in the frame of its main goal only; problems bundled into no goal are in the last frame ('-')
  const problemsByGoal = await run({
    id: 'root', layoutOptions: rootOpts,
    children: [...goalIds, '-'].map((gid) => leaf(gid, d.problems.filter((p) => mainOf(p.id) === gid).map((p) => p.id), problemLinks, FLOW.problem, layered(pad(FLOW.area.padTop, FLOW.area.pad), '1.4')))
      .filter((g) => g.children?.length),
  });
  return {
    actionsGrouped: flatten(actionsGrouped, FLOW.action, ['area', 'problem']),
    actionsByGoal: flatten(actionsByGoal, FLOW.action, ['goal', 'problem']),
    actionsFlat: flatten(actionsFlat, FLOW.action, []),
    problemsGrouped: flatten(problemsGrouped, FLOW.problem, ['area']),
    problemsByGoal: flatten(problemsByGoal, FLOW.problem, ['goal']),
    problemsFlat: await problemsFlat(d, problemLinks),
  };
}
