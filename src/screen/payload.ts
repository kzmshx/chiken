// The shape of the data the screen receives (Payload), built by the export (src/export/payload.ts) and the edit mode server.
// The coordinates of the diagrams are decided by ELK at build time (src/export/flow.ts), and the screen only draws them.
// The diagrams: the nested map of actions (goal or area > problem > approach > action, ADR-0062), problems grouped in area frames, problems grouped in goal frames (ADR-0051), and problems not grouped.

import type { KnowledgeBase, Summary } from '../domain/types';
import type { Lang } from '../domain/fixed-values';

export const FLOW = {
  action: { w: 264, h: 114 }, // The tallest action card (ADR-0078): the head row 22 (ID, kind, status, milestone, SP) + gap 6 + 3 lines of name 63 + padding 20 + border 2 = 113. Each card is as tall as its name, in cards[id].h
  problem: { w: 224, h: 148 },
  area: { padTop: 60, pad: 16, gap: 16 }, // The outermost frames (areas, goals). padTop holds their title, the headline of the diagram
  group: { padTop: 40, pad: 12, gap: 12, layerGap: 40 }, // Problem frames (in the action diagram) and the layers inside area frames
  approach: { padTop: 36, pad: 10 }, // Approach frames inside problem frames (ADR-0062). padTop holds the name and the sum of SP
  rootGap: 72, // Between the outermost frames, wide enough to tell them apart from the gaps inside a frame
  rootPad: 24,
  readable: 0.75, // The smallest zoom a diagram focused on goals is fitted at: the 14px names of the cards stay at 10px or larger. Focused frames wrap into rows that fit the screen at it
} as const;

// An action card: the head row, then the name in up to 3 lines of 21px (14px at 1.5), as many as it takes at the width of a card (ADR-0078)
export const ACTION_LINE = 21;
const ACTION_CHROME = FLOW.action.h - 1 - ACTION_LINE * 3; // Padding, border, the head row and the gap below it
export const actionCardH = (lines: number) => ACTION_CHROME + ACTION_LINE * Math.min(3, Math.max(1, lines));
export const actionLinesOf = (h: number) => Math.round((h - ACTION_CHROME) / ACTION_LINE);

// The width of a text at a font size, estimated from its characters, since nothing is measured at build time (ADR-0078):
// at 14px, full width 14, capitals and digits 8.6, other letters 7.2, a space 3.6; other sizes in proportion
const WIDE = /[\u1100-\u115f\u2e80-\ua4cf\uac00-\ud7a3\uf900-\ufaff\ufe30-\ufe4f\uff00-\uff60\uffe0-\uffe6\u{20000}-\u{3fffd}]/u;
export function textWidth(text: string, px: number): number {
  let w = 0;
  for (const ch of text) w += WIDE.test(ch) ? 14 : ch === ' ' ? 3.6 : /[A-Z0-9]/.test(ch) ? 8.6 : 7.2;
  return (w * px) / 14;
}

// The title of an outermost frame (areas, goals) is never cut (ADR-0098): its row is as tall as the name takes at the width of the frame, and at least padTop.
// A frame narrower than FRAME_NARROW with counts puts them under the mark and the name, a step smaller (16px), beside them; otherwise the name is 20px and the counts follow it.
// The room for the name leaves out the padding (20 each side), the mark with its gap (56), the × of a focused frame (24 more) and the counts after the name (150).
// Bold takes about a tenth more, and a line of Japanese ends at a break between phrases, leaving up to about three characters empty. A name is given a little more room than it needs rather than less
export const FRAME_NARROW = 400;
const titleLines = (name: string, w: number, counts: boolean) => {
  const narrow = counts && w < FRAME_NARROW;
  const [px, line] = narrow ? [16, 20] : [20, 25];
  const room = Math.max(px * 4, w - 40 - 56 - 24 - (counts && !narrow ? 150 : 0));
  return { lines: Math.max(1, Math.ceil((textWidth(name, px) * 1.1) / Math.max(px * 2, room - px * 3))), line };
};
export function frameHead(name: string, w: number, counts: boolean): number {
  const { lines, line } = titleLines(name, w, counts);
  return Math.max(FLOW.area.padTop, lines * line + 20);
}

