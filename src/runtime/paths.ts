// The top folder of the chiken package, and the work folder.
// Whether running from source (src/runtime.ts) or from the npm package (dist/cli.mjs), the folder with package.json is the top

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

function packageRoot(): string {
  let dir = path.dirname(fileURLToPath(import.meta.url));
  while (!fs.existsSync(path.join(dir, 'package.json'))) {
    const up = path.dirname(dir);
    if (up === dir) throw new Error('cannot find the package.json of chiken');
    dir = up;
  }
  return dir;
}

export const REPO = packageRoot();
// The name and version of the chiken package (package.json)
export const PACKAGE: { name: string; version: string } = JSON.parse(fs.readFileSync(path.join(REPO, 'package.json'), 'utf8'));
// Whether running from a source clone (the screen templates are then built on the spot with Vite)
// In dist/cli.mjs bundled for npm, tools/dev/package.ts embeds CHIKEN_BUNDLED
export const FROM_SOURCE = !process.env.CHIKEN_BUNDLED && fs.existsSync(path.join(REPO, 'src', 'screen', 'main.tsx'));
// The work folder (screen templates, maps passed to checks). Zip contents go to .chiken/release/ in the data folder. CHIKEN_CACHE overrides it.
// .cache/ of the repository in a clone, ~/.cache/chiken/ for the npm package
export const CACHE = process.env.CHIKEN_CACHE
  ? path.resolve(process.env.CHIKEN_CACHE)
  : FROM_SOURCE ? path.join(REPO, '.cache') : path.join(os.homedir(), '.cache', 'chiken');
