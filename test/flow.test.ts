// The coordinates of the map diagrams decided at build time (src/export/flow.ts): the nested map of actions (ADR-0062).

import assert from 'node:assert/strict';
import path from 'node:path';
import { test } from 'node:test';
import { REPO } from './helpers';
import { readDataFolder } from '../src/store/markdown-folder/read';
import { flowLayouts, nameLines } from '../src/export/flow';
import { FLOW, FRAME_WIDEST, frameHead, frameWidth } from '../src/screen/payload';
import { problemOfAction } from '../src/domain/levels';
import { CHAIN_GAP, chainLayout, FOCUS_ROW_GAP, FOCUS_SIDE, focusLayout, focusRoom } from '../src/screen/state/focus';

type FlowLayout = Awaited<ReturnType<typeof flowLayouts>>['actionsByGoal'];
type FlowFrame = FlowLayout['frames'][number];

const inside = (c: { x: number; y: number; w: number; h: number }, f: FlowFrame) => c.x >= f.x && c.y >= f.y && c.x + c.w <= f.x + f.w && c.y + c.h <= f.y + f.h;

test('the nested map puts every action in the frame of its approach or its problem, approach frames in the frame of their problem, and problem frames in a goal or area frame (ADR-0062)', async () => {
  const d = readDataFolder(path.join(REPO, 'test', 'fixtures', 'root')).map;
  const flows = await flowLayouts(d);
  assert.equal('actionsFlat' in flows, false);
  for (const [name, layout, outer] of [['by goal', flows.actionsByGoal, 'goal'], ['by area', flows.actionsGrouped, 'area']] as [string, FlowLayout, string][]) {
    const frame = (kind: string, id: string) => layout.frames.find((f) => f.kind === kind && f.id === id);
    const { w, h } = layout.card;
    const approaches = d.approaches.filter((x) => d.actions.some((a) => a.approach === x.id));
    assert.ok(approaches.length > 0, 'the example data has an approach with actions');
    for (const x of approaches) {
      const f = frame('approach', x.id);
      assert.ok(f, `${name}: frame of ${x.id}`);
      assert.ok(inside(f, frame('problem', x.problem)!), `${name}: ${x.id} inside ${x.problem}`);
    }
    for (const a of d.actions) {
      const p = layout.cards[a.id];
      const pid = problemOfAction(d.approaches, a);
      if (!pid) continue; // actions directly under a keep goal are not in the action diagram
      assert.ok(p, `${name}: card of ${a.id}`);
      const holder = a.approach ? frame('approach', a.approach)! : frame('problem', pid)!;
      assert.ok(inside({ ...p, w, h: p.h ?? h }, holder), `${name}: ${a.id} inside ${holder.id}`);
      // An action directly under the problem is not inside any approach frame
      if (!a.approach) assert.ok(!layout.frames.some((f) => f.kind === 'approach' && inside({ ...p, w, h: p.h ?? h }, f)), `${name}: ${a.id} outside approach frames`);
    }
    for (const f of layout.frames.filter((x) => x.kind === 'problem')) assert.ok(layout.frames.some((o) => o.kind === outer && inside(f, o)), `${name}: ${f.id} inside a ${outer} frame`);
  }
});

test('each action card is as tall as its name takes, from one line to three (ADR-0078)', async () => {
  assert.equal(nameLines('Ask the vendor'), 1);
  assert.equal(nameLines('Write the runbook for restoring a database from the nightly snapshot and test it'), 3);
  assert.equal(nameLines('\u3042'.repeat(15)), 1);
  assert.equal(nameLines('\u3042'.repeat(17)), 2);
  const d = readDataFolder(path.join(REPO, 'test', 'fixtures', 'root')).map;
  const layout = (await flowLayouts(d)).actionsByGoal;
  const heights = new Set(Object.values(layout.cards).map((c) => c.h ?? layout.card.h));
  for (const h of heights) assert.ok(h <= layout.card.h, `${h} no taller than the tallest card`);
  for (const [id, c] of Object.entries(layout.cards)) {
    const a = d.actions.find((x) => x.id === id)!;
    assert.equal(c.h ?? layout.card.h, Math.min(layout.card.h, 50 + 21 * Math.min(3, nameLines(a.name))), `${id} as tall as its name`);
  }
});

