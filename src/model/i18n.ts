// The screen words (ADR-0028). Holds the one catalog chosen by the Payload's lang; parts read from here.
// One HTML file has one language, so it is not handed out through React context but swapped with setLang before drawing (also when edit mode reloads data)

import { catalogOf, langOf, type Catalog } from '../../schema/i18n';

export let L: Catalog = catalogOf();

export function setLang(lang: unknown) {
  L = catalogOf(langOf(lang));
  document.documentElement.lang = L.lang;
}
