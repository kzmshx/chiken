// インプット・まとまり・領域・アクションの書き換え: 足す・移す・つなぐ・外す、状態を変える、試した結果の記録。

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { fixture, runner } from './helpers';

test('まとまりと領域を足し、インプットを移し・消すと、知見を指しているところも付け替わる', (t) => {
  const { root, cli, json } = runner(fixture(t));
  assert.ok(cli('collection', 'add', '--id', 'meet', '--name', '勉強会', '--kind', 'event', '--type', 'study', '--dates', '2026-02-01').ok);
  assert.ok(fs.existsSync(path.join(root, 'sources', 'events', '2026-02 勉強会', '_index.md')));
  assert.equal(cli('collection', 'add', '--id', 'meet', '--name', '重なる', '--kind', 'event').ok, false);
  const areas = fs.readFileSync(path.join(root, 'areas.md'), 'utf8');
  assert.ok(cli('area', 'add', '--id', 'ops', '--name', '運用', '--sum', '動かし方', '--context', 'acme').ok);
  assert.ok(fs.readFileSync(path.join(root, 'areas.md'), 'utf8').startsWith(areas.slice(0, areas.indexOf('areas:')))); // 前の部分は書き方ごと残す
  assert.ok(json('area', 'ls').areas.some((a: { id: string }) => a.id === 'ops'));
  assert.ok(cli('action', 'set', 'A002', 'basis', 'article1#1').ok);
  const mv = json('source', 'mv', 'article1', 'meet/article1');
  assert.match(mv.file, /2026-02 勉強会/);
  assert.deepEqual(json('show', 'A002').basis, ['meet/article1#1']);
  assert.ok(cli('source', 'mv', 'meet/article1', 'article1').ok);
  assert.match(cli('check').out, /^0 errors/m);
});

test('インプットどうしをつなぎ、外し、移すと付け替わる', (t) => {
  const { root, cli } = runner(fixture(t));
  const talk1 = path.join(root, 'sources', 'events', '2026-01 Example Conf', 'D1-1000 Talk One.md');
  assert.ok(cli('link', '--from', 'conf/talk1', '--to', 'article1', '--kind', 'refer').ok);
  assert.ok(cli('link', '--from', 'conf/talk2', '--to', 'conf/talk1', '--kind', 'same', '--reason', '同じ話').ok);
  assert.equal(cli('link', '--from', 'conf/talk1', '--to', 'conf/talk1', '--kind', 'refer').ok, false);
  assert.equal(cli('link', '--from', 'conf/talk1', '--to', 'article1', '--kind', 'pre').ok, false);
  assert.ok(cli('source', 'mv', 'article1', 'article2').ok);
  assert.match(fs.readFileSync(talk1, 'utf8'), /id: article2/);
  assert.ok(cli('source', 'mv', 'article2', 'article1').ok);
  assert.ok(cli('unlink', '--from', 'conf/talk1', '--to', 'conf/talk2').ok); // same はどちらの側に書いてあっても外す
  assert.ok(cli('unlink', '--from', 'conf/talk1', '--to', 'article1').ok);
  assert.doesNotMatch(fs.readFileSync(talk1, 'utf8'), /refs:/);
  assert.match(cli('check').out, /^0 errors/m);
});

test('まとまりのないインプットを足すと items/<年>/ に置く', (t) => {
  const { json } = runner(fixture(t));
  const r = json('source', 'add', 'video', '--id', 'video1', '--title', '動画の題', '--taken', 'watched', '--at', '2025-12-01', '--url', 'https://example.com/v');
  assert.equal(r.file, path.join('sources', 'items', '2025', '動画の題.md'));
});

test('受け取り方のないインプットと、知らないオプションは止める。イベントの中で時刻のある --at を付けるとセッションになる', (t) => {
  const { root, cli, json } = runner(fixture(t));
  assert.equal(cli('source', 'add', 'article', '--id', 'a9', '--title', '題').ok, false);
  assert.equal(cli('source', 'add', 'article', '--id', 'a9', '--title', '題', '--taken', 'read', '--bogus', 'x').ok, false);
  assert.match(cli('source', 'add', 'talk', '--id', 'talk3', '--title', '三本目', '--taken', 'live', '--collection', 'conf', '--day', '2').out, /unknown option: --day/);
  assert.equal(cli('source', 'add', 'talk', '--id', 'talk3', '--title', '三本目', '--taken', 'live', '--collection', 'conf', '--at', '2026-01-09T13:00').ok, false);
  const r = json('source', 'add', 'talk', '--id', 'talk3', '--title', '三本目', '--taken', 'live', '--collection', 'conf', '--at', '2026-01-09T13:00+09:00');
  assert.equal(r.id, 'conf/talk3');
  assert.match(fs.readFileSync(path.join(root, r.file), 'utf8'), /at: 2026-01-09T13:00\+09:00/);
});

test('アクションと課題の状態を変え、試した結果をメモの記録に残せる', (t) => {
  const { cli, json } = runner(fixture(t));
  assert.ok(cli('action', 'set', 'A001', 'status', 'done').ok);
  assert.ok(cli('problem', 'set', 'P01', 'status', 'parked').ok);
  assert.equal(cli('action', 'set', 'A001', 'status', 'resolved').ok, false);
  assert.equal(cli('source', 'add', 'article', '--id', 'r0', '--title', '結果', '--taken', 'read', '--action', 'A001').ok, false);
  assert.equal(cli('source', 'add', 'note', '--id', 'r0', '--title', '結果', '--type', 'record', '--action', 'A999').ok, false);
  const r = json('source', 'add', 'note', '--id', 'result1', '--title', '試した結果', '--type', 'record', '--action', 'A001', '--at', '2026-01-20');
  assert.ok(json('insight', 'add', r.id, '--text', '試すと速くなった。', '--kind', 'fact', '--author', 'self', '--problems', 'P01').id);
  const a = json('show', 'A001');
  assert.equal((a.item ?? a).status, 'done');
  assert.match(cli('check').out, /^0 errors/m);
});