test('focusing on a goal keeps the frame of that goal alone, with what is inside it, moved to the top left and the same size (ADR-0063)', async () => {
  const d = readDataFolder(path.join(REPO, 'test', 'fixtures', 'root')).map;
  const flows = await flowLayouts(d);
  for (const layout of [flows.actionsByGoal, flows.problemsByGoal] as FlowLayout[]) {
    const g = layout.frames.find((f) => f.kind === 'goal')!;
    const f = focusLayout(layout, [g.id])!;
    assert.ok(f, `focus on ${g.id}`);
    const goal = f.frames.find((x) => x.kind === 'goal')!;
    assert.deepEqual(f.frames.filter((x) => x.kind === 'goal').map((x) => x.id), [g.id], 'no other goal frame');
    assert.equal(goal.w, g.w);
    assert.equal(goal.h, g.h);
    assert.ok(goal.x >= 0 && goal.y >= 0 && goal.x + goal.w <= f.width && goal.y + goal.h <= f.height, 'the goal frame fits in the focused layout');
    const { w, h } = layout.card;
    const kept = Object.keys(layout.cards).filter((id) => { const c = layout.cards[id]; return c.x >= g.x && c.y >= g.y && c.x + w <= g.x + g.w && c.y + (c.h ?? h) <= g.y + g.h; });
    assert.deepEqual(Object.keys(f.cards).sort(), kept.sort(), 'the cards inside the goal frame and no others');
    for (const id of kept) assert.equal(f.cards[id].x - goal.x, layout.cards[id].x - g.x, `${id} keeps its place in the frame`);
    for (const k of Object.keys(f.routes)) { const [a, b] = k.split('>'); assert.ok(a in f.cards && b in f.cards, `route ${k} stays inside`); }
  }
  assert.equal(focusLayout(flows.actionsByGoal, ['G-none']), null);
});

test('focusing on several goals puts their frames in rows in the given order, apart, each keeping what is inside it (ADR-0065)', async () => {
  const d = readDataFolder(path.join(REPO, 'test', 'fixtures', 'root')).map;
  const flows = await flowLayouts(d);
  for (const layout of [flows.actionsByGoal, flows.problemsByGoal] as FlowLayout[]) {
    const ids = layout.frames.filter((f) => f.kind === 'goal').map((f) => f.id).reverse();
    assert.ok(ids.length >= 2, 'the fixture has two goal frames or more');
    const f = focusLayout(layout, [...ids, 'G-none'])!;
    const goals = f.frames.filter((x) => x.kind === 'goal');
    assert.deepEqual(goals.map((x) => x.id), ids, 'in the given order, skipping goals without a frame');
    for (let i = 1; i < goals.length; i++) {
      const [a, b] = [goals[i - 1], goals[i]];
      if (b.y === a.y) assert.ok(b.x >= a.x + a.w + FOCUS_SIDE * 2, `${b.id} leaves room for the marks after ${a.id}`);
      else assert.ok(b.x === FOCUS_SIDE && b.y >= a.y + a.h + FOCUS_ROW_GAP, `${b.id} starts a row below ${a.id}`);
    }
    for (const g of goals) assert.ok(g.x + g.w <= f.width && g.y + g.h <= f.height, `${g.id} fits`);
    const { w, h } = layout.card;
    for (const g of goals) {
      const o = layout.frames.find((x) => x.kind === 'goal' && x.id === g.id)!;
      for (const [id, c] of Object.entries(layout.cards)) {
        if (!(c.x >= o.x && c.y >= o.y && c.x + w <= o.x + o.w && c.y + (c.h ?? h) <= o.y + o.h)) continue;
        assert.deepEqual([f.cards[id].x - g.x, f.cards[id].y - g.y], [c.x - o.x, c.y - o.y], `${id} keeps its place in ${g.id}`);
      }
    }
  }
});

test('focused frames wrap into rows that fit the screen at the readable zoom, as full as they can be (ADR-0075)', () => {
  const frame = (i: number) => ({ kind: 'goal', id: `G${i}`, x: i * 1000, y: 0, w: 400, h: 300 });
  const layout = { width: 11000, height: 300, card: { w: 200, h: 60 }, frames: Array.from({ length: 11 }, (_, i) => frame(i)), cards: {}, routes: {} } as unknown as FlowLayout;
  const screen = 1600;
  const f = focusLayout(layout, layout.frames.map((x) => x.id), [], screen)!;
  const room = focusRoom(screen);
  assert.ok(f.width <= room, `width ${f.width} fits ${room}`);
  const slot = 400 + FOCUS_SIDE * 2;
  assert.equal(new Set(f.frames.map((x) => x.y)).size, Math.ceil(11 / Math.floor(room / slot)), 'rows as full as fits');
  for (const g of f.frames) assert.ok(g.x + g.w <= f.width && g.y + g.h <= f.height, `${g.id} fits`);
  // A frame wider than the screen at that zoom sits alone in its row
  const wide = { ...layout, frames: layout.frames.map((x, i) => ({ ...x, w: i === 0 ? 3000 : 400 })) } as FlowLayout;
  const w = focusLayout(wide, ['G0', 'G1'], [], screen)!;
  assert.equal(new Set(w.frames.map((x) => x.y)).size, 2);
});

