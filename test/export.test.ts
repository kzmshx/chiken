// Exports (chiken build, release): excluding by groups and checks, insights of sources taken from the slides only (firsthand), the note body (body), the zip to hand out.

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { unzipSync } from 'fflate';
import { catalogOf, langOf } from '../src/i18n';
import { ja } from '../src/i18n/ja';
import { en } from '../src/i18n/en';
import { screenLangOf } from '../src/store/markdown-folder/read';
import { fixture, inproc } from './helpers';

const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

test('exports are built, and an export with checks and groups leaves out insights of slides-only sources and private items', async (t) => {
  const { root, cli } = inproc(fixture(t));
  assert.ok((await cli('build')).ok);
  const self = fs.readFileSync(path.join(root, 'exports', 'all-self.html'), 'utf8');
  const org = fs.readFileSync(path.join(root, 'exports', 'conf-team.html'), 'utf8');
  assert.match(self, /An insight from reading the slides only/);
  assert.doesNotMatch(org, /An insight from reading the slides only/);
  assert.match(org, /Example Conf/);
  assert.match(org, /rel="icon"/);
  for (const s of ['A personal problem', 'Trying it with personal tools']) {
    assert.match(self, new RegExp(s));
    assert.doesNotMatch(org, new RegExp(s));
  }
});

test('an export for a name of checks shows the texts kept for it next to the usual ones, and its own lead; the others show the usual ones (ADR-0060)', async (t) => {
  const { root, cli } = inproc(fixture(t));
  assert.ok((await cli('build')).ok);
  const self = fs.readFileSync(path.join(root, 'exports', 'all-self.html'), 'utf8');
  const team = fs.readFileSync(path.join(root, 'exports', 'conf-team.html'), 'utf8');
  for (const [usual, kept] of [['How screens and the API are split.', 'How the team splits screens and the API.'], ['A small data folder used in CI.', 'The export handed to the team, for tests.']]) {
    assert.ok(self.includes(usual), usual);
    assert.ok(!self.includes(kept), kept);
    assert.ok(team.includes(kept), kept);
  }
  assert.ok(!team.includes('How screens and the API are split.'));
  // priority.md is no longer read or shown (ADR-0074); the check says so once
  fs.writeFileSync(path.join(root, 'priority.md'), '---\ntext: [Start with P01]\nfor:\n  team: [Start with P01 together]\n---\n');
  assert.ok((await cli('build')).ok);
  assert.ok(!fs.readFileSync(path.join(root, 'exports', 'conf-team.html'), 'utf8').includes('Start with P01'));
  assert.equal([...(await cli('check')).out.matchAll(/priority\.md is no longer read/g)].length, 1);
});

test('forbidden words stop the export only when they are in the data, not in the code of the screen (such as the catalogs)', async (t) => {
  const { root, cli } = inproc(fixture(t));
  const y = path.join(root, 'chiken.yaml');
  // A word only in the Japanese catalog of the screen. The data and the report of this English data folder do not have it
  const word = ja.sections.action.why;
  fs.writeFileSync(y, fs.readFileSync(y, 'utf8').replace('forbid: [private/, file://]', `forbid: [private/, file://, ${word}]`));
  assert.ok((await cli('build', 'conf-team')).ok);
  assert.ok(fs.readFileSync(path.join(root, 'exports', 'conf-team.html'), 'utf8').includes(word));
  // A word in the data still stops the export
  fs.writeFileSync(y, fs.readFileSync(y, 'utf8').replace(`${word}]`, 'Example Conf]'));
  assert.equal((await cli('build', 'conf-team')).ok, false);
});

test('source notes go into the map with links to other sources resolved to IDs; a note of only a URL is left out; body and checks of the export narrow the notes', async (t) => {
  const { root, cli } = inproc(fixture(t));
  assert.ok((await cli('build')).ok);
  const self = fs.readFileSync(path.join(root, 'exports', 'all-self.html'), 'utf8');
  const team = fs.readFileSync(path.join(root, 'exports', 'conf-team.html'), 'utf8');
  const nobody = fs.readFileSync(path.join(root, 'exports', 'conf-nobody.html'), 'utf8');
  // Both paths written from the vault and paths relative to the data folder are resolved. A link without a label gets the title of its target
  assert.match(self, /\[\[src:conf\/talk1\|the Talk One talk\]\]/);
  assert.match(self, /\[\[src:conf\/talk2\|[^\]]+\]\]/);
  assert.match(self, /\[\[daily\/2026-01-10\]\]/);
  assert.doesNotMatch(self, /https:\/\/example\.com\/schema-change/);
  // An export with checks applies replacements, drops lines with dropped words and reduces other wiki links to their labels. Links to sources stay
  assert.match(team, /Collected the splitting cases that interested an attendee/);
  assert.doesNotMatch(team, /close to my own company/);
  assert.doesNotMatch(team, /daily\/2026-01-10/);
  assert.doesNotMatch(team, /file:\/\/\/tmp/);
  assert.match(team, /Company A/);
  assert.match(team, /\[\[src:conf\/talk1\|the Talk One talk\]\]/);
  assert.match(nobody, /Splitting cases at other companies/);
  assert.doesNotMatch(nobody, /Company A/);
  // An export that narrows by groups without setting body is reported
  const yml = path.join(root, 'chiken.yaml');
  assert.doesNotMatch((await cli('--json', 'check')).out, /export_body/);
  fs.writeFileSync(yml, fs.readFileSync(yml, 'utf8').replace('    body: false\n', ''));
  assert.match((await cli('--json', 'check')).out, /export_body/);
});

