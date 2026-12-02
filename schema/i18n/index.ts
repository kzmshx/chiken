// 画面とレポートの言葉（ADR-0028）。英語を正の語とし、日本語はその訳とする。既定は日本語。
// 言葉ごとのカタログを 1 つずつ持ち、node/（レポート・雛形・本文の見出し）と src/（画面）が同じものを読む。
// 画面の bundle に入るので zod を読まない

import { en } from './en';
import { ja, type Catalog } from './ja';

export type { Catalog };
export const LANGS = ['ja', 'en'] as const;
export type Lang = (typeof LANGS)[number];
export const DEFAULT_LANG: Lang = 'ja';

export const isLang = (x: unknown): x is Lang => (LANGS as readonly unknown[]).includes(x);
// 言葉のカタログ。知らない値と書いていないときは既定（日本語）
export const catalogOf = (lang?: unknown): Catalog => (lang === 'en' ? en : ja);
export const langOf = (lang?: unknown): Lang => (isLang(lang) ? lang : DEFAULT_LANG);
