// CUE の呼び出し。cue が PATH になければ mise から呼ぶ。データフォルダから組み立てた地図を schema で検査する。
// cue がない環境（npm で入れただけ）では schema の検査を飛ばす。値と形の決まりは点検（node/root/check.ts）も確かめるので、結果は変わらない

import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import type { MapData } from '../../src/types';
import { CACHE, REPO } from './paths';

export class NoCue extends Error {}

const run = (cmd: string, a: string[]) => execFileSync(cmd, a, { cwd: REPO, encoding: 'utf8', stdio: 'pipe' });

// 使える cue の呼び方を 1 度だけ調べる。PATH の cue（mise の shim で版が決まっていないものは使えない）、mise、なし の順
let how: 'path' | 'mise' | 'none' | undefined;
function cueHow(): 'path' | 'mise' | 'none' {
  if (how) return how;
  const ok = (cmd: string, a: string[]) => { try { run(cmd, a); return true; } catch { return false; } };
  how = ok('cue', ['version']) ? 'path' : ok('mise', ['exec', '--', 'cue', 'version']) ? 'mise' : 'none';
  return how;
}

export function cue(args: string[]): string {
  const h = cueHow();
  if (h === 'none') throw new NoCue('cue が見つからない');
  try {
    return h === 'path' ? run('cue', args) : run('mise', ['exec', '--', 'cue', ...args]);
  } catch (e) {
    const er = e as { stderr?: string };
    throw new Error(er.stderr || String(e));
  }
}

// 組み立てた地図を schema/model.cue と check.cue で検査する（形・値・参照の切れ）。
// 詳細の Markdown（doc）と図の座標（flow）は schema の項目ではないので外して渡す
export function vetMap(map: MapData) {
  // 実行ごとに別の一時ファイルにする（同時に動くほかのプロセスと取り違えない）
  fs.mkdirSync(CACHE, { recursive: true });
  const dir = fs.mkdtempSync(path.join(CACHE, 'vet-'));
  const file = path.join(dir, 'map.json');
  fs.writeFileSync(file, JSON.stringify({ ...map, flow: undefined, actions: map.actions.map(({ doc: _d, ...a }) => a) }));
  try {
    cue(['vet', '-c', './schema/model.cue', './schema/check.cue', file, '-d', '#Checked']);
  } catch (e) {
    // cue がなくても点検（check.ts）は同じ決まりを確かめるので、ここは飛ばしてよい
    if (e instanceof NoCue) return;
    throw new Error(`データフォルダから組み立てた地図が schema に合わない:\n${(e as Error).message}`);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}
