// Migrating a data folder in an old format (test/fixtures/legacy) to the current format with chiken migrate.

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { en, enMigrate } from '../src/i18n/en';
import { ja, jaMigrate } from '../src/i18n/ja';
import { fixture, inproc, fileOf } from './helpers';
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
  assert.match(after, /^# yaml-language-server: \$schema=\S+\nformat: 19/);
  assert.doesNotMatch(after, /^(lang|writtenIn):/m); // no lang before, so nothing to rename
  assert.match(fs.readFileSync(prio, 'utf8'), /text: \[Start with P01\]/);
  assert.doesNotMatch(fs.readFileSync(prio, 'utf8'), /^(up|down):/m);
  assert.match(after, new RegExp(esc(`sections:\n  problem:\n    now: ${ja.sections.problem.now}\n  action:\n    verify: ${ja.sections.action.verify}\n    why: ${ja.sections.action.why}`)));
  const t1After = fs.readFileSync(t1, 'utf8');
  assert.match(t1After, /\ntakenAt: 2026-01-20\n/);
  assert.doesNotMatch(t1After, /^(taken_at|notes):/m);
  assert.match(t1After, /\{n: 4, text: It clicked when I heard it at the venue, kind: impression, author: self\}/);
  assert.match(after, /checks:\n  team:/);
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
  fs.writeFileSync(cfg, fs.readFileSync(cfg, 'utf8').replace(/^format: 19/m, `format: ${format}`).replace(/^writtenIn: en$/m, 'lang: en') + extra);
  fs.rmSync(path.join(d, 'questions'), { recursive: true });
  for (const dir of ['approaches', 'actions']) for (const f of fs.readdirSync(path.join(d, dir))) {
    const p = path.join(d, dir, f);
    fs.writeFileSync(p, fs.readFileSync(p, 'utf8').replace(/^option: Q\d+\n/m, ''));
  }
  return cfg;
};

