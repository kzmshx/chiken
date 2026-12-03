// Checks that no word that must not be published is in the files of the repository (or its history).
//
//   pnpm leaks              tracked files and untracked files (except those ignored by .gitignore)
//   pnpm leaks --staged     only the changes about to be committed (used by the pre-commit hook)
//   pnpm leaks --history    the diffs of all commits (run before publishing)
//
// The words are kept outside the repository and passed in (so the words themselves are not written in the public repository).
// - the environment variable CHIKEN_LEAK_PATTERNS (one per line. CI passes it from a secret)
// - .leakwords at the top of the repository (one word per line. Lines starting with # are skipped. Ignored by .gitignore)
// A word starting with "re:" is a regular expression (case-insensitive). Others are searched for literally.
// Even without words, it looks for local home paths and the shape of private keys.

import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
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
    re('/(Users|home)/[a-z0-9._-]+/', 'a local home path'),
    re('-----BEGIN [A-Z ]*PRIVATE KEY-----', 'a private key'),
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
    // Look only at the changed lines of the diff (removed lines stay in the history too, so look at both)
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
      if (buf.includes(0)) continue; // skip binaries
      scan(f, buf.toString('utf8'));
    }
  }
  if (hits.length) {
    console.error(`Found words that must not be published (${hits.length}):\n${hits.slice(0, 200).join('\n')}`);
    process.exit(1);
  }
  console.log(`Nothing found (${rs.length - 2} words, plus home paths and private keys)`);
}

main();
