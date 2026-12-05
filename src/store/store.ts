// The promise of keeping a knowledge base (ADR-0045). The operations (src/operations/) edit through it and do not know how the knowledge base is kept.
// The Markdown folder (src/store/markdown-folder/) keeps it as notes in a data folder.

import type { KnowledgeBase } from '../domain/types';
import type { Headings, Lang } from '../domain/fixed-values';

// The fields of an item as plain values (for a note, its frontmatter)
export type Fields = Record<string, unknown>;
export type LevelKind = 'goal' | 'problem' | 'approach' | 'action';
// The kinds kept one note each with an ID and a name: the levels and the questions (ADR-0053)
export type NoteKind = LevelKind | 'question';
export type FieldKind = NoteKind | 'source' | 'insight';

// What an edit sees: the knowledge base as it is now in the transaction, and what only the store knows about it
export interface Snapshot {
  kb: KnowledgeBase;
  sourceIds: ReadonlySet<string>; // Every source read, sessions and notes included
  collections: readonly { id: string; dates?: string[] }[];
  headings: Headings; // The section headings of the bodies
  lang: Lang; // The language the knowledge base is written in
}

// Where a new or moved source goes: into a collection (among its notes for a note), or among the sources of a year
export interface SourcePlace { collection?: string; note: boolean; year: string }

// A value of a field as it is set
export type FieldValue = string | string[] | number | [number, number] | Record<string, number> | undefined;

// The fields that can be set on each kind, and how a written value is read and checked
export interface FieldRules {
  settable(kind: FieldKind, field: string): boolean;
  settableOf(kind: FieldKind): readonly string[];
  isList(kind: FieldKind, field: string): boolean;
  value(kind: FieldKind, field: string, raw: string | string[] | undefined): FieldValue;
  error(kind: FieldKind, field: string, value: FieldValue): string | undefined;
}

export interface MilestoneFields { id: string; start: string; end: string; capacity?: number; reserve?: number; draft?: boolean }
export interface AreaFields { id: string; name: string; sum: string; context?: string }

// One transaction of edits. Later steps see what earlier steps wrote. Paths in results are relative to where the knowledge base is kept.
// Items are pointed to by ID: goals, problems, approaches, actions, sources and collections
export interface Edit {
  read(): Snapshot;
  readonly fieldRules: FieldRules;
  has(id: string): boolean;
  // Where the item is kept
  where(id: string): string;
  fields(id: string): Fields;
  body(id: string): string;
  section(id: string, heading: string): string | undefined;
  // Changes the fields (and the body with body). Nothing is written if fn returns false. Returns whether anything was written
  update(id: string, fn: (f: Fields) => boolean | void, opts?: { body?: (b: string) => string }): boolean;
  // Adds a goal, problem, approach or action named name. mustBeNew stops when one is already kept under that name
  create(kind: NoteKind, id: string, name: string, fields: Fields, body: string, opts?: { mustBeNew?: boolean }): string;
  createSource(place: SourcePlace, name: string, fields: Fields, body: string): string;
  // base is the core kind of the collection (event, series, book), which decides where it is kept
  createCollection(base: string | undefined, name: string, fields: Fields, body: string): string;
  // Renames an item to name (or keeps the name without it), changing its fields and body, and repoints the links that point to it
  rename(id: string, name: string | undefined, fn: (f: Fields) => void, opts?: { body?: (b: string) => string }): { file: string; relinked: string[] };
  moveSource(id: string, place: SourcePlace, fn: (f: Fields) => void): string;
  // Repoints the links that point to from so that they point to to (before from is removed)
  relink(from: string, to: string): string[];
  remove(id: string): void;
  // The picture of a source (ADR-0050). putCover keeps it where the store keeps pictures and returns the path to write in cover; removeCover removes the file cover points to
  putCover(id: string, data: Uint8Array, ext: string): string;
  removeCover(id: string): void;
  // The images of the material of a source (ADR-0054). putImage keeps the n-th one and returns the path to write in images; removeImage removes the file at that path
  putImage(id: string, n: number, data: Uint8Array, ext: string): string;
  removeImage(rel: string): void;
  addMilestone(m: MilestoneFields): void;
  setMilestone(id: string, field: string, value: string | number | [number, number] | boolean | undefined): void;
  removeMilestone(id: string): void;
  addArea(a: AreaFields): string;
}
