// 公開してはいけない語が、リポジトリのファイル（または履歴）に入っていないかを確かめる。
//
//   pnpm leaks              追跡しているファイルと、まだ追跡していないファイル（.gitignore で外したものを除く）
//   pnpm leaks --staged     コミットしようとしている変更だけ（pre-commit の hook が使う）
//   pnpm leaks --history    すべてのコミットの差分（公開の前に流す）
//
// 語は、リポジトリの外に置いて渡す（語そのものを公開のリポジトリに書かないため）。
// - 環境変数 CHIKEN_LEAK_PATTERNS（改行区切り。CI ではシークレットから渡す）
// - リポジトリの直下の .leakwords（1 行 1 語。# で始まる行は飛ばす。.gitignore で外してある）
// 「re:」で始まる語は正規表現（大文字と小文字を区別しない）、ほかは文字どおりに探す。
// 語がなくても、手元のホームのパスと秘密の鍵の形だけは探す。

import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SELF = path.relative(REPO, fileURLToPath(import.meta.url));

type Rule = { label: string; test: (line: string) => boolean };
const lit = (w: string): Rule => ({ label: w, test: (l) => l.includes(w) });
const re = (src: string, label = src): Rule => { const r = new RegExp(src, 'i'); return { label, test: (l) => r.test(l) }; };

function rules(): Rule[] {
  const raw = [
    ...(process.env.CHIKEN_LEAK_PATTERNS ?? '').split('\n'),
    ...(fs.existsSync(path.join(REPO, '.leakwords')) ? fs.readFileSync(path.join(REPO, '.leakwords'), 'utf8').split('\n') : []),
  ].map((l) => l.trim()).filter((l) => l && !l.startsWith('#'));
  return [
    ...raw.map((w) => (w.startsWith('re:') ? re(w.slice(3), `re:${w.slice(3)}`) : lit(w))),
    re('/(Users|home)/[a-z0-9._-]+/', '手元のホームのパス'),
    re('-----BEGIN [A-Z ]*PRIVATE KEY-----', '秘密の鍵'),
  ];
}

const git = (args: string[]) => execFileSync('git', args, { cwd: REPO, encoding: 'utf8', maxBuffer: 1 << 30 });

function main() {
  const rs = rules();
  const hits: string[] = [];
  const scan = (where: string, text: string) => {
    text.split('\n').forEach((line, i) => {
      for (const r of rs) if (r.test(line)) hits.push(`${where}:${i + 1}  [${r.label}]  ${line.trim().slice(0, 120)}`);
    });
  };
  if (process.argv.includes('--history')) {
    // 差分の追加の行だけを見る（消した行も履歴には残るので、両方を見る）
    const log = git(['log', '--all', '-p', '--no-color', '--format=commit %H']);
    let commit = '';
    log.split('\n').forEach((line) => {
      if (line.startsWith('commit ')) commit = line.slice(7, 15);
      else if ((line.startsWith('+') || line.startsWith('-')) && !line.startsWith('+++') && !line.startsWith('---')) {
        for (const r of rs) if (r.test(line)) hits.push(`${commit}  [${r.label}]  ${line.slice(0, 120)}`);
      }
    });
  } else {
    const files = process.argv.includes('--staged')
      ? git(['diff', '--cached', '--name-only', '--diff-filter=ACMR']).split('\n')
      : git(['ls-files', '-co', '--exclude-standard']).split('\n');
    for (const f of files.filter(Boolean)) {
      if (f === SELF) continue;
      const p = path.join(REPO, f);
      if (!fs.existsSync(p) || fs.statSync(p).isDirectory()) continue;
      const buf = fs.readFileSync(p);
      if (buf.includes(0)) continue; // バイナリは飛ばす
      scan(f, buf.toString('utf8'));
    }
  }
  if (hits.length) {
    console.error(`公開してはいけない語が見つかった（${hits.length} 件）:\n${hits.slice(0, 200).join('\n')}`);
    process.exit(1);
  }
  console.log(`見つからなかった（語 ${rs.length - 2} 個と、ホームのパス・秘密の鍵の形）`);
}

main();
