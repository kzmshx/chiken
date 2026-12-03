// Stops the title attribute on elements of the screen (src/). Notes on parts are shown with Tip (src/screen/components/controls.tsx, ADR-0040):
// the title attribute shows late, looks like the OS, and never shows on touch or keyboard. A prop named title on a component is not stopped.
// In pnpm lint.

import fs from 'node:fs';
import path from 'node:path';
import { REPO } from '../../src/runtime/paths';

function files(dir: string): string[] {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = path.join(dir, e.name);
    return e.isDirectory() ? files(p) : p.endsWith('.tsx') ? [p] : [];
  });
}

// The attributes of an opening tag of an element (a lowercase name) at the top level, skipping what is inside braces and quotes
function* titles(text: string): Generator<[number, string]> {
  const open = /<([a-z][\w-]*)\b/g;
  for (let m = open.exec(text); m; m = open.exec(text)) {
    let depth = 0, quote = '', i = open.lastIndex;
    for (; i < text.length; i++) {
      const c = text[i];
      if (quote) { if (c === quote) quote = ''; continue; }
      if (c === '"' || c === "'" || c === '`') quote = c;
      else if (c === '{') depth++;
      else if (c === '}') depth--;
      else if (depth === 0 && c === '>') break;
      else if (depth === 0 && /\s/.test(c) && text.startsWith('title=', i + 1)) yield [i + 1, m[1]];
    }
  }
}

const found: string[] = [];
for (const f of files(path.join(REPO, 'src'))) {
  const text = fs.readFileSync(f, 'utf8');
  for (const [at, tag] of titles(text)) {
    if (tag === 'svg') continue;
    found.push(`${path.relative(REPO, f)}:${text.slice(0, at).split('\n').length}: <${tag} title=…>`);
  }
}
if (found.length > 0) {
  console.error(`tips: the title attribute on elements of the screen. Wrap the element in Tip (src/screen/components/controls.tsx) instead:\n${found.map((x) => `  ${x}`).join('\n')}`);
  process.exit(1);
}
console.log('tips: ok');
