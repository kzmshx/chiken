// The shape of the coordinates of the map diagrams. ELK decides them at build time (node/export/flow.ts), and the screen only draws them.
// There are three diagrams: actions grouped in area and problem frames, actions not grouped, and problems grouped in area frames.

export const FLOW = {
  action: { w: 264, h: 116 }, // Content: badge row 22 + gap 6 + 3 lines of name 63 + top and bottom padding 20 = 111. A little to spare
  problem: { w: 224, h: 148 },
  area: { padTop: 44, pad: 16, gap: 16 },
  group: { padTop: 40, pad: 12, gap: 12, layerGap: 40 }, // Problem frames (in the action diagram) and the layers inside area frames
  rootGap: 32,
  rootPad: 24,
} as const;

export interface FlowFrame {
  id: string; // The id of an area or problem
  kind: 'area' | 'problem' | 'note'; // note is a range with a heading and no frame ("unlinked problems" in the ungrouped problem diagram)
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface FlowLayout {
  width: number;
  height: number;
  card: { w: number; h: number };
  frames: FlowFrame[];
  cards: Record<string, { x: number; y: number }>; // card id → top-left coordinates
  routes: Record<string, { x: number; y: number }[]>; // Polylines of links inside the same frame (`from>to`), routed by ELK around the cards
}

export interface Flows {
  actionsGrouped: FlowLayout;
  actionsFlat: FlowLayout;
  problemsGrouped: FlowLayout;
  problemsFlat: FlowLayout;
}
