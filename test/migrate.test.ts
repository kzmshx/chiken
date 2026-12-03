// Migrating a data folder in an old format (test/fixtures/legacy) to the current format with chiken migrate.

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { ja } from '../schema/i18n/ja';
import { fixture, inproc } from './helpers';

const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

test('migrate moves old formats (no version, share, org, audience, day/time/date, session, flat sections, taken_at, notes, parked), and dry-run writes nothing', async (t) => {
  const old = fixture(t, 'legacy');
  const y = path.join(old, 'chiken.yaml');
  fs.writeFileSync(y, [
    'name: chiken', 'title: Old format', 'lead: Settings in the old format.',
    'org:', '  title: Old', '  replace:', '    - [(?i)(?<!\\w)me\\b, an attendee]', '  forbid: [private/]',
    'exports:',
    '  - {name: all-self, audience: self, title: chiken, problems: all, out: exports/all-self.html}',
    '  - {name: conf-team, audience: org, title: For the organization, sources: [conf], problems: all, firsthand: true, out: exports/conf-team.html}',
    // The old flat sections, with the Japanese default headings of the catalog
    'sections:', `  now: ${ja.sections.problem.now}`, `  check: ${ja.sections.action.verify}`, `  reason: ${ja.sections.action.why}`, '',
  ].join('\n'));
  const t1 = path.join(old, 'sources', 'events', '2026-01 Example Conf', 'D1-1000 Talk One.md');
  fs.writeFileSync(t1, fs.readFileSync(t1, 'utf8').replace('take: ', 'taken_at: 2026-01-20\nnotes: [It clicked when I heard it at the venue]\ntake: '));
  const p = path.join(old, 'problems', fs.readdirSync(path.join(old, 'problems')).find((f) => f.startsWith('P03'))!);
  fs.writeFileSync(p, fs.readFileSync(p, 'utf8').replace('groups: [private]', 'share: self\nstatus: parked'));
  // Up to format 5, priority.md held earlier and later problems (up, down) (ADR-0035 made it text only)
  const prio = path.join(old, 'priority.md');
  fs.writeFileSync(prio, '---\ntext: [Start with P01]\nup: [P01]\ndown: [P02]\n---\n');
  const { cli, run } = inproc(old);
  const before = fs.readFileSync(y, 'utf8');
  await run('migrate', '--dry-run');
  assert.equal(fs.readFileSync(y, 'utf8'), before);
  assert.equal((await cli('build')).ok, false); // no build while the format is old
  await run('migrate', '--offset', '+09:00');
  const after = fs.readFileSync(y, 'utf8');
  assert.match(after, /^format: 7/);
  assert.match(fs.readFileSync(prio, 'utf8'), /text: \[Start with P01\]/);
  assert.doesNotMatch(fs.readFileSync(prio, 'utf8'), /^(up|down):/m);
  assert.match(after, new RegExp(esc(`sections:\n  problem:\n    now: ${ja.sections.problem.now}\n  action:\n    verify: ${ja.sections.action.verify}\n    why: ${ja.sections.action.why}`)));
  const t1After = fs.readFileSync(t1, 'utf8');
  assert.match(t1After, /\ntakenAt: 2026-01-20\n/);
  assert.doesNotMatch(t1After, /^(taken_at|notes):/m);
  assert.match(t1After, /\{n: 4, text: It clicked when I heard it at the venue, kind: impression, author: self\}/);
  assert.match(after, /rules:\n  team:/);
  assert.match(after, /exclude:/);
  assert.doesNotMatch(after, /audience|^org:/m);
  assert.match(fs.readFileSync(p, 'utf8'), /groups: \[private\]/);
  assert.doesNotMatch(fs.readFileSync(p, 'utf8'), /^status:/m); // a parked problem becomes open (no status written)
  const conf = path.join(old, 'sources', 'events', '2026-01 Example Conf');
  assert.match(fs.readFileSync(path.join(conf, 'D2-1100 Talk Two.md'), 'utf8'), /\nat: 2026-01-09T11:00\+09:00\n/);
  assert.doesNotMatch(fs.readFileSync(path.join(conf, 'D2-1100 Talk Two.md'), 'utf8'), /^(day|time|date):/m);
  assert.doesNotMatch(fs.readFileSync(path.join(conf, '_index.md'), 'utf8'), /^days:/m);
  const p1 = path.join(old, 'problems', fs.readdirSync(path.join(old, 'problems')).find((f) => f.startsWith('P01'))!);
  assert.match(fs.readFileSync(p1, 'utf8'), /\nfound: conf\/talk1\n/);
  await run('check');
  assert.match(await run('migrate'), /format is current/);
  // Value list (vocab): an added medium inherits the behavior of a core value, and a medium not in the list is only a warning
  fs.appendFileSync(y, 'vocab:\n  medium:\n    - {id: workshop, label: Hands-on workshop, icon: wrench, base: talk}\n');
  assert.equal((await cli('source', 'add', 'workshop', '--id', 'ws', '--title', 'Hands-on session', '--taken', 'live', '--collection', 'conf', '--at', '2026-01-08T15:00+09:00')).ok, true);
  assert.equal((await cli('source', 'add', 'zine', '--id', 'z', '--title', 'x', '--taken', 'read')).ok, false);
  const ws = JSON.parse(await run('--json', 'show', 'conf/ws'));
  assert.ok(ws, 'show conf/ws');
  const n = path.join(conf, 'notes', fs.readdirSync(path.join(conf, 'notes')).find((f) => f.endsWith('.md'))!);
  fs.writeFileSync(n, fs.readFileSync(n, 'utf8').replace('medium: note', 'medium: zine'));
  assert.match(await run('check'), /medium zine is not in the list of values/);
  await run('build');
  const html = fs.readFileSync(path.join(old, 'exports', 'all-self.html'), 'utf8');
  assert.match(html, /Hands-on workshop/);
  assert.match(html, /"at":"2026-01-08T15:00\+09:00"/);
});
