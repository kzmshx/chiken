// CUE の呼び出し。cue が PATH になければ mise から呼ぶ。データフォルダから組み立てた地図を schema で検査する。
// cue がない環境（npm で入れただけ）では schema の検査を飛ばす。chiken check の点検（node/root/check.ts）は cue なしで動く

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
let warned = false;

export function vetMap(map: MapData) {
  const file = path.join(CACHE, 'map.json');
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, JSON.stringify({ ...map, flow: undefined, actions: map.actions.map(({ doc: _d, ...a }) => a) }));
  try {
    cue(['vet', '-c', './schema/model.cue', './schema/check.cue', file, '-d', '#Checked']);
  } catch (e) {
    if (e instanceof NoCue) {
      if (!warned) console.error('cue がないので、schema の検査（cue vet）は飛ばした。入れるなら https://cuelang.org/docs/introduction/installation/');
      warned = true;
      return;
    }
    throw new Error(`データフォルダから組み立てた地図が schema に合わない:\n${(e as Error).message}`);
  }
}
