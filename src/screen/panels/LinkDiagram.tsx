// A small diagram of the items linked directly to the one in the detail panel. Shared by the problem and action details.
// Earlier items on the left, this item in the middle, later items on the right, and items of the same shape (problems) or alternatives (actions) in a row below.
// Coordinates come from the drawn cards (three fixed columns, no layout engine). Press a card to open its detail; its reason shows when the card is
// hovered or focused, and every reason is also listed in a folded list below the diagram, where links can be removed in edit mode

import { useCallback, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { L } from '../data/i18n';
import { Badge, cx } from '../parts/ui';
import { Tip } from '../controls/controls';
import { RemoveButton } from '../edit/EditControls';

export type DiagramNode = {
  id: string;
  head: ReactNode; // The ID mark
  name: string;
  kind: string; // The name of the kind of link, shown with the reason
  dashed: boolean; // Links that are not about order are dashed
  reason: string;
  onRemove?: () => void;
};

type Side = 'left' | 'right' | 'below';
type Line = { key: string; d: string; dashed: boolean };

const CENTER = '__center__';
const nodeKey = (side: Side, id: string) => `${side}:${id}`;

function Card({ k, node, onOpen }: { k: string; node: DiagramNode; onOpen: (id: string) => void }) {
  return (
    <Tip text={<><span className="block font-semibold">{node.name}</span><span className="block">{node.kind}{node.reason && <>{L.fmt.sep}{node.reason}</>}</span></>}>
      <button
        type="button"
        data-dg={k}
        onClick={() => onOpen(node.id)}
        className={cx('grid min-w-0 grid-cols-[minmax(0,1fr)] gap-1 rounded-lg border bg-surface px-2.5 py-2 text-left hover:border-ink', node.dashed ? 'border-dashed border-axis' : 'border-axis/70')}
      >
        <span className="flex">{node.head}</span>
        <span className="line-clamp-3 text-[12px] leading-[1.5]">{node.name}</span>
      </button>
    </Tip>
  );
}

function Column({ side, nodes, onOpen }: { side: Side; nodes: DiagramNode[]; onOpen: (id: string) => void }) {
  return (
    <div className="grid min-w-0 content-center gap-2">
      {nodes.length ? nodes.map((n) => <Card key={n.id} k={nodeKey(side, n.id)} node={n} onOpen={onOpen} />) : <span className="text-[12px] text-ink2">{L.diagram.none}</span>}
    </div>
  );
}

export function LinkDiagram({ center, left, right, below, labels, onOpen, adder }: {
  center: { head: ReactNode; name: string };
  left: DiagramNode[];
  right: DiagramNode[];
  below: DiagramNode[];
  labels: { left: string; right: string; below: string };
  onOpen: (id: string) => void;
  adder?: ReactNode;
}) {
  const box = useRef<HTMLDivElement>(null);
  const [lines, setLines] = useState<Line[]>([]);
  const key = [left, right, below].map((l) => l.map((n) => n.id).join(',')).join('|');
  const measure = useCallback(() => {
    const root = box.current;
    if (!root) return;
    const o = root.getBoundingClientRect();
    const at = (k: string) => root.querySelector<HTMLElement>(`[data-dg="${CSS.escape(k)}"]`)?.getBoundingClientRect();
    const c = at(CENTER);
    if (!c) return;
    const mid = (r: DOMRect) => r.top + r.height / 2 - o.top;
    const across = (x1: number, y1: number, x2: number, y2: number) => {
      const dx = (x2 - x1) / 2;
      return `M${x1},${y1} C${x1 + dx},${y1} ${x2 - dx},${y2} ${x2},${y2}`;
    };
    const out: Line[] = [];
    for (const n of left) {
      const r = at(nodeKey('left', n.id));
      if (r) out.push({ key: nodeKey('left', n.id), d: across(r.right - o.left, mid(r), c.left - o.left, mid(c)), dashed: n.dashed });
    }
    for (const n of right) {
      const r = at(nodeKey('right', n.id));
      if (r) out.push({ key: nodeKey('right', n.id), d: across(c.right - o.left, mid(c), r.left - o.left, mid(r)), dashed: n.dashed });
    }
    // Below: down from the bottom of this item, then across to the top of each card
    for (const n of below) {
      const r = at(nodeKey('below', n.id));
      if (!r) continue;
      const x1 = c.left + c.width / 2 - o.left;
      const x2 = r.left + r.width / 2 - o.left;
      const y1 = c.bottom - o.top;
      const y2 = r.top - o.top;
      const dy = (y2 - y1) / 2;
      out.push({ key: nodeKey('below', n.id), d: `M${x1},${y1} C${x1},${y1 + dy} ${x2},${y2 - dy} ${x2},${y2}`, dashed: true });
    }
    setLines(out);
  }, [key]); // eslint-disable-line react-hooks/exhaustive-deps
  useLayoutEffect(() => {
    measure();
    const ro = new ResizeObserver(measure);
    if (box.current) ro.observe(box.current);
    return () => ro.disconnect();
  }, [measure]);

  const all = [...left, ...right, ...below];
  return (
    <>
      <div ref={box} className="relative grid gap-y-6">
        <svg className="pointer-events-none absolute inset-0 size-full overflow-visible" aria-hidden>
          {lines.map((l) => <path key={l.key} d={l.d} fill="none" strokeWidth={1.25} strokeDasharray={l.dashed ? '4 3' : undefined} className="stroke-axis" />)}
        </svg>
        <div className="relative grid grid-cols-[repeat(3,minmax(0,1fr))] gap-x-6 gap-y-2">
          <span className="text-[12px] text-ink2">{labels.left}</span>
          <span />
          <span className="text-[12px] text-ink2">{labels.right}</span>
          <Column side="left" nodes={left} onOpen={onOpen} />
          <div className="grid min-w-0 content-center">
            <div data-dg={CENTER} className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-1 rounded-lg border-2 border-ink bg-surface px-2.5 py-2">
              <span className="flex">{center.head}</span>
              <span className="line-clamp-3 text-[12px] font-semibold leading-[1.5]">{center.name}</span>
            </div>
          </div>
          <Column side="right" nodes={right} onOpen={onOpen} />
        </div>
        {below.length > 0 && (
          <div className="relative grid gap-2">
            <span className="text-[12px] text-ink2">{labels.below}</span>
            <div className="grid grid-cols-[repeat(3,minmax(0,1fr))] gap-x-6 gap-y-2">
              {below.map((n) => <Card key={n.id} k={nodeKey('below', n.id)} node={n} onOpen={onOpen} />)}
            </div>
          </div>
        )}
      </div>
      {all.length > 0 && (
        <details className="group mt-3">
          <summary className="cursor-pointer text-[12px] text-ink2 hover:text-ink">{L.diagram.reasons(all.length)}</summary>
          <ul className="m-0 mt-2 grid list-none gap-2 p-0">
            {all.map((n) => (
              <li key={`${n.kind}:${n.id}`} className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-baseline gap-x-2 text-[13px] leading-[1.7]">
                <span className="inline-flex items-center gap-1.5">{n.head}<Badge dashed={n.dashed}>{n.kind}</Badge></span>
                <span className="text-ink2">{n.reason}</span>
                {n.onRemove ? <RemoveButton label={L.edit.unlink} onClick={n.onRemove} /> : <span />}
              </li>
            ))}
          </ul>
        </details>
      )}
      {adder}
    </>
  );
}
