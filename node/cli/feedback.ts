// chiken 自体へのフィードバック（ADR-0030）。使っていて詰まったところや要望を、公開リポジトリの issue の下書きにする。
// 公開の issue は取り消せないので、データフォルダの中身が混ざっていないかを確かめ、混ざっていれば出さない。
// 出すのは --submit を付けたときだけで、gh があればそれで出し、なければ中身を埋めた issue の URL を返す

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { REPO } from '../lib/paths';
import { fail } from '../root/errors';
import { CURRENT_FORMAT } from '../root/format';
import type { Root } from '../root/read';

export const KINDS = ['bug', 'request', 'docs'] as const;
export type FeedbackKind = (typeof KINDS)[number];
// 種類ごとのラベル（GitHub の既定のラベル）。すべてに feedback を付ける
const LABEL: Record<FeedbackKind, string> = { bug: 'bug', request: 'enhancement', docs: 'documentation' };

const pkg = () => JSON.parse(fs.readFileSync(path.join(REPO, 'package.json'), 'utf8')) as { version: string; bugs?: string | { url?: string } };
// issue を出すリポジトリ（package.json の bugs から引く）
export function issuesUrl(): string {
  const b = pkg().bugs;
  return (typeof b === 'string' ? b : b?.url) ?? 'https://github.com/kzmshx/chiken/issues';
}
const repoOf = (url: string) => /github\.com\/([^/]+\/[^/]+?)\/issues/.exec(url)?.[1] ?? 'kzmshx/chiken';

// 公開の issue に載せてはいけない語。データフォルダの止める語（rules の forbid）、コンテキスト・Goal・課題・アプローチ・アクション・まとまりの名前、
// データフォルダの題、データフォルダとホームのパス。データフォルダの外で流したときは、ホームのパスだけ
export function privateTerms(v: Root | null): string[] {
  const terms = new Set<string>([os.homedir()]);
  if (v) {
    terms.add(v.root);
    for (const r of Object.values(v.config.rules ?? {})) for (const w of r.forbid ?? []) terms.add(w);
    const m = v.map;
    for (const x of [...m.contexts, ...m.goals, ...m.problems, ...m.approaches, ...m.actions]) terms.add(x.name);
    for (const c of v.collections) terms.add(c.name);
    terms.add(v.config.title);
  }
  // 短すぎる語は、関係のない文にも当たるので外す
  return [...terms].filter((t) => t && t.trim().length >= 4);
}

// 止める語は、(?i) で始まると正規表現（エクスポートの規則と同じ書き方）
const hit = (w: string, t: string) => (w.startsWith('(?i)') ? new RegExp(w.slice(4), 'i').test(t) : t.toLowerCase().includes(w.toLowerCase()));
export const leaksIn = (text: string, terms: string[]) => terms.filter((w) => hit(w, text));

export interface Draft { repo: string; title: string; body: string; labels: string[]; leaks: string[] }

// 下書き。本文の最後に、どの版で何が起きたかを読むための環境を足す（パスや中身は入れない）
export function draft(a: { title: string; body: string; kind: FeedbackKind }, v: Root | null): Draft {
  const env = [
    '',
    '---',
    `- chiken: ${pkg().version}`,
    `- data folder format: ${v ? String(v.config.format ?? 0) : 'none'} (this chiken reads ${CURRENT_FORMAT})`,
    `- Node: ${process.version}`,
    `- OS: ${process.platform} ${os.arch()}`,
    `- kind: ${a.kind}`,
  ].join('\n');
  const title = a.title.trim();
  const body = `${a.body.trim()}\n${env}\n`;
  return { repo: repoOf(issuesUrl()), title, body, labels: ['feedback', LABEL[a.kind]], leaks: leaksIn(`${title}\n${body}`, privateTerms(v)) };
}

// 出す。gh があれば gh issue create、なければ（入っていない、ログインしていない）中身を埋めた issue の URL を返す
export function submit(d: Draft): { via: 'gh' | 'url'; url: string } {
  if (d.leaks.length) fail(`the draft contains words from your data folder or your machine, so it was not submitted: ${d.leaks.join(', ')} (rewrite it with made-up examples such as Acme)`);
  const r = spawnSync('gh', ['issue', 'create', '--repo', d.repo, '--title', d.title, '--body', d.body, ...d.labels.flatMap((l) => ['--label', l])], { encoding: 'utf8' });
  if (!r.error && r.status === 0) return { via: 'gh', url: r.stdout.trim().split('\n').pop() ?? '' };
  // gh が入っていない（r.error）か、ログインしていないなどで出せなかった。ブラウザで出せる URL を返す
  const q = new URLSearchParams({ title: d.title, body: d.body, labels: d.labels.join(',') });
  return { via: 'url', url: `${issuesUrl()}/new?${q.toString()}` };
}