test('frames that links join leave the order they were added in when that shortens the lines between them, and keep it otherwise (ADR-0075)', () => {
  // Three frames in a row; cards at the left and right ends of each. A links to C: added A, B, C, the line runs over B
  const frames = ['A', 'B', 'C'].map((id, i) => ({ kind: 'goal', id, x: i * 1000, y: 0, w: 600, h: 200 }));
  const cards = Object.fromEntries(frames.flatMap((g) => [[`${g.id}l`, { x: g.x + 10, y: 10 }], [`${g.id}r`, { x: g.x + 390, y: 10 }]]));
  const layout = { width: 3000, height: 200, card: { w: 200, h: 60 }, frames, cards, routes: {} } as unknown as FlowLayout;
  const order = (l: FlowLayout) => l.frames.filter((x) => x.kind === 'goal').sort((a, b) => a.y - b.y || a.x - b.x).map((x) => x.id);
  assert.deepEqual(order(focusLayout(layout, ['A', 'B', 'C'], [], 4000)!), ['A', 'B', 'C'], 'no links: the order they were added in');
  const linked = focusLayout(layout, ['A', 'B', 'C'], [{ from: 'Ar', to: 'Cl' }], 4000)!;
  const o = order(linked);
  assert.equal(Math.abs(o.indexOf('A') - o.indexOf('C')), 1, `A next to C: ${o.join(' ')}`);
  for (const g of linked.frames) assert.ok(g.x + g.w <= linked.width, `${g.id} fits`);
});

test('linked frames slide toward the other ends of their links within the room they have, and the whole keeps its size (ADR-0079)', () => {
  // A wide frame over a narrow one: the narrow one goes below, and its card at the left links to a card at the right of the wide one
  const frames = [{ kind: 'goal', id: 'A', x: 0, y: 0, w: 2400, h: 900 }, { kind: 'goal', id: 'B', x: 3000, y: 0, w: 600, h: 300 }];
  const cards = { Ar: { x: 1700, y: 400 }, Bl: { x: 3010, y: 10 } };
  const layout = { width: 3600, height: 900, card: { w: 200, h: 60 }, frames, cards, routes: {} } as unknown as FlowLayout;
  const plain = focusLayout(layout, ['A', 'B'], [], 1600)!;
  const linked = focusLayout(layout, ['A', 'B'], [{ from: 'Ar', to: 'Bl' }], 1600)!;
  const b = (l: FlowLayout) => l.frames.find((f) => f.id === 'B')!;
  assert.ok(b(plain).y > 900 && b(linked).y === b(plain).y, 'B goes below A');
  assert.equal(b(plain).x, FOCUS_SIDE, 'without links, B starts at the left');
  assert.equal(linked.cards.Bl.x, linked.cards.Ar.x, 'B slides right until its card is under the card it links to');
  assert.deepEqual([linked.width, linked.height], [plain.width, plain.height]);
  for (const g of linked.frames) assert.ok(g.x >= FOCUS_SIDE && g.x + g.w <= linked.width + FOCUS_SIDE, `${g.id} stays inside`);
});

