// Feedback on chiken itself (ADR-0030). Turns where the user got stuck, or a request, into a draft issue on the public repository.
// A public issue cannot be taken back, so it checks that no data folder content leaked into it, and does not submit if it did.
// It submits only with --submit: through gh if available, otherwise it returns an issue URL with the content filled in

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { REPO } from '../runtime/paths';
import { fail } from '../runtime/errors';
import { CURRENT_FORMAT } from '../store/markdown-folder/format';
import type { DataFolder } from '../store/markdown-folder/read';

export const KINDS = ['bug', 'request', 'docs'] as const;
export type FeedbackKind = (typeof KINDS)[number];
// Label per kind (GitHub's default labels). All of them also get feedback
const LABEL: Record<FeedbackKind, string> = { bug: 'bug', request: 'enhancement', docs: 'documentation' };

const pkg = () => JSON.parse(fs.readFileSync(path.join(REPO, 'package.json'), 'utf8')) as { version: string; bugs?: string | { url?: string } };
// Repository to file issues in (taken from bugs in package.json)
export function issuesUrl(): string {
  const b = pkg().bugs;
  return (typeof b === 'string' ? b : b?.url) ?? 'https://github.com/kzmshx/chiken/issues';
}
const repoOf = (url: string) => /github\.com\/([^/]+\/[^/]+?)\/issues/.exec(url)?.[1] ?? 'kzmshx/chiken';

// Words that must not appear in a public issue: the data folder's forbidden words (forbid in checks), the names of contexts, goals, problems, approaches, actions, questions and collections,
// the data folder's title, and the paths of the data folder and the home folder. Outside a data folder, only the home path
export function privateTerms(v: DataFolder | null): string[] {
  const terms = new Set<string>([os.homedir()]);
  if (v) {
    terms.add(v.root);
    for (const r of Object.values(v.config.checks ?? {})) for (const w of r.forbid ?? []) terms.add(w);
    const m = v.map;
    for (const x of [...m.contexts, ...m.goals, ...m.problems, ...m.approaches, ...m.actions, ...m.questions]) terms.add(x.name);
    for (const c of v.collections) terms.add(c.name);
    terms.add(v.config.title);
  }
  // Words that are too short also match unrelated text, so they are left out
  return [...terms].filter((t) => t && t.trim().length >= 4);
}

// A forbidden word starting with (?i) is a regular expression (the same notation as the checks of exports)
const hit = (w: string, t: string) => (w.startsWith('(?i)') ? new RegExp(w.slice(4), 'i').test(t) : t.toLowerCase().includes(w.toLowerCase()));
export const leaksIn = (text: string, terms: string[]) => terms.filter((w) => hit(w, text));

export interface Draft { repo: string; title: string; body: string; labels: string[]; leaks: string[] }

// The draft. The body ends with the environment, to tell which version it happened on (no paths or content)
export function draft(a: { title: string; body: string; kind: FeedbackKind }, v: DataFolder | null): Draft {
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

// Submit. With gh, gh issue create; otherwise (not installed, not logged in) return an issue URL with the content filled in
export function submit(d: Draft): { via: 'gh' | 'url'; url: string } {
  if (d.leaks.length) fail(`the draft contains words from your data folder or your machine, so it was not submitted: ${d.leaks.join(', ')} (rewrite it with made-up examples such as Acme)`);
  const r = spawnSync('gh', ['issue', 'create', '--repo', d.repo, '--title', d.title, '--body', d.body, ...d.labels.flatMap((l) => ['--label', l])], { encoding: 'utf8' });
  if (!r.error && r.status === 0) return { via: 'gh', url: r.stdout.trim().split('\n').pop() ?? '' };
  // gh is not installed (r.error) or could not submit, e.g. not logged in. Return a URL to submit from the browser
  const q = new URLSearchParams({ title: d.title, body: d.body, labels: d.labels.join(',') });
  return { via: 'url', url: `${issuesUrl()}/new?${q.toString()}` };
}
