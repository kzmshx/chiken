// chiken のパッケージの最上位のフォルダと、作業用の置き場。
// ソースから動かすとき（node/lib/paths.ts）も、npm のパッケージから動かすとき（dist/cli.mjs）も、package.json のあるフォルダを最上位とみなす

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
// ソースの clone から動かしているか（画面の雛形をその場で Vite で組み立てる）
// npm 向けにまとめた dist/cli.mjs では、tools/package.ts が CHIKEN_BUNDLED を埋め込む
export const FROM_SOURCE = !process.env.CHIKEN_BUNDLED && fs.existsSync(path.join(REPO, 'src', 'main.tsx'));
// 作業用の置き場（画面の雛形、検査に渡す地図）。zip の中身はデータフォルダの .chiken/release/ に置く。CHIKEN_CACHE で変えられる。
// clone ではリポジトリの .cache/、npm のパッケージでは ~/.cache/chiken/
export const CACHE = process.env.CHIKEN_CACHE
  ? path.resolve(process.env.CHIKEN_CACHE)
  : FROM_SOURCE ? path.join(REPO, '.cache') : path.join(os.homedir(), '.cache', 'chiken');
