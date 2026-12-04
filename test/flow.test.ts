// The coordinates of the map diagrams decided at build time (src/export/flow.ts): the nested map of actions (ADR-0062).

import assert from 'node:assert/strict';
import path from 'node:path';
import { test } from 'node:test';
import { REPO } from './helpers';
import { readDataFolder } from '../src/store/markdown-folder/read';
import { flowLayouts } from '../src/export/flow';
import { problemOfAction } from '../src/domain/levels';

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
      assert.ok(inside({ ...p, w, h }, holder), `${name}: ${a.id} inside ${holder.id}`);
      // An action directly under the problem is not inside any approach frame
      if (!a.approach) assert.ok(!layout.frames.some((f) => f.kind === 'approach' && inside({ ...p, w, h }, f)), `${name}: ${a.id} outside approach frames`);
    }
    // Every problem has a frame, also one without actions, so the order between problems and the lines of "also" reach it
    for (const p of d.problems) { const f = frame('problem', p.id); assert.ok(f && f.w > 0 && f.h > 0, `${name}: frame of ${p.id}`); }
    for (const f of layout.frames.filter((x) => x.kind === 'problem')) assert.ok(layout.frames.some((o) => o.kind === outer && inside(f, o)), `${name}: ${f.id} inside a ${outer} frame`);
  }
});
