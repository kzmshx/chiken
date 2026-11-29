// chiken のロゴを、決まった比から組み立てて src/favicon.svg に書く（docs/logo.md）。  pnpm logo
import fs from 'node:fs';
const phi = (1 + Math.sqrt(5)) / 2;
const f = (n) => +n.toFixed(1);
const S = 64;                       // 下地
const R = f(S * 0.2237);            // 角の丸み（iOS のアイコンと同じ比）
const M = S / phi;                  // 印を収める幅: 下地の 1/φ
const o = (S - M) / 2;
const rs = 5.5;                     // 小さい点（知見・アクション）
const rl = f(rs * phi);             // 大きい点（課題）: 小さい点の φ 倍
const xs = f(o + rs), xe = f(S - o - rs), xm = S / 2;   // 小さい点は幅の両端に接する
const dy = f((xe - xs) / phi);      // 課題の点は、小さい点の間隔の 1/φ だけ下
const H = rs + dy + rl;             // 印の高さ
const yi = f((S - H) / 2 + rs - 0.5); // 印を上下の中央に置き、目で見た重さの分 0.5 上げる
const yp = f(yi + dy);
const sw = 3.5;                     // 線の太さ（16px で 1px 弱残る太さ）
// タブのアイコン: OS の明るさに合わせて下地と白の点を入れ替える（ブラウザのタブの色が明暗どちらでも埋もれないように）
const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${S} ${S}">
  <!-- chiken のロゴ。比の決め方は docs/logo.md。tools/logo.mjs で組み立てたもの -->
  <style>.bg{fill:#1f1f1f}.fg{fill:#f5f5f4}.ln{stroke:#f5f5f4}@media (prefers-color-scheme: dark){.bg{fill:#f5f5f4}.fg{fill:#1f1f1f}.ln{stroke:#1f1f1f}}</style>
  <rect class="bg" width="${S}" height="${S}" rx="${R}"/>
  <path class="ln" d="M${xs} ${yi} L${xm} ${yp} L${xe} ${yi}" fill="none" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round"/>
  <circle cx="${xs}" cy="${yi}" r="${rs}" fill="#4b8bf5"/>
  <circle cx="${xe}" cy="${yi}" r="${rs}" fill="#f2994a"/>
  <circle class="fg" cx="${xm}" cy="${yp}" r="${rl}"/>
</svg>
`;
fs.writeFileSync(process.argv[2], svg);
// 画面の中のロゴ: 画面の色の切り替え（ライト・ダーク）に合わせるため、下地と白の点を画面の色（--ink・--surface）で塗る
const tsx = `// chiken のロゴ（画面の中で使うもの）。tools/logo.mjs が書き出す。手で直さない（docs/logo.md）
// 画面の色の切り替えに合わせ、下地を文字の色（--ink）、課題の点と線を面の色（--surface）で塗る

export function Logo({ size = 28 }: { size?: number }) {
  return (
    <svg viewBox="0 0 ${S} ${S}" width={size} height={size} aria-hidden="true" className="block">
      <rect width="${S}" height="${S}" rx="${R}" fill="var(--ink)" />
      <path d="M${xs} ${yi} L${xm} ${yp} L${xe} ${yi}" fill="none" stroke="var(--surface)" strokeWidth="${sw}" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="${xs}" cy="${yi}" r="${rs}" fill="#4b8bf5" />
      <circle cx="${xe}" cy="${yi}" r="${rs}" fill="#f2994a" />
      <circle cx="${xm}" cy="${yp}" r="${rl}" fill="var(--surface)" />
    </svg>
  );
}
`;
fs.writeFileSync(new URL('../src/components/Logo.tsx', import.meta.url), tsx);
console.log({ R, M: f(M), rs, rl, xs, xe, dy, yi, yp });
