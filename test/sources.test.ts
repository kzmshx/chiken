// Writes on sources, collections, areas and actions: add, move, link, unlink, change status, record the result of a try.

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { ja } from '../src/i18n/ja';
import { fixture, inproc } from './helpers';

test('collections and areas can be added, and moving a source updates what points to its insights', async (t) => {
  const { root, cli, json } = inproc(fixture(t));
  // A Japanese name from the catalog, so that a folder name with non-ASCII characters is covered
  const meet = ja.eventType.study;
  assert.ok((await cli('collection', 'add', '--id', 'meet', '--name', meet, '--kind', 'event', '--type', 'study', '--dates', '2026-02-01')).ok);
  assert.ok(fs.existsSync(path.join(root, 'sources', 'events', `2026-02 ${meet}`, '_index.md')));
  assert.equal((await cli('collection', 'add', '--id', 'meet', '--name', 'Overlapping', '--kind', 'event')).ok, false);
  const areas = fs.readFileSync(path.join(root, 'areas.md'), 'utf8');
  assert.ok((await cli('area', 'add', '--id', 'ops', '--name', 'Operations', '--sum', 'How we run things', '--context', 'acme')).ok);
  assert.ok(fs.readFileSync(path.join(root, 'areas.md'), 'utf8').startsWith(areas.slice(0, areas.indexOf('areas:')))); // the part before keeps its formatting
  assert.ok((await json('area', 'ls')).areas.some((a: { id: string }) => a.id === 'ops'));
  const mv = await json('source', 'mv', 'article1', 'meet/article1');
  assert.ok(mv.file.includes(`2026-02 ${meet}`), mv.file);
  // Insight links live in the source note, so they move with the note
  assert.deepEqual(((await json('show', 'A002')).insights as { id: string }[]).map((x) => x.id), ['meet/article1#1']);
  assert.ok((await cli('source', 'mv', 'meet/article1', 'article1')).ok);
  assert.match((await cli('check')).out, /^0 errors/m);
});

test('sources can be linked and unlinked, and moving a source updates the links', async (t) => {
  const { root, cli } = inproc(fixture(t));
  const talk1 = path.join(root, 'sources', 'events', '2026-01 Example Conf', 'D1-1000 Talk One.md');
  assert.ok((await cli('link', '--from', 'conf/talk1', '--to', 'article1', '--kind', 'refer')).ok);
  assert.ok((await cli('link', '--from', 'conf/talk2', '--to', 'conf/talk1', '--kind', 'same', '--reason', 'The same topic')).ok);
  assert.equal((await cli('link', '--from', 'conf/talk1', '--to', 'conf/talk1', '--kind', 'refer')).ok, false);
  assert.equal((await cli('link', '--from', 'conf/talk1', '--to', 'article1', '--kind', 'pre')).ok, false);
  assert.ok((await cli('source', 'mv', 'article1', 'article2')).ok);
  assert.match(fs.readFileSync(talk1, 'utf8'), /id: article2/);
  assert.ok((await cli('source', 'mv', 'article2', 'article1')).ok);
  assert.ok((await cli('unlink', '--from', 'conf/talk1', '--to', 'conf/talk2')).ok); // same is removed whichever side it is written on
  assert.ok((await cli('unlink', '--from', 'conf/talk1', '--to', 'article1')).ok);
  assert.doesNotMatch(fs.readFileSync(talk1, 'utf8'), /refs:/);
  assert.match((await cli('check')).out, /^0 errors/m);
});

test('a source without a collection goes under items/<year>/', async (t) => {
  const { json } = inproc(fixture(t));
  const r = await json('source', 'add', 'video', '--id', 'video1', '--title', 'Video title', '--taken', 'watched', '--at', '2025-12-01', '--url', 'https://example.com/v');
  assert.equal(r.file, path.join('sources', 'items', '2025', 'Video title.md'));
});

test('a source without taken and unknown options are rejected; --at with a time inside an event makes a session', async (t) => {
  const { root, cli, json } = inproc(fixture(t));
  assert.equal((await cli('source', 'add', 'article', '--id', 'a9', '--title', 'Title')).ok, false);
  assert.equal((await cli('source', 'add', 'article', '--id', 'a9', '--title', 'Title', '--taken', 'read', '--bogus', 'x')).ok, false);
  assert.match((await cli('source', 'add', 'talk', '--id', 'talk3', '--title', 'Third talk', '--taken', 'live', '--collection', 'conf', '--day', '2')).out, /unknown option: --day/);
  assert.equal((await cli('source', 'add', 'talk', '--id', 'talk3', '--title', 'Third talk', '--taken', 'live', '--collection', 'conf', '--at', '2026-01-09T13:00')).ok, false);
  const r = await json('source', 'add', 'talk', '--id', 'talk3', '--title', 'Third talk', '--taken', 'live', '--collection', 'conf', '--at', '2026-01-09T13:00+09:00');
  assert.equal(r.id, 'conf/talk3');
  assert.match(fs.readFileSync(path.join(root, r.file), 'utf8'), /at: 2026-01-09T13:00\+09:00/);
});

test('the status of actions and problems can be changed, and the result of a try can be recorded in a note', async (t) => {
  const { cli, json } = inproc(fixture(t));
  assert.ok((await cli('action', 'set', 'A001', 'status', 'done')).ok);
  assert.ok((await cli('problem', 'set', 'P01', 'status', 'resolved')).ok);
  assert.equal((await cli('problem', 'set', 'P02', 'status', 'parked')).ok, false); // parked was removed in format 4
  assert.equal((await cli('action', 'set', 'A001', 'status', 'resolved')).ok, false);
  assert.equal((await cli('source', 'add', 'article', '--id', 'r0', '--title', 'Result', '--taken', 'read', '--action', 'A001')).ok, false);
  assert.equal((await cli('source', 'add', 'note', '--id', 'r0', '--title', 'Result', '--type', 'record', '--action', 'A999')).ok, false);
  const r = await json('source', 'add', 'note', '--id', 'result1', '--title', 'What we found by trying', '--type', 'record', '--action', 'A001', '--at', '2026-01-20');
  assert.ok((await json('insight', 'add', r.id, '--text', 'It got faster when we tried it.', '--kind', 'fact', '--author', 'self', '--to', 'P01')).id);
  const a = await json('show', 'A001');
  assert.equal((a.item ?? a).status, 'done');
  assert.match((await cli('check')).out, /^0 errors/m);
});

test('search finds sources by their title, and talks by the title of their session', async (t) => {
  const { json } = inproc(fixture(t));
  const found = async (q: string) => ((await json('search', q)) as { type: string; id: string }[]).filter((x) => x.type === 'source').map((x) => x.id);
  assert.deepEqual(await found('example blog'), ['article1']);
  assert.deepEqual(await found('moving screens'), ['conf/talk1']);
});