// An outermost frame is wider than what is inside it when its name needs it (ADR-0099): as wide as it takes to put the name in two lines, up to FRAME_WIDEST.
// A name that does not fit in two lines at FRAME_WIDEST gets the width, from the frame's own up to FRAME_WIDEST, where it takes the fewest lines.
// FRAME_WIDEST is a frame of two action cards side by side, so two such frames still fit side by side on a screen 1280px wide at the readable zoom
export const FRAME_WIDEST = FLOW.action.w * 2 + FLOW.group.layerGap + FLOW.group.pad * 2 + FLOW.area.pad * 2;
export function frameWidth(name: string, w: number, counts: boolean): number {
  if (w >= FRAME_WIDEST || titleLines(name, w, counts).lines <= 2) return w;
  let best = { w, lines: titleLines(name, w, counts).lines };
  for (let x = Math.ceil(w / 8) * 8; ; x = Math.min(x + 8, FRAME_WIDEST)) {
    const { lines } = titleLines(name, x, counts);
    if (lines < best.lines) best = { w: x, lines };
    if (lines <= 2 || x >= FRAME_WIDEST) return best.w;
  }
}

// The size of a card in a layout: its own height when it has one
export const cardBox = (layout: { card: { w: number; h: number }; cards: Record<string, { x: number; y: number; h?: number }> }, id: string) => {
  const c = layout.cards[id];
  return c && { x: c.x, y: c.y, w: layout.card.w, h: c.h ?? layout.card.h };
};

export interface FlowFrame {
  id: string; // The id of an area, goal, problem or approach. A goal frame with id '-' holds the problems bundled into no goal
  kind: 'area' | 'goal' | 'problem' | 'approach' | 'note'; // note is a range with a heading and no frame ("unlinked problems" in the ungrouped problem diagram)
  x: number;
  y: number;
  w: number;
  h: number;
  head?: number; // The height of the title row of an outermost frame when its name takes more than FLOW.area.padTop (ADR-0098)
}

export interface FlowLayout {
  width: number;
  height: number;
  card: { w: number; h: number };
  frames: FlowFrame[];
  cards: Record<string, { x: number; y: number; h?: number }>; // card id → top-left coordinates, and the height when shorter than card.h (action cards, ADR-0078)
  routes: Record<string, { x: number; y: number }[]>; // Polylines of links inside the same frame (`from>to`), routed by ELK around the cards
}

export interface FlowSet {
  actionsGrouped: FlowLayout; // The nested map by area
  actionsByGoal: FlowLayout; // The nested map by goal
  problemsGrouped: FlowLayout;
  problemsByGoal: FlowLayout;
  problemsFlat: FlowLayout;
}
// The milestone filter of the map scene: '' is all, NO_MILESTONE keeps what no milestone has, any other value is a milestone ID
export const NO_MILESTONE = '_none';
// The diagrams of the whole map, and of each milestone and of what no milestone has (NO_MILESTONE) laid out again with only what the milestone filter keeps (ADR-0068)
export interface Flows extends FlowSet {
  byMilestone?: Record<string, FlowSet>;
}

// The entry of the screen and its names (ADR-0031): what the home shows, and the names of the library and the map
export interface Front {
  home: 'cover' | 'summary'; // What the home shows. An export that starts from sources (start: sources) shows the collection covers, others the summary of the four scenes
  library: string; // The name of the library. The collection name in an export narrowed to one collection, otherwise "Library" (in the screen language)
  map: string; // The name of the map: problems of <context>
  context?: string; // The context name when all areas of the export belong to one context (src/export/payload.ts)
}

// Handed only in edit mode: the ID of a problem, action or source → its path relative to the data folder
export interface EditInfo {
  files: Record<string, string>;
}

// A collection in the range of the export (event, series, book). Each collection has its own summary
export interface CollectionInfo {
  id: string;
  name: string;
  kind: string; // The collection kind (event, series, book)
  type?: string; // The type of the event
  dates?: string[]; // The days it was held
  kindLabel: string;
  summary?: Summary;
}

// A knowledge base with the coordinates of its diagrams (flow), added at build time
export type LaidOutKnowledgeBase = KnowledgeBase & { flow?: Flows };

export interface Payload {
  lang: Lang; // The language of the screen (ADR-0028). The lang of the export, or else the lang of chiken.yaml
  front: Front;
  edit?: EditInfo;
  collections: CollectionInfo[];
  title: string;
  map: LaidOutKnowledgeBase;
}
