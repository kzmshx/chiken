// 画面の言葉（ADR-0028）。Payload の lang で選んだカタログを 1 つ持ち、部品はここから読む。
// 1 枚の HTML の中で言葉は 1 つなので、React の context で配らず、描く前に setLang で差し替える（編集モードでデータを読み直したときも同じ）

import { catalogOf, langOf, type Catalog } from '../../schema/i18n';

export let L: Catalog = catalogOf();

export function setLang(lang: unknown) {
  L = catalogOf(langOf(lang));
  document.documentElement.lang = L.lang;
}
