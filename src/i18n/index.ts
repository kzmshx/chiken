// Words of the screen and the report (ADR-0028, ADR-0041). English is the source and Japanese is its translation. The default is Japanese.
// One catalog per language. The report, the scaffold, the section headings and the screen read the same catalogs. The languages live in the domain (src/domain/fixed-values.ts).
// This file goes into the screen bundle, so it does not import zod

import { en, enMigrate, type Catalog, type MigrateWords } from './en';
import { ja, jaMigrate } from './ja';

export type { Catalog };
import { LANGS, type Lang } from '../domain/fixed-values';

export { LANGS, type Lang };
export const DEFAULT_LANG: Lang = 'ja';

export const isLang = (x: unknown): x is Lang => (LANGS as readonly unknown[]).includes(x);
// The catalog of a language. An unknown or missing value gets the default (Japanese)
export const catalogOf = (lang?: unknown): Catalog => (lang === 'en' ? en : ja);
// The words chiken migrate reads, in the same way
export const migrateWordsOf = (lang?: unknown): MigrateWords => (lang === 'en' ? enMigrate : jaMigrate);
export const langOf = (lang?: unknown): Lang => (isLang(lang) ? lang : DEFAULT_LANG);
