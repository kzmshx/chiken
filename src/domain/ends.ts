// The end conditions of a goal or an approach, and the links that say which of them an action or approach moves (ADR-0085).
// The conditions are the numbered items of the "done when" section of the body ("1. …"). The number is read as written, so reordering the list does not renumber them;
// a condition is pointed to as <goal or approach>#<n> (G04#1, AP08#2)

export interface End { n: number; text: string }

// The numbered items at the start of a line, each with the lines under it until the next item. As in Markdown, after a blank line
// only an indented line still belongs to the item: a paragraph at the start of the line ends the list, and is not read into the item above
export function parseEnds(text: string | undefined): End[] {
  const out: End[] = [];
  let open = false;
  let blank = false;
  for (const line of (text ?? '').split('\n')) {
    const m = /^(\d+)\.\s+(.*)$/.exec(line);
    if (m) { out.push({ n: Number(m[1]), text: m[2].trim() }); open = true; blank = false; continue; }
    if (!line.trim()) { blank = true; continue; }
    if (blank && !/^\s/.test(line)) open = false;
    blank = false;
    if (open) out[out.length - 1].text += ` ${line.trim()}`;
  }
  return out;
}

export const END_REF = /^((?:G|AP)\d{2,})#(\d+)$/;
export const isEndRef = (x: string) => END_REF.test(x);
// The goal or approach a condition belongs to, and its number
export function endOf(ref: string): { owner: string; n: number } | undefined {
  const m = END_REF.exec(ref);
  return m ? { owner: m[1], n: Number(m[2]) } : undefined;
}

type ServeInput = { serveLinks: { from: string; to: string }[]; actions: { id: string; status: string }[] };
type EndTree = { actionsUnder(id: string): { id: string; status: string; approach?: string }[]; optionState(id: string): string | undefined; goalOf(id: string): string | undefined; approachStatus(id: string): string };

// The serves that still move something: a dropped action or approach (all its actions dropped) or an option not chosen moves nothing (ADR-0091).
// A done action moved its condition and still counts
function liveServes(m: ServeInput, tree: EndTree) {
  const status = new Map(m.actions.map((a) => [a.id, a.status]));
  return m.serveLinks.filter((l) => (status.get(l.from) ?? tree.approachStatus(l.from)) !== 'dropped' && tree.optionState(l.from) !== 'notChosen');
}

// The end conditions of a goal or an approach that nothing moves
export function unmovedEnds(m: ServeInput, tree: EndTree, x: { id: string; ends?: End[] }): string[] {
  const moved = new Set(liveServes(m, tree).map((l) => l.to));
  return (x.ends ?? []).map((c) => `${x.id}#${c.n}`).filter((ref) => !moved.has(ref));
}

// What a goal's end conditions leave open (ADR-0090): the actions to do under it that move none of them, directly or through their approach,
// and the conditions nothing moves. The check and show --gaps both read this, so they list the same things.
// Only a condition of this goal, or of an approach under it, counts as moving it: moving another goal's condition does not (ADR-0091)
export function endGaps(m: ServeInput, tree: EndTree, g: { id: string; ends?: End[] }): { idle: string[]; unmoved: string[] } {
  if (!g.ends?.length) return { idle: [], unmoved: [] };
  const mine = (to: string) => { const e = endOf(to); return !!e && (e.owner === g.id || (e.owner.startsWith('AP') && tree.goalOf(e.owner) === g.id)); };
  const moving = new Set(liveServes(m, tree).filter((l) => mine(l.to)).map((l) => l.from));
  const idle = tree.actionsUnder(g.id).filter((a) => (a.status === 'idea' || a.status === 'doing') && tree.optionState(a.id) !== 'notChosen' && !moving.has(a.id) && !(a.approach && moving.has(a.approach))).map((a) => a.id);
  return { idle, unmoved: unmovedEnds(m, tree, g) };
}
