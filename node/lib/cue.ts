// CUE の呼び出し。cue が PATH になければ mise から呼ぶ。データフォルダから組み立てた地図を schema で検査する

import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import type { MapData } from '../../src/types';
import { CACHE, REPO } from './paths';

export function cue(args: string[]): string {
  const run = (cmd: string, a: string[]) => execFileSync(cmd, a, { cwd: REPO, encoding: 'utf8', stdio: 'pipe' });
  try {
    return run('cue', args);
  } catch (e) {
    const er = e as { code?: string; stderr?: string };
    if (er.code !== 'ENOENT') throw new Error(er.stderr || String(e));
  }
  try {
    return run('mise', ['exec', '--', 'cue', ...args]);
  } catch (e) {
    const er = e as { code?: string; stderr?: string };
    if (er.code === 'ENOENT') throw new Error('cue が見つからない。mise install か、cue を PATH に置く');
    throw new Error(er.stderr || String(e));
  }
}

// 組み立てた地図を schema/model.cue と check.cue で検査する（形・値・参照の切れ）。
// 詳細の Markdown（doc）と図の座標（flow）は schema の項目ではないので外して渡す
export function vetMap(map: MapData) {
  const file = path.join(CACHE, 'map.json');
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, JSON.stringify({ ...map, flow: undefined, actions: map.actions.map(({ doc: _d, ...a }) => a) }));
  try {
    cue(['vet', '-c', './schema/model.cue', './schema/check.cue', file, '-d', '#Checked']);
  } catch (e) {
    throw new Error(`データフォルダから組み立てた地図が schema に合わない:\n${(e as Error).message}`);
  }
}
