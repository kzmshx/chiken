// Links dropped as a side effect (ADR-0066): an edit that would drop links other items hold to an item it removes stops, listing them, until it is forced.
// rm --into moves the insight links instead. Removing a link by name, and moving links (fold, promote), do not stop

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { fixture, inproc } from './helpers';

type Found = { code: string; message: string };

test('rm stops when insight links would be dropped with the item, lists them on dry-run too, and --into moves them with their reasons', async (t) => {
  const { cli, json, run } = inproc(fixture(t));
  const ap = (await json('approach', 'add', '--name', 'An approach for the test', '--problem', 'P01', '--origin', 'ai', '--why', 'To see links move')).id as string;
  await run('tag', 'conf/talk1#1', ap, '--reason', 'Shows the same wait');
  const to = async () => (await json('show', 'conf/talk1#1')).to as { id: string; reason?: string }[];

  const stopped = JSON.parse((await cli('--json', 'approach', 'rm', ap)).out);
  assert.equal(stopped.ok, false);
  assert.equal(stopped.error.code, 'rolled_back');
  const found = (stopped.check.findings as Found[]).filter((f) => f.code === 'link_dropped');
  assert.equal(found.length, 1);
  assert.match(found[0].message, new RegExp(`conf/talk1#1 loses its insight link to ${ap}.*Shows the same wait`));
  assert.ok((await to()).some((x) => x.id === ap), 'nothing was written');

  assert.match((await cli('approach', 'rm', ap, '--dry-run')).out, new RegExp(`conf/talk1#1 loses its insight link to ${ap}`));
  assert.ok((await to()).some((x) => x.id === ap), 'dry-run writes nothing');

  const into = (await json('approach', 'add', '--name', 'Where the links go', '--problem', 'P01', '--origin', 'ai', '--why', 'To receive them')).id as string;
  assert.ok((await cli('approach', 'rm', ap, '--into', into)).ok);
  const moved = (await to()).find((x) => x.id === into);
  assert.equal(moved?.reason, 'Shows the same wait');
  assert.ok(!(await to()).some((x) => x.id === ap));
});

test('--force drops the links and names them; removing a link by name does not stop', async (t) => {
  const { cli, json, run } = inproc(fixture(t));
  const ap = (await json('approach', 'add', '--name', 'Another approach', '--problem', 'P01', '--origin', 'ai', '--why', 'To see links dropped')).id as string;
  await run('tag', 'conf/talk1#1', ap, '--reason', 'Dropped on purpose');
  const r = await cli('approach', 'rm', ap, '--force');
  assert.ok(r.ok);
  assert.match(r.out, new RegExp(`conf/talk1#1 loses its insight link to ${ap}`));
  // Both ends are still there: the user named the link, so it is not a side effect
  await run('tag', 'conf/talk1#1', 'G01', '--reason', 'To be unlinked');
  assert.ok((await cli('untag', 'conf/talk1#1', 'G01')).ok);
});

test('rm --into takes only an item that can hold insight links', async (t) => {
  const { cli } = inproc(fixture(t));
  assert.match((await cli('approach', 'rm', 'AP01', '--into', 'AP01')).out, /itself/);
  assert.match((await cli('approach', 'rm', 'AP01', '--into', 'NOPE')).out, /not found/);
});
