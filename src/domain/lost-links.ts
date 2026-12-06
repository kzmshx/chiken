// The links an edit would drop as a side effect (ADR-0066): a link written in an item that is still there, pointing at an item that is gone.
// Each link is written on one side only (the owner): an insight link in the insight, the order between actions, approaches and problems in the later one,
// a goal link in the problem, a question link in the question, a question an action waits for in the action (ADR-0081), also and option in the action or approach, chosen in the question, a source link in the referring source.
// Removing an item takes the links written in it along with it, and a command that names a link (tag --remove, link --rm) drops a link whose ends are both still there.
// Neither is a side effect. A link that moved to another item (fold, promote, rm --into) is not dropped either: the owner holds a link of the same kind to an item it did not point at before.
// Kept as a plain function of two knowledge bases, so the transaction can compare before and after whatever the edit was

import type { KnowledgeBase } from './types';
import { refOf } from './insight-links';

export interface DroppedLink { owner: string; other: string; kind: string; reason?: string }

type Owned = DroppedLink & { type: string };

function owned(kb: KnowledgeBase): Owned[] {
  return [
    ...kb.insightLinks.map((l) => ({ type: 'insight', owner: l.insight, other: refOf(l), kind: 'insight', reason: l.reason })),
    ...kb.actionLinks.map((l) => ({ type: 'action', owner: l.to, other: l.from, kind: l.kind, reason: l.reason })),
    ...kb.approachLinks.map((l) => ({ type: 'approach', owner: l.to, other: l.from, kind: l.kind, reason: l.reason })),
    ...kb.problemLinks.map((l) => ({ type: 'problem', owner: l.down, other: l.up, kind: l.kind, reason: l.reason })),
    ...kb.goalLinks.map((l) => ({ type: 'goal', owner: l.problem, other: l.goal, kind: 'goal', reason: l.reason })),
    ...kb.questionLinks.map((l) => ({ type: 'question', owner: l.to, other: l.from, kind: l.kind, reason: l.reason })),
    ...kb.questionWaits.map((l) => ({ type: 'wait', owner: l.to, other: l.from, kind: l.kind, reason: l.reason })),
    ...kb.sourceLinks.map((l) => ({ type: 'source', owner: l.from, other: l.to, kind: l.kind, reason: l.reason })),
    ...[...kb.actions, ...kb.approaches].flatMap((x) => [
      ...(x.also ?? []).map((p) => ({ type: 'also', owner: x.id, other: p, kind: 'also' })),
      ...(x.option ? [{ type: 'option', owner: x.id, other: x.option, kind: 'option' }] : []),
    ]),
    ...kb.questions.flatMap((q) => (q.chosen ?? []).map((c) => ({ type: 'chosen', owner: q.id, other: c, kind: 'chosen' }))),
  ];
}

// The end conditions of goals and approaches are there as <ID>#<n> (an insight link may point at one, ADR-0093)
function ids(kb: KnowledgeBase): Set<string> {
  return new Set([
    ...[kb.goals, kb.problems, kb.approaches, kb.actions, kb.questions, kb.insights, kb.sources].flatMap((xs) => xs.map((x) => x.id)),
    ...[...kb.goals, ...kb.approaches].flatMap((x) => (x.ends ?? []).map((c) => `${x.id}#${c.n}`)),
  ]);
}

// moved names an item that went into another (rm --into, action fold, problem merge): a link to it is not dropped when its owner now holds the same kind of link to the other
export function droppedLinks(before: KnowledgeBase, after: KnowledgeBase, moved: { from: string; into: string }[] = []): DroppedLink[] {
  const here = ids(after);
  const key = (l: Owned) => `${l.type}|${l.owner}|${l.other}`;
  const now = owned(after);
  const kept = new Set(now.map(key));
  const was = owned(before);
  const pointedBefore = new Set(was.map(key));
  // Owners that point at something new with a link of the same kind: what was dropped from them moved there
  const gained = new Set(now.filter((l) => !pointedBefore.has(key(l))).map((l) => `${l.type}|${l.owner}`));
  return was
    .filter((l) => here.has(l.owner) && !here.has(l.other) && !kept.has(key(l)) && !gained.has(`${l.type}|${l.owner}`))
    .filter((l) => !moved.some((x) => l.other === x.from && kept.has(key({ ...l, other: x.into }))))
    .map(({ owner, other, kind, reason }) => ({ owner, other, kind, ...(reason ? { reason } : {}) }));
}

// The links that items other than this one hold to it: what removing it drops, unless the insight links among them are moved (the screen lists them before removing)
export function linksHeldTo(kb: KnowledgeBase, id: string): DroppedLink[] {
  return owned(kb).filter((l) => l.other === id && l.owner !== id).map(({ owner, other, kind, reason }) => ({ owner, other, kind, ...(reason ? { reason } : {}) }));
}