test('each milestone, and what no milestone has, is laid out again with only what the milestone filter keeps (ADR-0068)', async () => {
  const d = readDataFolder(path.join(REPO, 'test', 'fixtures', 'root')).map;
  const flows = await flowLayouts(d);
  assert.deepEqual(Object.keys(flows.byMilestone ?? {}), ['2027Q1', '2027Q2', '_none']);
  const cards = (l: FlowLayout) => Object.keys(l.cards).sort();
  const q1 = flows.byMilestone!['2027Q1'];
  // The actions of the milestone alone, each in the frame of its approach or problem; the keep action has no problem and no frame
  for (const l of [q1.actionsByGoal, q1.actionsGrouped]) {
    assert.deepEqual(cards(l), ['A003', 'A004']);
    const ap = l.frames.find((f) => f.kind === 'approach' && f.id === 'AP01')!;
    for (const id of ['A003', 'A004']) assert.ok(inside({ ...l.card, ...l.cards[id] }, ap), `${id} inside AP01`);
    assert.deepEqual(l.frames.filter((f) => f.kind === 'problem').map((f) => f.id), ['P02']);
  }
  // The problems the actions of the milestone move
  for (const l of [q1.problemsByGoal, q1.problemsGrouped, q1.problemsFlat]) assert.deepEqual(cards(l), ['P02']);
  // A milestone with no actions has nothing in it
  assert.deepEqual(cards(flows.byMilestone!['2027Q2'].actionsByGoal), []);
  // No milestone: the actions without one, and the problems no action in a milestone moves
  const none = flows.byMilestone!._none;
  assert.deepEqual(cards(none.actionsByGoal), ['A001', 'A002']);
  assert.deepEqual(cards(none.problemsByGoal), ['P01', 'P03']);
  // The whole map stays as it was
  assert.deepEqual(cards(flows.actionsByGoal), ['A001', 'A002', 'A003', 'A004']);
});

test('the links across focused goals are drawn alone with the cards before and after them, in columns by how many come before (ADR-0082)', () => {
  // G1 holds a1 → a2 → a3 and a stray s1; G2 holds b1 → b2. a2 → b1 crosses the goals
  const frames = [{ kind: 'goal', id: 'G1', x: 0, y: 0, w: 2000, h: 600 }, { kind: 'goal', id: 'G2', x: 0, y: 800, w: 2000, h: 400 }];
  const cards = { a1: { x: 20, y: 60 }, a2: { x: 400, y: 60 }, a3: { x: 800, y: 60 }, s1: { x: 20, y: 300 }, b1: { x: 20, y: 860, h: 71 }, b2: { x: 400, y: 860 } };
  const layout = { width: 2000, height: 1200, card: { w: 200, h: 92 }, frames, cards, routes: { 'a1>a2': [] } } as unknown as FlowLayout;
  const links = [{ from: 'a1', to: 'a2' }, { from: 'a2', to: 'a3' }, { from: 'a2', to: 'b1' }, { from: 'b1', to: 'b2' }];
  assert.equal(chainLayout(layout, links.filter((l) => l.to !== 'b1')), null, 'no link across goals');
  const c = chainLayout(layout, links)!;
  assert.deepEqual(Object.keys(c.cards).sort(), ['a1', 'a2', 'b1', 'b2'], 'a3 follows a2 but not the link across; s1 is on no chain');
  const col = (id: string) => (c.cards[id].x - c.cards.a1.x) / (200 + CHAIN_GAP.x);
  assert.deepEqual(['a1', 'a2', 'b1', 'b2'].map(col), [0, 1, 2, 3]);
  assert.equal(c.cards.b1.h, 71, 'cards keep their height');
  const [g1, g2] = c.frames;
  assert.deepEqual([g1.id, g2.id], ['G1', 'G2']);
  assert.ok(g2.y >= g1.y + g1.h, 'a band per goal, one below the other');
  for (const id of Object.keys(c.cards)) {
    const g = id.startsWith('a') ? g1 : g2;
    assert.ok(c.cards[id].x >= g.x && c.cards[id].x + 200 <= g.x + g.w && c.cards[id].y >= g.y && c.cards[id].y + (c.cards[id].h ?? 92) <= g.y + g.h, `${id} inside ${g.id}`);
  }
  assert.deepEqual(c.routes, {});
});

