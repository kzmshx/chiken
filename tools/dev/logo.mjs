// Builds the chiken logo from fixed ratios and writes it to src/screen/favicon.svg (docs/logo.md).  pnpm logo
import fs from 'node:fs';
const phi = (1 + Math.sqrt(5)) / 2;
const f = (n) => +n.toFixed(1);
const S = 64;                       // base
const R = f(S * 0.2237);            // corner radius (the same ratio as iOS icons)
const M = S / phi;                  // width of the mark: 1/φ of the base
const o = (S - M) / 2;
const rs = 5.5;                     // small dots (insight, action)
const rl = f(rs * phi);             // large dot (problem): φ times a small dot
const xs = f(o + rs), xe = f(S - o - rs), xm = S / 2;   // the small dots touch both ends of the width
const dy = f((xe - xs) / phi);      // the problem dot sits 1/φ of the small dots' spacing below
const H = rs + dy + rl;             // height of the mark
const yi = f((S - H) / 2 + rs - 0.5); // center the mark vertically, raised 0.5 for its visual weight
const yp = f(yi + dy);
const sw = 3.5;                     // line width (keeps just under 1px at 16px)
// Tab icon: swaps the base and the white dot with the OS light or dark setting (so it stands out on light and dark browser tabs)
const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${S} ${S}">
  <!-- The chiken logo. The ratios are explained in docs/logo.md. Built by tools/dev/logo.mjs -->
  <style>.bg{fill:#1f1f1f}.fg{fill:#f5f5f4}.ln{stroke:#f5f5f4}@media (prefers-color-scheme: dark){.bg{fill:#f5f5f4}.fg{fill:#1f1f1f}.ln{stroke:#1f1f1f}}</style>
  <rect class="bg" width="${S}" height="${S}" rx="${R}"/>
  <path class="ln" d="M${xs} ${yi} L${xm} ${yp} L${xe} ${yi}" fill="none" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round"/>
  <circle cx="${xs}" cy="${yi}" r="${rs}" fill="#4b8bf5"/>
  <circle cx="${xe}" cy="${yi}" r="${rs}" fill="#f2994a"/>
  <circle class="fg" cx="${xm}" cy="${yp}" r="${rl}"/>
</svg>
`;
fs.writeFileSync(process.argv[2], svg);
// Logo inside the screen: paints the base and the white dot in the screen colors (--ink, --surface) to follow the light and dark switch
const tsx = `// The chiken logo (used inside the screen). Written by tools/dev/logo.mjs. Do not edit by hand (docs/logo.md)
// Follows the screen color switch: the base in the text color (--ink), the problem dots and lines in the surface color (--surface)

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
fs.writeFileSync(new URL('../../src/screen/components/Logo.tsx', import.meta.url), tsx);
console.log({ R, M: f(M), rs, rl, xs, xe, dy, yi, yp });
