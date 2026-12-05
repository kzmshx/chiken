// The shape of the data the screen receives (Payload), built by the export (src/export/payload.ts) and the edit mode server.
// The coordinates of the diagrams are decided by ELK at build time (src/export/flow.ts), and the screen only draws them.
// The diagrams: the nested map of actions (goal or area > problem > approach > action, ADR-0062), problems grouped in area frames, problems grouped in goal frames (ADR-0051), and problems not grouped.

import type { KnowledgeBase, Summary } from '../domain/types';
import type { Lang } from '../domain/fixed-values';

export const FLOW = {
  action: { w: 264, h: 140 }, // Content: badge row 22 + gap 6 + 3 lines of name 63 + gap 6 + plan row 18 (status, hands, milestone, SP. ADR-0073) + top and bottom padding 20 = 135. A little to spare
  problem: { w: 224, h: 148 },
  area: { padTop: 60, pad: 16, gap: 16 }, // The outermost frames (areas, goals). padTop holds their title, the headline of the diagram
  group: { padTop: 40, pad: 12, gap: 12, layerGap: 40 }, // Problem frames (in the action diagram) and the layers inside area frames
  approach: { padTop: 36, pad: 10 }, // Approach frames inside problem frames (ADR-0062). padTop holds the name and the sum of SP
  rootGap: 72, // Between the outermost frames, wide enough to tell them apart from the gaps inside a frame
  rootPad: 24,
  readable: 0.75, // The smallest zoom a diagram focused on goals is fitted at: the 14px names of the cards stay at 10px or larger. Focused frames wrap into rows that fit the screen at it
} as const;

export interface FlowFrame {
  id: string; // The id of an area, goal, problem or approach. A goal frame with id '-' holds the problems bundled into no goal
  kind: 'area' | 'goal' | 'problem' | 'approach' | 'note'; // note is a range with a heading and no frame ("unlinked problems" in the ungrouped problem diagram)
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
