// Migrating a data folder in an old format (test/fixtures/legacy) to the current format with chiken migrate.

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { en } from '../src/i18n/en';
import { ja } from '../src/i18n/ja';
import { fixture, inproc } from './helpers';
import { schemaLine } from '../src/store/markdown-folder/schema-line';
import { PACKAGE } from '../src/runtime/paths';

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
  assert.match(after, /^# yaml-language-server: \$schema=\S+\nformat: 10/);
  assert.doesNotMatch(after, /^(lang|writtenIn):/m); // no lang before, so nothing to rename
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

// The root fixture moved back to the shape before questions: no questions/ and no option fields (format 8 had neither),
// and the language of the data in lang (before format 10)
const beforeQuestions = (d: string, format: number, extra = '') => {
  const cfg = path.join(d, 'chiken.yaml');
  fs.writeFileSync(cfg, fs.readFileSync(cfg, 'utf8').replace(/^format: 10/m, `format: ${format}`).replace(/^writtenIn: en$/m, 'lang: en') + extra);
  fs.rmSync(path.join(d, 'questions'), { recursive: true });
  for (const dir of ['approaches', 'actions']) for (const f of fs.readdirSync(path.join(d, dir))) {
    const p = path.join(d, dir, f);
    fs.writeFileSync(p, fs.readFileSync(p, 'utf8').replace(/^option: Q\d+\n/m, ''));
  }
  return cfg;
};
const fileOf = (d: string, dir: string, id: string) => path.join(d, dir, fs.readdirSync(path.join(d, dir)).find((f) => f.startsWith(`${id} `))!);

test('migration from format 7 renames the old default goal headings of the lang of the data folder, unless sections.goal sets them (ADR-0049), then moves the uncertainties into questions (ADR-0053)', async (t) => {
  const setup = (lang: 'en' | 'ja', extra = '') => {
    const d = fixture(t);
    const cfg = beforeQuestions(d, 7, extra);
    fs.writeFileSync(cfg, fs.readFileSync(cfg, 'utf8').replace(/^lang: en\n/m, lang === 'en' ? 'lang: en\n' : ''));
    const g = fileOf(d, 'goals', 'G01');
    const c = lang === 'en' ? en : ja;
    const old = c.goalSectionsBefore8;
    // A trailing comment on a heading stays through the rename; a line that only mentions the old word in the text does not change
    fs.writeFileSync(g, fs.readFileSync(g, 'utf8')
      .replace(`## ${en.sections.goal.state}`, `## ${old.state}`)
      .trimEnd() + `\n\n## ${old.unknown} <!-- unknown -->\n\nHow short the lock waits can be. ${old.unknown}\n`);
    return { d, cfg, g, old, now: c.sections.goal, unknown: c.goalUnknownBefore9 };
  };
  // English: only "unknown" is renamed ("Target state" stays), then the section becomes a question under the goal
  {
    const { d, cfg, g, old, now, unknown } = setup('en');
    const { run } = inproc(d);
    const out = await run('migrate');
    assert.match(fs.readFileSync(cfg, 'utf8'), /^format: 10\nwrittenIn: en$/m);
    const body = fs.readFileSync(g, 'utf8');
    assert.match(body, new RegExp(`^## ${esc(now.state)}$`, 'm'));
    assert.doesNotMatch(body, /^## (Uncertainties|Still unknown)/m);
    assert.match(out, /G01 .*: renamed the headings Still unknown → Uncertainties/);
    assert.match(out, new RegExp(`G01 .*: moved the "${esc(unknown)}" section into questions Q01`));
    const q = fs.readFileSync(fileOf(d, 'questions', 'Q01'), 'utf8');
    assert.match(q, /^goal: G01$/m);
    assert.match(q, /^origin: self$/m);
    assert.match(q, new RegExp(`^# How short the lock waits can be\\. ${esc(old.unknown)}$`, 'm'));
    assert.doesNotMatch(await run('check'), /G01.*does not read the heading/);
  }
  // Japanese (no lang): both headings are renamed, and the uncertainties still become a question
  {
    const { d, g, old, now } = setup('ja');
    const { run } = inproc(d);
    await run('migrate');
    const body = fs.readFileSync(g, 'utf8');
    assert.match(body, new RegExp(`^## ${esc(now.state)}$`, 'm'));
    assert.doesNotMatch(body, new RegExp(`^## (${esc(old.state)}|${esc(old.unknown)})`, 'm'));
    assert.ok(fs.existsSync(fileOf(d, 'questions', 'Q01')));
  }
  // A heading set in sections.goal is the user's word: it is not renamed, the section under it becomes a question, and the word leaves sections
  {
    const { d, cfg, g } = setup('en', 'sections:\n  goal:\n    unknown: Still unknown\n');
    const { run } = inproc(d);
    await run('migrate');
    assert.doesNotMatch(fs.readFileSync(g, 'utf8'), /^## Still unknown/m);
    assert.doesNotMatch(fs.readFileSync(cfg, 'utf8'), /^sections:/m);
    assert.match(fs.readFileSync(fileOf(d, 'questions', 'Q01'), 'utf8'), /^# How short the lock waits can be\. Still unknown$/m);
  }
});

test('migration from format 8 to 9 turns groups of either-one links into questions with the linked items as options, and goal uncertainties into one question per item (ADR-0053)', async (t) => {
  const d = fixture(t);
  beforeQuestions(d, 8, 'sections:\n  goal:\n    state: Target state\n    unknown: Open questions\n');
  const edit = (p: string, f: (s: string) => string) => fs.writeFileSync(p, f(fs.readFileSync(p, 'utf8')));
  // A list of two items, the second running over two lines
  edit(fileOf(d, 'goals', 'G01'), (s) => `${s.trimEnd()}\n\n## Open questions\n\n- Where to run the changes?\n- How short can the waits be,\n  and who decides?\n`);
  // One paragraph over two lines becomes one question
  edit(fileOf(d, 'goals', 'G02'), (s) => s.replace('updated:', 'groups: [private]\nupdated:').trimEnd() + '\n\n## Open questions\n\nWhen the contract ends\nand who renews it.\n');
  // A001–A002 and A002–A003 make one group across problems and an approach; the pre link of A002 stays
  edit(fileOf(d, 'actions', 'A002'), (s) => s.replace('needs:\n', 'needs:\n  - {id: A001, kind: alt, reason: Which change frees the release first}\n'));
  edit(fileOf(d, 'actions', 'A003'), (s) => s.replace('approach: AP01\n', 'approach: AP01\nneeds:\n  - {id: A002, kind: alt, reason: Set a bound or change the tool}\n'));
  const { run, cli } = inproc(d);
  const dry = await run('migrate', '--dry-run');
  assert.match(dry, /made question Q04 from either-one links between A002, A001, A003 under P02/);
  assert.equal(fs.existsSync(path.join(d, 'questions')), false);
  await run('migrate');
  assert.match(fs.readFileSync(fileOf(d, 'questions', 'Q01'), 'utf8'), /^# Where to run the changes\?$/m);
  assert.match(fs.readFileSync(fileOf(d, 'questions', 'Q02'), 'utf8'), /^# How short can the waits be, and who decides\?$/m);
  const q3 = fs.readFileSync(fileOf(d, 'questions', 'Q03'), 'utf8');
  assert.match(q3, /^# When the contract ends and who renews it\.$/m);
  assert.match(q3, /^groups: \[private\]$/m); // a question under a private goal stays private
  const q4 = fs.readFileSync(fileOf(d, 'questions', 'Q04'), 'utf8');
  assert.match(q4, /^problem: P02$/m);
  assert.match(q4, /^origin: ai$/m);
  assert.match(q4, /^# Which change frees the release first$/m);
  assert.match(q4, /^## Criteria\n\n- Set a bound or change the tool$/m);
  for (const id of ['A001', 'A002', 'A003']) assert.match(fs.readFileSync(fileOf(d, 'actions', id), 'utf8'), /^option: Q04$/m, id);
  const a2 = fs.readFileSync(fileOf(d, 'actions', 'A002'), 'utf8');
  assert.doesNotMatch(a2, /kind: alt/);
  assert.match(a2, /\{id: A001, kind: pre/);
  assert.doesNotMatch(fs.readFileSync(fileOf(d, 'actions', 'A003'), 'utf8'), /^needs:/m);
  assert.match(fs.readFileSync(path.join(d, 'chiken.yaml'), 'utf8'), /sections:\n  goal:\n    state: Target state\n(?! {4}unknown)/);
  // The options outside the tree under P02 are told, not stopped
  const check = JSON.parse((await cli('--json', 'check')).out) as { data: { errors: number }; check: { findings: { code: string; message: string }[] } };
  assert.equal(check.data.errors, 0, JSON.stringify(check.check.findings));
  assert.ok(check.check.findings.some((w) => w.code === 'option_outside' && /Q04: its option A001 is not under P02/.test(w.message)));
});

test('migration from format 9 to 10 renames lang to writtenIn in place, so the data is read and shown in the same language (ADR-0056)', async (t) => {
  const d = fixture(t);
  const cfg = path.join(d, 'chiken.yaml');
  fs.writeFileSync(cfg, fs.readFileSync(cfg, 'utf8').replace(/^format: 10/m, 'format: 9').replace(/^writtenIn: en$/m, 'lang: en # the language of the notes'));
  const { run, json } = inproc(d);
  assert.match(await run('migrate', '--dry-run'), /renamed lang: en to writtenIn/);
  await run('migrate');
  assert.match(fs.readFileSync(cfg, 'utf8'), /\nformat: 10\nwrittenIn: en # the language of the notes\nname:/);
  assert.equal((await json('check')).errors, 0);
  // Without lang only the format changes
  const e = fixture(t);
  const ecfg = path.join(e, 'chiken.yaml');
  fs.writeFileSync(ecfg, fs.readFileSync(ecfg, 'utf8').replace(/^format: 10/m, 'format: 9').replace(/^writtenIn: en\n/m, ''));
  const before = fs.readFileSync(ecfg, 'utf8');
  await inproc(e).run('migrate');
  assert.equal(fs.readFileSync(ecfg, 'utf8'), `${schemaLine()}\n${before.replace('format: 9', 'format: 10')}`);
});

test('the first line of chiken.yaml points editors at the schema of this chiken: init writes it, migrate rewrites it even when the format is current, edits keep it, and check warns when it is older (ADR-0058)', async (t) => {
  const d = fixture(t);
  const cfg = path.join(d, 'chiken.yaml');
  const { run, cli } = inproc(d);
  const outdated = async () => (JSON.parse((await cli('--json', 'check')).out) as { check: { findings: { code: string }[] } }).check.findings.some((f) => f.code === 'schema_outdated');
  // Without the line, check says nothing; migrate adds it although the format is current
  assert.equal(await outdated(), false);
  assert.match(await run('migrate', '--dry-run'), /point editors at the schema/);
  await run('migrate');
  assert.ok(fs.readFileSync(cfg, 'utf8').startsWith(`${schemaLine()}\nformat: 10\n`));
  assert.match(schemaLine(), new RegExp(`@${PACKAGE.version.replace(/\./g, '\\.')}/dist/json-schema/chiken\\.yaml\\.schema\\.json$`));
  assert.match(await run('migrate'), /nothing to move/);
  // Edits of chiken.yaml keep it
  await run('milestone', 'add', '--id', '2027Q3', '--start', '2027-07-01', '--end', '2027-09-30');
  assert.ok(fs.readFileSync(cfg, 'utf8').startsWith(`${schemaLine()}\n`));
  // An older one is warned about, and migrate rewrites it
  fs.writeFileSync(cfg, fs.readFileSync(cfg, 'utf8').replace(schemaLine(), schemaLine('0.1.0')));
  assert.equal(await outdated(), true);
  await run('migrate');
  assert.ok(fs.readFileSync(cfg, 'utf8').startsWith(`${schemaLine()}\n`));
  // A line turned off ($schema=none) is left as written
  fs.writeFileSync(cfg, fs.readFileSync(cfg, 'utf8').replace(schemaLine(), '# yaml-language-server: $schema=none'));
  await run('migrate');
  assert.ok(fs.readFileSync(cfg, 'utf8').startsWith('# yaml-language-server: $schema=none\nformat: 10\n'));
  // init writes it
  const fresh = path.join(d, 'fresh');
  await inproc(null).run('init', fresh, '--title', 'Fresh');
  assert.ok(fs.readFileSync(path.join(fresh, 'chiken.yaml'), 'utf8').startsWith(`${schemaLine()}\nformat: 10\n`));
});
