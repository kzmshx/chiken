// マップの図の座標を ELK で決める（schema/flow.ts の形）。
// 枠の中は layered（左から右）で並べ、ほかとつながらないものは行に詰める。枠は rectpacking で詰める。
// 枠をまたぐつながりは ELK に渡さず、画面で曲線を引く（枠をまたぐ線を ELK に引かせると、枠の並びが崩れるため）。

import ELK from 'elkjs/lib/elk.bundled.js';
import { FLOW, type FlowFrame, type FlowLayout, type Flows } from '../../schema/flow';
import type { MapData } from '../../schema/types';
import { problemOfAction } from '../../schema/tree';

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

// 中に置くカードと、その中だけで閉じるつながり
function leaf(id: string, cards: string[], links: Link[], size: { w: number; h: number }, opts: Record<string, string>): ElkNode {
  const inside = new Set(cards);
  return {
    id, layoutOptions: opts,
    children: cards.map((c) => ({ id: c, width: size.w, height: size.h })),
    edges: links.filter((l) => inside.has(l.from) && inside.has(l.to)).map((l, i) => ({ id: `${id}-${i}`, sources: [l.from], targets: [l.to] })),
  };
}

// ELK の結果を、全体の座標に直す。frameKinds は深さごとの枠の種類（枠でない深さは null）
function flatten(out: ElkNode, card: { w: number; h: number }, frameKinds: ('area' | 'problem' | null)[]): FlowLayout {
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

// 課題: 枠なし。つながる課題は左から右へ層に並べ、ほかとつながらない課題（似た構造のつながりも持たない）は、その下に見出し（note の枠）を付けて行に詰める
async function problemsFlat(d: MapData, links: Link[]): Promise<FlowLayout> {
  const touched = new Set(d.problemLinks.flatMap((l) => [l.up, l.down]));
  const ids = d.problems.map((p) => p.id);
  const linked = flatten(await run(leaf('root', ids.filter((id) => touched.has(id)), links, FLOW.problem, layered(pad(FLOW.rootPad, FLOW.rootPad), '1.8'))), FLOW.problem, []);
  const lone = ids.filter((id) => !touched.has(id));
  if (!lone.length) return linked;
  const width = Math.max(linked.width, FLOW.rootPad * 2 + FLOW.problem.w);
  // 横の間は、つながる課題の層の間と同じにする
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

export async function flowLayouts(d: MapData): Promise<Flows> {
  // アプローチの下のアクションは、その課題の枠に入れる（ADR-0029）
  const problemOf = (a: MapData['actions'][number]) => problemOfAction(d.approaches, a);
  const actionLinks: Link[] = d.actionLinks.map((l) => ({ from: l.from, to: l.to }));
  const problemLinks: Link[] = d.problemLinks.filter((l) => l.kind !== 'same').map((l) => ({ from: l.up, to: l.down }));
  const rootOpts = packed('1.6', FLOW.rootGap, pad(FLOW.rootPad, FLOW.rootPad));
  const areaOpts = packed('1.2', FLOW.area.gap, pad(FLOW.area.padTop, FLOW.area.pad));

  // アクション: 領域 > 課題 > アクション
  const actionsGrouped = await run({
    id: 'root', layoutOptions: rootOpts,
    children: d.areas.map((area) => ({
      id: area.id, layoutOptions: areaOpts,
      children: d.problems.filter((p) => p.area === area.id && d.actions.some((a) => problemOf(a) === p.id))
        .map((p) => leaf(p.id, d.actions.filter((a) => problemOf(a) === p.id).map((a) => a.id), actionLinks, FLOW.action, layered(pad(FLOW.group.padTop, FLOW.group.pad)))),
    })).filter((a) => a.children.length),
  });
  // アクション: 枠なし。つながるものは左から右へ、つながらないものは行に詰める
  const actionsFlat = await run(leaf('root', d.actions.map((a) => a.id), actionLinks, FLOW.action, layered(pad(FLOW.rootPad, FLOW.rootPad), '1.8')));
  // 課題: 領域 > 課題
  const problemsGrouped = await run({
    id: 'root', layoutOptions: rootOpts,
    children: d.areas.map((area) => leaf(area.id, d.problems.filter((p) => p.area === area.id).map((p) => p.id), problemLinks, FLOW.problem, layered(pad(FLOW.area.padTop, FLOW.area.pad), '1.4')))
      .filter((a) => a.children?.length),
  });
  return {
    actionsGrouped: flatten(actionsGrouped, FLOW.action, ['area', 'problem']),
    actionsFlat: flatten(actionsFlat, FLOW.action, []),
    problemsGrouped: flatten(problemsGrouped, FLOW.problem, ['area']),
    problemsFlat: await problemsFlat(d, problemLinks),
  };
}
