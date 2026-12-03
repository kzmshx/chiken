// インプット・まとまり・領域・アクションの書き換え: 足す・移す・つなぐ・外す、状態を変える、試した結果の記録。

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { ja } from '../schema/i18n/ja';
import { fixture, inproc } from './helpers';

test('まとまりと領域を足し、インプットを移し・消すと、知見を指しているところも付け替わる', async (t) => {
  const { root, cli, json } = inproc(fixture(t));
  // A Japanese name from the catalog, so that a folder name with non-ASCII characters is covered
  const meet = ja.eventType.study;
  assert.ok((await cli('collection', 'add', '--id', 'meet', '--name', meet, '--kind', 'event', '--type', 'study', '--dates', '2026-02-01')).ok);
  assert.ok(fs.existsSync(path.join(root, 'sources', 'events', `2026-02 ${meet}`, '_index.md')));
  assert.equal((await cli('collection', 'add', '--id', 'meet', '--name', 'Overlapping', '--kind', 'event')).ok, false);
  const areas = fs.readFileSync(path.join(root, 'areas.md'), 'utf8');
  assert.ok((await cli('area', 'add', '--id', 'ops', '--name', 'Operations', '--sum', 'How we run things', '--context', 'acme')).ok);
  assert.ok(fs.readFileSync(path.join(root, 'areas.md'), 'utf8').startsWith(areas.slice(0, areas.indexOf('areas:')))); // 前の部分は書き方ごと残す
  assert.ok((await json('area', 'ls')).areas.some((a: { id: string }) => a.id === 'ops'));
  const mv = await json('source', 'mv', 'article1', 'meet/article1');
  assert.ok(mv.file.includes(`2026-02 ${meet}`), mv.file);
  // 知見のつながりはインプットのノートの中にあるので、ノートと一緒に動く
  assert.deepEqual(((await json('show', 'A002')).insights as { id: string }[]).map((x) => x.id), ['meet/article1#1']);
  assert.ok((await cli('source', 'mv', 'meet/article1', 'article1')).ok);
  assert.match((await cli('check')).out, /^0 errors/m);
});

test('インプットどうしをつなぎ、外し、移すと付け替わる', async (t) => {
  const { root, cli } = inproc(fixture(t));
  const talk1 = path.join(root, 'sources', 'events', '2026-01 Example Conf', 'D1-1000 Talk One.md');
  assert.ok((await cli('link', '--from', 'conf/talk1', '--to', 'article1', '--kind', 'refer')).ok);
  assert.ok((await cli('link', '--from', 'conf/talk2', '--to', 'conf/talk1', '--kind', 'same', '--reason', 'The same topic')).ok);
  assert.equal((await cli('link', '--from', 'conf/talk1', '--to', 'conf/talk1', '--kind', 'refer')).ok, false);
  assert.equal((await cli('link', '--from', 'conf/talk1', '--to', 'article1', '--kind', 'pre')).ok, false);
  assert.ok((await cli('source', 'mv', 'article1', 'article2')).ok);
  assert.match(fs.readFileSync(talk1, 'utf8'), /id: article2/);
  assert.ok((await cli('source', 'mv', 'article2', 'article1')).ok);
  assert.ok((await cli('unlink', '--from', 'conf/talk1', '--to', 'conf/talk2')).ok); // same はどちらの側に書いてあっても外す
  assert.ok((await cli('unlink', '--from', 'conf/talk1', '--to', 'article1')).ok);
  assert.doesNotMatch(fs.readFileSync(talk1, 'utf8'), /refs:/);
  assert.match((await cli('check')).out, /^0 errors/m);
});

test('まとまりのないインプットを足すと items/<年>/ に置く', async (t) => {
  const { json } = inproc(fixture(t));
  const r = await json('source', 'add', 'video', '--id', 'video1', '--title', 'Video title', '--taken', 'watched', '--at', '2025-12-01', '--url', 'https://example.com/v');
  assert.equal(r.file, path.join('sources', 'items', '2025', 'Video title.md'));
});

test('受け取り方のないインプットと、知らないオプションは止める。イベントの中で時刻のある --at を付けるとセッションになる', async (t) => {
  const { root, cli, json } = inproc(fixture(t));
  assert.equal((await cli('source', 'add', 'article', '--id', 'a9', '--title', 'Title')).ok, false);
  assert.equal((await cli('source', 'add', 'article', '--id', 'a9', '--title', 'Title', '--taken', 'read', '--bogus', 'x')).ok, false);
  assert.match((await cli('source', 'add', 'talk', '--id', 'talk3', '--title', 'Third talk', '--taken', 'live', '--collection', 'conf', '--day', '2')).out, /unknown option: --day/);
  assert.equal((await cli('source', 'add', 'talk', '--id', 'talk3', '--title', 'Third talk', '--taken', 'live', '--collection', 'conf', '--at', '2026-01-09T13:00')).ok, false);
  const r = await json('source', 'add', 'talk', '--id', 'talk3', '--title', 'Third talk', '--taken', 'live', '--collection', 'conf', '--at', '2026-01-09T13:00+09:00');
  assert.equal(r.id, 'conf/talk3');
  assert.match(fs.readFileSync(path.join(root, r.file), 'utf8'), /at: 2026-01-09T13:00\+09:00/);
});

test('アクションと課題の状態を変え、試した結果をメモの記録に残せる', async (t) => {
  const { cli, json } = inproc(fixture(t));
  assert.ok((await cli('action', 'set', 'A001', 'status', 'done')).ok);
  assert.ok((await cli('problem', 'set', 'P01', 'status', 'resolved')).ok);
  assert.equal((await cli('problem', 'set', 'P02', 'status', 'parked')).ok, false); // 寝かせている（parked）は形式 4 でなくした
  assert.equal((await cli('action', 'set', 'A001', 'status', 'resolved')).ok, false);
  assert.equal((await cli('source', 'add', 'article', '--id', 'r0', '--title', 'Result', '--taken', 'read', '--action', 'A001')).ok, false);
  assert.equal((await cli('source', 'add', 'note', '--id', 'r0', '--title', 'Result', '--type', 'record', '--action', 'A999')).ok, false);
  const r = await json('source', 'add', 'note', '--id', 'result1', '--title', 'What we found by trying', '--type', 'record', '--action', 'A001', '--at', '2026-01-20');
  assert.ok((await json('insight', 'add', r.id, '--text', 'It got faster when we tried it.', '--kind', 'fact', '--author', 'self', '--to', 'P01')).id);
  const a = await json('show', 'A001');
  assert.equal((a.item ?? a).status, 'done');
  assert.match((await cli('check')).out, /^0 errors/m);
});
