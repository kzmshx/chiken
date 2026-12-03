// Words of the screen and the report (ADR-0028, ADR-0041). English is the source and Japanese is its translation. The default is Japanese.
// One catalog per language. node/ (report, scaffold, section headings) and src/ (screen) read the same catalogs.
// This file goes into the screen bundle, so it does not import zod

import { en, type Catalog } from './en';
import { ja } from './ja';

export type { Catalog };
export const LANGS = ['ja', 'en'] as const;
export type Lang = (typeof LANGS)[number];
export const DEFAULT_LANG: Lang = 'ja';

export const isLang = (x: unknown): x is Lang => (LANGS as readonly unknown[]).includes(x);
// The catalog of a language. An unknown or missing value gets the default (Japanese)
export const catalogOf = (lang?: unknown): Catalog => (lang === 'en' ? en : ja);
export const langOf = (lang?: unknown): Lang => (isLang(lang) ? lang : DEFAULT_LANG);