test('a goal or area name longer than two lines gets a taller title row, and what is inside the frame starts below it (ADR-0098)', async () => {
  const base = readDataFolder(path.join(REPO, 'test', 'fixtures', 'root')).map;
  const long = 'New services start from a fixed template without asking the infrastructure team, with authentication, CI and monitoring built in';
  const d = { ...base, goals: base.goals.map((g, i) => (i === 0 ? { ...g, name: long } : g)), areas: base.areas.map((a, i) => (i === 0 ? { ...a, name: long } : a)) };
  const flows = await flowLayouts(d);
  const gid = d.goals[0].id;
  assert.ok(flows.actionsByGoal.frames.some((f) => f.kind === 'goal' && f.id === gid) && flows.problemsGrouped.frames.some((f) => f.kind === 'area' && f.id === d.areas[0].id), 'the example data draws both frames');
  for (const [name, layout, kind, id] of [['actions by goal', flows.actionsByGoal, 'goal', gid], ['problems by goal', flows.problemsByGoal, 'goal', gid], ['actions by area', flows.actionsGrouped, 'area', d.areas[0].id], ['problems by area', flows.problemsGrouped, 'area', d.areas[0].id]] as [string, FlowLayout, string, string][]) {
    const f = layout.frames.find((x) => x.kind === kind && x.id === id);
    if (!f) continue;
    assert.ok((f.head ?? 0) > FLOW.area.padTop, `${name}: ${id} has a taller title row (${f.head})`);
    const { w, h } = layout.card;
    for (const c of Object.values(layout.cards)) if (inside({ ...c, w, h: c.h ?? h }, f)) assert.ok(c.y >= f.y + f.head!, `${name}: a card starts below the title`);
    for (const x of layout.frames) if (x !== f && inside(x, f)) assert.ok(x.y >= f.y + f.head!, `${name}: ${x.id} starts below the title`);
    // Outermost frames do not overlap after packing again
    for (const x of layout.frames.filter((y) => y.kind === kind && y !== f)) assert.ok(x.x >= f.x + f.w || x.x + x.w <= f.x || x.y >= f.y + f.h || x.y + x.h <= f.y, `${name}: ${x.id} apart from ${id}`);
  }
  // A short name keeps the default row
  assert.equal(frameHead('Short', 600, false), FLOW.area.padTop);
});

test('a goal or area frame grows wider for a long name, up to FRAME_WIDEST, and the frames inside it with nothing to their right reach its right side (ADR-0099)', async () => {
  const card = FLOW.action.w + FLOW.group.pad * 2 + FLOW.area.pad * 2;
  const twoLines = 'Teams release schema changes from a pull request without waiting';
  const long = 'New services start from a fixed template without asking the infrastructure team, with authentication, CI and monitoring built in';
  // A name that fits in two lines at some width gets the narrowest such width; a short name and a wide frame stay as they are
  const w = frameWidth(twoLines, card, false);
  assert.ok(w > card && w <= FRAME_WIDEST, `widened to ${w}`);
  assert.ok(frameHead(twoLines, w, false) <= 2 * 25 + 20, 'two lines at the new width');
  assert.ok(frameHead(twoLines, w - 8, false) > 2 * 25 + 20, 'and not at a step narrower');
  assert.equal(frameWidth('Short', card, false), card);
  assert.equal(frameWidth(long, FRAME_WIDEST + 100, false), FRAME_WIDEST + 100);
  assert.ok(frameWidth(long, card, true) <= FRAME_WIDEST);

  const base = readDataFolder(path.join(REPO, 'test', 'fixtures', 'root')).map;
  const d = { ...base, goals: base.goals.map((g, i) => (i === 0 ? { ...g, name: long } : g)) };
  const flows = await flowLayouts(d);
  const gid = d.goals[0].id;
  let seen = 0;
  for (const [name, layout] of [['actions by goal', flows.actionsByGoal], ['problems by goal', flows.problemsByGoal], ...Object.entries(flows.byMilestone ?? {}).map(([k, x]) => [`actions by goal in ${k}`, x.actionsByGoal])] as [string, FlowLayout][]) {
    const f = layout.frames.find((x) => x.kind === 'goal' && x.id === gid);
    if (!f) continue;
    seen++;
    assert.equal(frameWidth(long, f.w, layout === flows.problemsByGoal), f.w, `${name}: ${gid} is as wide as its name asks`);
    const kids = layout.frames.filter((x) => x.kind === 'problem' && inside(x, f));
    for (const x of kids) if (!kids.some((y) => y !== x && y.x >= x.x + x.w && y.y < x.y + x.h && y.y + y.h > x.y)) assert.equal(x.x + x.w, f.x + f.w - FLOW.area.pad, `${name}: ${x.id} reaches the right side of ${gid}`);
    for (const x of layout.frames.filter((y) => y.kind === 'goal' && y !== f)) assert.ok(x.x >= f.x + f.w || x.x + x.w <= f.x || x.y >= f.y + f.h || x.y + x.h <= f.y, `${name}: ${x.id} apart from ${gid}`);
  }
  assert.ok(seen >= 3, `the example data draws the frame in ${seen} layouts`);
});