test('release makes the zip to hand out with its contents under <name>-site/, and build --json writes only JSON to stdout', async (t) => {
  const { root, cli, exec } = inproc(fixture(t));
  // release before a build stops with the not_found exit code
  fs.rmSync(path.join(root, '.chiken', 'release'), { recursive: true, force: true });
  assert.equal((await exec('release')).status, 2);
  const b = await exec('--json', 'build');
  assert.equal(b.status, 0, b.err);
  assert.ok(JSON.parse(b.out).data.exports.length > 0);
  // The contents of the zip are assembled under .chiken/ of the data folder
  assert.ok(fs.existsSync(path.join(root, '.chiken', 'release', 'conf-team', 'index.html')));
  const r = await cli('release');
  assert.ok(r.ok, r.out);
  const zip = path.join(root, 'exports', 'example-conf-site.zip');
  const names = Object.keys(unzipSync(fs.readFileSync(zip)));
  assert.ok(names.includes('example-conf-site/index.html'), names.join(', '));
  assert.ok(names.every((f) => f.startsWith('example-conf-site/') && !f.includes('\\') && !f.endsWith('release.json')));
});

test('an export with lang: ja in an English data folder writes the screen data and the report in Japanese; the other exports stay English', async (t) => {
  const { root, cli } = inproc(fixture(t));
  const yml = path.join(root, 'chiken.yaml');
  // The fixture is English (writtenIn: en, no lang), so this export switches to Japanese and the others stay English. The Japanese words come from the catalog
  fs.appendFileSync(yml, '  - name: conf-ja\n    title: Example Conf\n    sources: [conf]\n    problems: all\n    lang: ja\n    out: exports/conf-ja.html\n    release: {name: conf-ja, title: Example Conf, version: 2026.01.10}\n');
  const b = await cli('build');
  assert.ok(b.ok, b.out);
  const payloadOf = (html: string) => JSON.parse(/<script id="chiken-data" type="application\/json">([\s\S]*?)<\/script>/.exec(html)![1]);
  const jaHtml = fs.readFileSync(path.join(root, 'exports', 'conf-ja.html'), 'utf8');
  const p = payloadOf(jaHtml);
  assert.match(jaHtml, /<html lang="ja">/);
  assert.equal(p.lang, 'ja');
  // Fixed words (side names, display names of core values, collection kinds) are Japanese; what users wrote (collection names, area names) stays as is
  assert.equal(p.front.map, ja.side.problemsOf('Acme'));
  assert.equal(p.collections[0].kindLabel, ja.eventType.conference);
  assert.equal(p.collections[0].name, 'Example Conf');
  assert.equal(p.map.vocab.medium.find((e: { id: string }) => e.id === 'talk').label, ja.medium.talk);
  assert.ok(p.map.areas.some((a: { name: string }) => a.name === 'Architecture'));
  const report = fs.readFileSync(path.join(root, '.chiken', 'release', 'conf-ja', 'report.md'), 'utf8');
  assert.match(report, new RegExp(`^## ${esc(ja.report.howToRead)}$`, 'm'));
  assert.match(report, new RegExp(`^- ${esc(ja.report.who)}: `, 'm'));
  assert.doesNotMatch(report, /How to read this report|Company and speaker/);
  // An export without lang uses the default of the data folder (English)
  const enHtml = fs.readFileSync(path.join(root, 'exports', 'all-self.html'), 'utf8');
  assert.match(enHtml, /<html lang="en">/);
  assert.equal(payloadOf(enHtml).lang, 'en');
  assert.equal(payloadOf(enHtml).front.map, 'Problems in Acme');
  assert.equal(payloadOf(enHtml).front.library, 'Library');
  assert.match(fs.readFileSync(path.join(root, '.chiken', 'release', 'conf-team', 'report.md'), 'utf8'), /^## How to read this report$/m);
  // An unknown language fails the check
  fs.writeFileSync(yml, fs.readFileSync(yml, 'utf8').replace('    lang: ja\n', '    lang: fr\n'));
  assert.match((await cli('check')).out, /lang has a wrong value: fr/);
});

test('lang in chiken.yaml changes the screen and the report but not the headings read from the notes; an export lang comes first (ADR-0056)', async (t) => {
  const { root, cli, json } = inproc(fixture(t));
  const yml = path.join(root, 'chiken.yaml');
  const payloadOf = (name: string) => JSON.parse(/<script id="chiken-data" type="application\/json">([\s\S]*?)<\/script>/.exec(fs.readFileSync(path.join(root, 'exports', `${name}.html`), 'utf8'))![1]);
  // The notes are written in English (writtenIn: en); the screen is Japanese
  fs.writeFileSync(yml, fs.readFileSync(yml, 'utf8').replace(/^writtenIn: en$/m, 'writtenIn: en\nlang: ja'));
  fs.appendFileSync(yml, '  - name: conf-en\n    title: Example Conf\n    sources: [conf]\n    problems: all\n    lang: en\n    out: exports/conf-en.html\n');
  const check = await cli('check');
  assert.match(check.out, /^0 errors/m);
  assert.doesNotMatch(check.out, /does not read the heading/);
  assert.deepEqual((await json('show', 'P01')).now.length > 0, true);
  assert.ok((await cli('build')).ok);
  assert.equal(payloadOf('all-self').lang, 'ja');
  assert.equal(payloadOf('all-self').front.library, ja.nav.library);
  assert.match(fs.readFileSync(path.join(root, '.chiken', 'release', 'conf-team', 'report.md'), 'utf8'), new RegExp(`^## ${esc(ja.report.howToRead)}$`, 'm'));
  assert.equal(payloadOf('conf-en').lang, 'en');
  // What chiken writes into notes stays in the language of the data
  const p = await json('problem', 'add', '--name', 'Slow builds', '--area', 'arch', '--now', 'a', '--why', 'b', '--origin', 'self');
  assert.match(fs.readFileSync(path.join(root, p.file), 'utf8'), new RegExp(`## ${esc(en.sections.problem.now)}\n`));
  // The order: the export, then lang, then writtenIn, then Japanese
  assert.equal(screenLangOf({ writtenIn: 'en' }), 'en');
  assert.equal(screenLangOf({ writtenIn: 'en', lang: 'ja' }), 'ja');
  assert.equal(screenLangOf({ writtenIn: 'ja', lang: 'ja' }, { lang: 'en' }), 'en');
  assert.equal(screenLangOf({}), 'ja');
  // An unknown language of the data fails the check
  fs.writeFileSync(yml, fs.readFileSync(yml, 'utf8').replace(/^writtenIn: en$/m, 'writtenIn: fr'));
  assert.match((await cli('check')).out, /writtenIn: lang has a wrong value: fr/);
});

test('a data folder without lang is Japanese (the default language, ADR-0041)', () => {
  assert.equal(langOf(undefined), 'ja');
  assert.equal(catalogOf(undefined), ja);
  assert.equal(catalogOf('fr'), ja);
});

test('an export with checks drops Obsidian embeds from the note body, with the paths they point to', async (t) => {
  const { root, cli } = inproc(fixture(t));
  const note = path.join(root, 'sources', 'events', '2026-01 Example Conf', 'D1-1000 Talk One.md');
  fs.appendFileSync(note, '\n## Photos\n\n![[notes-outside/assets/IMG_0001.JPG|400]] ![[notes-outside/assets/IMG_0002.JPG|400]]\n\nA line kept after the photos.\n');
  assert.ok((await cli('build')).ok);
  const org = fs.readFileSync(path.join(root, 'exports', 'conf-team.html'), 'utf8');
  assert.match(org, /A line kept after the photos/);
  assert.doesNotMatch(org, /IMG_0001/);
  assert.doesNotMatch(org, /notes-outside/);
  // Before, the wiki link rule left the size of each embed behind as text
  assert.doesNotMatch(org, /!400 !400/);
});

test('an export with checks and groups narrows questions like the levels: private questions and those whose parent is left out do not go in, and the checks apply to their names and bodies (ADR-0053)', async (t) => {
  const { root, run } = inproc(fixture(t));
  await run('question', 'add', '--name', 'Should me try the tool alone?', '--problem', 'P02', '--origin', 'self', '--criteria', 'What my own notes say');
  await run('question', 'add', '--name', 'Which personal tool to keep?', '--problem', 'P02', '--origin', 'self');
  await run('question', 'set', 'Q04', 'groups', 'private');
  await run('question', 'add', '--name', 'Who owns the personal problem?', '--problem', 'P03', '--origin', 'self');
  await run('build');
  const self = fs.readFileSync(path.join(root, 'exports', 'all-self.html'), 'utf8');
  const org = fs.readFileSync(path.join(root, 'exports', 'conf-team.html'), 'utf8');
  for (const s of ['Which personal tool to keep?', 'Who owns the personal problem?', 'Should me try the tool alone?']) assert.match(self, new RegExp(esc(s)));
  assert.match(org, /Should an attendee try the tool alone\?/);
  assert.match(org, /How to run DDL on large tables\?/);
  for (const s of ['Which personal tool to keep?', 'Who owns the personal problem?', 'What my own notes say']) assert.doesNotMatch(org, new RegExp(esc(s)));
  // The report lists the questions under their parent with the options and what was chosen
  const report = fs.readFileSync(path.join(root, '.chiken', 'release', 'conf-team', 'report.md'), 'utf8');
  assert.match(report, /^- Q02 How to run DDL on large tables\? \(Settled\)\n  - Options: AP01 Run DDL with short waits and retries \(chosen\), A002 Try online schema changes \(not chosen\)$/m);
  assert.match(report, /^  - Answer: Short waits and retries/m);
  assert.doesNotMatch(report, /Which personal tool to keep\?/);
});