test('migration from format 7 renames the old default goal headings of the lang of the data folder, unless sections.goal sets them (ADR-0049), then moves the uncertainties into questions (ADR-0053)', async (t) => {
  const setup = (lang: 'en' | 'ja', extra = '') => {
    const d = fixture(t);
    const cfg = beforeQuestions(d, 7, extra);
    fs.writeFileSync(cfg, fs.readFileSync(cfg, 'utf8').replace(/^lang: en\n/m, lang === 'en' ? 'lang: en\n' : ''));
    const g = fileOf(d, 'goals', 'G01');
    const c = lang === 'en' ? en : ja;
    const w = lang === 'en' ? enMigrate : jaMigrate;
    const old = w.goalSectionsBefore8;
    // A trailing comment on a heading stays through the rename; a line that only mentions the old word in the text does not change
    fs.writeFileSync(g, fs.readFileSync(g, 'utf8')
      .replace(`## ${en.sections.goal.state}`, `## ${old.state}`)
      .trimEnd() + `\n\n## ${old.unknown} <!-- unknown -->\n\nHow short the lock waits can be. ${old.unknown}\n`);
    return { d, cfg, g, old, now: c.sections.goal, unknown: w.goalUnknownBefore9 };
  };
  // English: only "unknown" is renamed ("Target state" stays), then the section becomes a question under the goal
  {
    const { d, cfg, g, old, now, unknown } = setup('en');
    const { run } = inproc(d);
    const out = await run('migrate');
    assert.match(fs.readFileSync(cfg, 'utf8'), /^format: 19\nwrittenIn: en$/m);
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
  fs.writeFileSync(cfg, fs.readFileSync(cfg, 'utf8').replace(/^format: 19/m, 'format: 9').replace(/^writtenIn: en$/m, 'lang: en # the language of the notes'));
  const { run, json } = inproc(d);
  assert.match(await run('migrate', '--dry-run'), /renamed lang: en to writtenIn/);
  await run('migrate');
  assert.match(fs.readFileSync(cfg, 'utf8'), /\nformat: 19\nwrittenIn: en # the language of the notes\nname:/);
  assert.equal((await json('check')).errors, 0);
  // Without lang only the format changes
  const e = fixture(t);
  const ecfg = path.join(e, 'chiken.yaml');
  fs.writeFileSync(ecfg, fs.readFileSync(ecfg, 'utf8').replace(/^format: 19/m, 'format: 9').replace(/^writtenIn: en\n/m, ''));
  const before = fs.readFileSync(ecfg, 'utf8');
  await inproc(e).run('migrate');
  assert.equal(fs.readFileSync(ecfg, 'utf8'), `${schemaLine()}\n${before.replace('format: 9', 'format: 19')}`);
});

test('migration from format 10 to 11 renames rules to checks and moves its texts next to the texts they stand in for, keeping comments, so the exports look the same (ADR-0060)', async (t) => {
  const d = fixture(t);
  const cfg = path.join(d, 'chiken.yaml');
  const areas = path.join(d, 'areas.md');
  const prio = path.join(d, 'priority.md');
  // What the exports look like in the shape of format 11, made by hand
  fs.writeFileSync(prio, '---\ntext: [Start with P01]\nfor:\n  team: [Start with P01 together]\n---\n');
  const { run, json } = inproc(d);
  await run('build');
  const html = (n: string) => fs.readFileSync(path.join(d, 'exports', `${n}.html`), 'utf8');
  const want = html('conf-team');
  // The shape of format 10: the texts sit in rules.team with the checks
  fs.writeFileSync(prio, '---\ntext: [Start with P01]\n---\n');
  const now = fs.readFileSync(cfg, 'utf8');
  fs.writeFileSync(cfg, now.replace(/^format: 19/m, 'format: 10')
    .replace('checks:\n  team:\n', 'rules:\n  team: # for the team\n    lead: The export handed to the team, for tests.\n    areaSum: {arch: How the team splits screens and the API.}\n    priorityText: [Start with P01 together]\n')
    .replace('    lead: The export handed to the team, for tests.\n    sources: [conf]', '    sources: [conf]')
    .replace('    checks: team\n', '    rules: team # the checks\n'));
  fs.writeFileSync(areas, fs.readFileSync(areas, 'utf8').replace(/^    sumFor: .*\n/m, ''));
  const out = await run('migrate', '--dry-run');
  for (const m of [/renamed rules to checks/, /export conf-team: renamed rules: team to checks: team and moved lead of rules team to it/, /area arch: moved areaSum of rules team to sumFor\.team/, /moved priorityText of rules team to for\.team \(1 lines\)/]) assert.match(out, m);
  await run('migrate');
  const y = fs.readFileSync(cfg, 'utf8');
  assert.ok(y.startsWith(`${schemaLine()}\nformat: 19\n`));
  assert.match(y, /^checks:\n  team:\n    # for the team\n    replace:/m); // the yaml library puts a comment after the key on its own line
  assert.doesNotMatch(y, /^rules:|areaSum|priorityText/m);
  assert.match(y, /subtitle: For tests\n    lead: The export handed to the team, for tests\.\n/);
  assert.match(y, /\n    checks: team # the checks\n/);
  assert.match(fs.readFileSync(areas, 'utf8'), /sum: How screens and the API are split\.\n    sumFor:\n      team: How the team splits screens and the API\.\n/);
  assert.match(fs.readFileSync(prio, 'utf8'), /^for:\n  team:\n    - Start with P01 together$/m);
  assert.equal((await json('check')).errors, 0);
  await run('build');
  assert.equal(html('conf-team'), want);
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
  assert.ok(fs.readFileSync(cfg, 'utf8').startsWith(`${schemaLine()}\nformat: 19\n`));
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
  assert.ok(fs.readFileSync(cfg, 'utf8').startsWith('# yaml-language-server: $schema=none\nformat: 19\n'));
  // init writes it
  const fresh = path.join(d, 'fresh');
  await inproc(null).run('init', fresh, '--title', 'Fresh');
  assert.ok(fs.readFileSync(path.join(fresh, 'chiken.yaml'), 'utf8').startsWith(`${schemaLine()}\nformat: 19\n`));
});

test('migration from format 11 to 12 and 12 to 13 writes only the format, so that tickets on actions (ADR-0069) and cost, reserve, draft and hand (ADR-0071) are not dropped unseen by an older chiken', async (t) => {
  for (const from of [11, 12]) {
    const d = fixture(t);
    const cfg = path.join(d, 'chiken.yaml');
    const before = fs.readFileSync(cfg, 'utf8').replace(/^format: 19/m, `format: ${from}`);
    fs.writeFileSync(cfg, before);
    const out = await inproc(d).run('migrate');
    assert.match(out, /12 → 13/);
    const after = fs.readFileSync(cfg, 'utf8');
    assert.equal(after.replace(/^# yaml-language-server:[^\n]*\n/, ''), before.replace(new RegExp(`^format: ${from}`, 'm'), 'format: 19'));
  }
});

test('migration from format 13 to 14 moves hours of actions into their body, removes idea and doing from goals, and leaves priority.md for the user to delete (ADR-0074)', async (t) => {
  const d = fixture(t);
  const cfg = path.join(d, 'chiken.yaml');
  fs.writeFileSync(cfg, fs.readFileSync(cfg, 'utf8').replace(/^format: 19/m, 'format: 13'));
  const file = (dir: string, id: string) => path.join(d, dir, fs.readdirSync(path.join(d, dir)).find((f) => f.startsWith(id))!);
  const a4 = file('actions', 'A004');
  fs.writeFileSync(a4, fs.readFileSync(a4, 'utf8').replace(/^sp: 2$/m, 'sp: 2\nhours: 3.5'));
  const g1 = file('goals', 'G01');
  fs.writeFileSync(g1, fs.readFileSync(g1, 'utf8').replace(/^origin: (\w+)$/m, 'origin: $1\nstatus: doing'));
  fs.writeFileSync(path.join(d, 'priority.md'), '---\ntext: [Start with P01]\n---\n');
  const { run, json } = inproc(d);
  const dry = await run('migrate', '--dry-run');
  assert.match(dry, /13 → 14/);
  assert.match(dry, /A004.*moved hours: 3\.5 into the body/);
  assert.match(dry, /G01.*removed status: doing/);
  assert.match(dry, /priority\.md: no longer read/);
  assert.match(fs.readFileSync(a4, 'utf8'), /^hours: 3\.5$/m);
  await run('migrate');
  const a = fs.readFileSync(a4, 'utf8');
  assert.doesNotMatch(a, /^hours:/m);
  assert.match(a, /\n\nHours spent: 3\.5\n$/);
  assert.doesNotMatch(fs.readFileSync(g1, 'utf8'), /^status:/m);
  assert.ok(fs.existsSync(path.join(d, 'priority.md')));
  assert.equal((await json('show', 'G01')).status, 'open');
  assert.equal((await json('check')).errors, 0);
  assert.match(await run('check'), /priority\.md is no longer read/);
});

test('a data folder newer than this chiken says how to upgrade with npm and with a version pinned by mise', async (t) => {
  const d = fixture(t);
  const yaml = path.join(d, 'chiken.yaml');
  fs.writeFileSync(yaml, fs.readFileSync(yaml, 'utf8').replace(/^format: \d+$/m, 'format: 999'));
  const { exec } = inproc(d);
  for (const cmd of [['check'], ['migrate']]) {
    const r = await exec(...cmd);
    assert.notEqual(r.status, 0);
    assert.match(`${r.out}${r.err}`, /format 999, newer than this chiken.*npm install -g @kzmshx\/chiken@latest.*with mise, raise the version/);
  }
});

test('migration from format 14 to 15 makes actions with hand: team the user\'s own and removes teamCapacity, keeping the rest as it is (ADR-0076)', async (t) => {
  const d = fixture(t);
  const cfg = path.join(d, 'chiken.yaml');
  fs.writeFileSync(cfg, fs.readFileSync(cfg, 'utf8').replace(/^format: 19/m, 'format: 14').replace('{id: 2027Q1, start: 2027-01-01, end: 2027-03-31}', '{id: 2027Q1, start: 2027-01-01, end: 2027-03-31, teamCapacity: [15, 40]}'));
  const a4 = path.join(d, 'actions', fs.readdirSync(path.join(d, 'actions')).find((f) => f.startsWith('A004'))!);
  const before = fs.readFileSync(a4, 'utf8');
  fs.writeFileSync(a4, before.replace(/^sp: 2$/m, 'sp: 2\nhand: team'));
  const { run, json } = inproc(d);
  const dry = await run('migrate', '--dry-run');
  assert.match(dry, /14 → 15/);
  assert.match(dry, /A004.*removed hand: team \(now your own action\)/);
  assert.match(dry, /removed teamCapacity: \[15,40\] from milestone 2027Q1/);
  await run('migrate');
  assert.equal(fs.readFileSync(a4, 'utf8'), before);
  assert.doesNotMatch(fs.readFileSync(cfg, 'utf8'), /teamCapacity/);
  assert.ok(((await json('milestone', 'ls'))[0].actions as string[]).includes('A004'));
  assert.match(await run('check'), /0 errors/);
});

test('migration from 17 to 18 renames the done when heading of a folder written in Japanese to the new word, unless chiken.yaml sets it (ADR-0089)', async (t) => {
  const d = fixture(t);
  const cfg = path.join(d, 'chiken.yaml');
  fs.writeFileSync(cfg, fs.readFileSync(cfg, 'utf8').replace(/^format: 19/m, 'format: 17').replace(/^writtenIn: en$/m, 'writtenIn: ja'));
  const goal = fileOf(d, 'goals', 'G01');
  const action = fileOf(d, 'actions', 'A003');
  fs.writeFileSync(goal, fs.readFileSync(goal, 'utf8').replace(/^## Done when$/m, `## ${jaMigrate.untilBefore18}`));
  fs.writeFileSync(action, fs.readFileSync(action, 'utf8').replace(/^## Done when$/m, `## ${jaMigrate.untilBefore18} <!-- until -->`));
  // The action headings are set in chiken.yaml, so they stay as they are
  fs.appendFileSync(cfg, `sections:\n  action:\n    until: ${jaMigrate.untilBefore18}\n`);
  const { run } = inproc(d);
  await run('migrate');
  assert.match(fs.readFileSync(goal, 'utf8'), new RegExp(`^## ${ja.sections.goal.until}$`, 'm'));
  assert.match(fs.readFileSync(action, 'utf8'), new RegExp(`^## ${jaMigrate.untilBefore18} <!-- until -->$`, 'm'));
  assert.match(fs.readFileSync(cfg, 'utf8'), /^format: 19$/m);
});

test('migration from 18 to 19 keeps the highest number of each kind of ID, so a removed number is not given again (ADR-0096)', async (t) => {
  const d = fixture(t);
  const cfg = path.join(d, 'chiken.yaml');
  fs.writeFileSync(cfg, fs.readFileSync(cfg, 'utf8').replace(/^format: 19/m, 'format: 18').replace(/^lastIds: .*\n/m, ''));
  const { run, json } = inproc(d);
  await run('migrate');
  const y = fs.readFileSync(cfg, 'utf8');
  assert.match(y, /^format: 19$/m);
  assert.match(y, /^lastIds: \{goal: 2, problem: 3, approach: 1, action: 5, question: 2\}\nmilestones:/m);
  // A005 is the highest action. Removed, by chiken or by hand, its number is not given again
  fs.rmSync(fileOf(d, 'actions', 'A005'));
  const add = async () => (await json('action', 'add', '--name', 'Count the waits', '--problem', 'P02', '--kind', 'study', '--origin', 'ai')).id as string;
  assert.equal(await add(), 'A006');
  await run('action', 'rm', 'A006', '--force');
  assert.equal(await add(), 'A007');
  assert.match(fs.readFileSync(cfg, 'utf8'), /^lastIds: \{.*action: 7.*\}$/m);
});

test('a folder without lastIds keeps the number of a note written by hand when chiken removes it (ADR-0096)', async (t) => {
  const d = fixture(t);
  const cfg = path.join(d, 'chiken.yaml');
  fs.writeFileSync(cfg, fs.readFileSync(cfg, 'utf8').replace(/^lastIds: .*\n/m, ''));
  const { run, json } = inproc(d);
  await run('question', 'rm', 'Q02', '--force');
  assert.match(fs.readFileSync(cfg, 'utf8'), /^lastIds: \{question: 2\}\nmilestones:/m);
  assert.equal((await json('question', 'add', '--name', 'Which waits?', '--goal', 'G01', '--origin', 'ai')).id, 'Q03');
});
