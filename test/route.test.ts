// The routes of the lines of the map diagrams (src/screen/diagram/route.ts, ADR-0100): every link is one orthogonal line around the cards and the frame titles.

import assert from 'node:assert/strict';
import path from 'node:path';
import { test } from 'node:test';
import { REPO } from './helpers';
import { readDataFolder } from '../src/store/markdown-folder/read';
import { flowLayouts } from '../src/export/flow';
import { obstaclesOf, routeLinks, type Pt, type RouteLink } from '../src/screen/data/route';
import { cardBox, type FlowLayout } from '../src/screen/payload';

const links = (layout: FlowLayout, pairs: { from: string; to: string }[]): RouteLink[] =>
  pairs.filter((l) => layout.cards[l.from] && layout.cards[l.to]).map((l) => ({ key: `${l.from}>${l.to}`, from: { id: l.from, box: cardBox(layout, l.from)! }, to: { id: l.to, box: cardBox(layout, l.to)! } }));

// Whether the parts of a line, but the first and last (which leave and enter a card), stay out of every obstacle
const clear = (pts: Pt[], layout: FlowLayout) => {
  const obs = obstaclesOf(layout);
  for (let i = 1; i < pts.length - 2; i++) {
    const [a, b] = [pts[i], pts[i + 1]];
    for (let t = 1; t < 16; t++) {
      const x = a.x + ((b.x - a.x) * t) / 16, y = a.y + ((b.y - a.y) * t) / 16;
      if (obs.some((o) => x > o.l + 0.5 && x < o.r - 0.5 && y > o.t + 0.5 && y < o.b - 0.5)) return false;
    }
  }
  return true;
};

test('every link of the example diagrams is an orthogonal line from the side of one card to the side of the other, around the cards and frame titles (ADR-0100)', async () => {
  const d = readDataFolder(path.join(REPO, 'examples', 'acme')).map;
  const flows = await flowLayouts(d);
  const actionLinks = d.actionLinks.map((l) => ({ from: l.from, to: l.to }));
  const problemLinks = d.problemLinks.map((l) => ({ from: l.up, to: l.down }));
  let n = 0;
  for (const [name, layout, pairs] of [['actions by goal', flows.actionsByGoal, actionLinks], ['actions by area', flows.actionsGrouped, actionLinks], ['problems by goal', flows.problemsByGoal, problemLinks], ['problems', flows.problemsFlat, problemLinks]] as [string, FlowLayout, typeof actionLinks][]) {
    const ls = links(layout, pairs);
    const routes = routeLinks(layout, ls);
    for (const l of ls) {
      const pts = routes.get(l.key)!;
      n++;
      assert.ok(pts.length >= 2, `${name}: ${l.key} has a route`);
      for (let i = 0; i + 1 < pts.length; i++) assert.ok(pts[i].x === pts[i + 1].x || pts[i].y === pts[i + 1].y, `${name}: ${l.key} is orthogonal`);
      assert.ok(clear(pts, layout), `${name}: ${l.key} goes around the cards and titles`);
      const [a, b] = [cardBox(layout, l.key.split('>')[0])!, cardBox(layout, l.key.split('>')[1])!];
      const onSide = (p: Pt, c: typeof a, gap: number) => (Math.abs(p.x - (c.x - gap)) < 0.01 || Math.abs(p.x - (c.x + c.w + gap)) < 0.01) ? p.y > c.y && p.y < c.y + c.h : (Math.abs(p.y - (c.y - gap)) < 0.01 || Math.abs(p.y - (c.y + c.h + gap)) < 0.01) && p.x > c.x && p.x < c.x + c.w;
      assert.ok(onSide(pts[0], a, 0), `${name}: ${l.key} leaves a side of its card`);
      assert.ok(onSide(pts[pts.length - 1], b, 2), `${name}: ${l.key} ends just off a side of the other card`);
    }
  }
  assert.ok(n > 5, `the example data has links to route (${n})`);
});

test('a line goes around a card in its way, and lines that share a channel are spread apart (ADR-0100)', () => {
  // a → c with b between them; a → d along the same way
  const cards = { a: { x: 0, y: 100 }, b: { x: 300, y: 80 }, c: { x: 600, y: 100 }, d: { x: 600, y: 300 } };
  const layout = { width: 900, height: 500, card: { w: 200, h: 80 }, frames: [], cards } as unknown as FlowLayout;
  const routes = routeLinks(layout, links(layout, [{ from: 'a', to: 'c' }, { from: 'a', to: 'd' }]));
  const ac = routes.get('a>c')!;
  assert.ok(ac.length > 2, 'a → c bends around b');
  assert.ok(clear(ac, layout), 'and stays off b');
  const verticals = (pts: Pt[]) => pts.slice(1, -2).flatMap((p, i) => (p.x === pts[i + 2].x ? [p.x] : []));
  const [x1, x2] = [verticals(ac), verticals(routes.get('a>d')!)];
  for (const x of x1) assert.ok(!x2.includes(x), 'no two lines run on the same vertical');
});

test('a link to a point (the mark of an item outside the focused goals) ends at the point, coming from the side it is given (ADR-0100)', () => {
  const layout = { width: 900, height: 400, card: { w: 200, h: 80 }, frames: [], cards: { a: { x: 100, y: 100 } } } as unknown as FlowLayout;
  const routes = routeLinks(layout, [{ key: 'out', from: { id: 'a', box: cardBox(layout, 'a')! }, to: { at: { x: 600, y: 300 }, side: 'l' } }]);
  const pts = routes.get('out')!;
  assert.deepEqual(pts[pts.length - 1], { x: 600, y: 300 });
  assert.equal(pts[pts.length - 2].y, 300, 'the last part is horizontal');
  assert.ok(pts[pts.length - 2].x < 600, 'coming in from the left');
});
