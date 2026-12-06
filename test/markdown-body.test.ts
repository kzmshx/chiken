// The sections of the body of a note (src/store/markdown-body.ts): reading, the edits and the migration find the same sections,
// and a heading with a comment after it (## Target state <!-- state -->) is found like the bare heading and keeps its comment

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { appendToSection, bulletsOf, dropSection, hasHeading, headingsIn, moveHeading, renameHeading, replaceSection, sectionOf } from '../src/store/markdown-body';

const body = '# Name\n\n## Now <!-- now -->\n\n- one\n- two\n\n## Why\n\nBecause\n';

test('markdown body: a section under a heading with a comment is read like one under a bare heading', () => {
  assert.deepEqual(bulletsOf(sectionOf(body, 'Now')), ['one', 'two']);
  assert.equal(sectionOf(body, 'Why'), 'Because');
  assert.equal(sectionOf(body, 'No'), undefined);
  assert.deepEqual(headingsIn(body), ['Now', 'Why']);
  assert.ok(hasHeading(body, 'Now') && !hasHeading(body, 'No'));
});

test('markdown body: rewriting a section under a heading with a comment rewrites it in place and keeps the comment', () => {
  assert.equal(replaceSection(body, 'Now', '- three'), '# Name\n\n## Now <!-- now -->\n\n- three\n\n## Why\n\nBecause\n');
  assert.equal(replaceSection(body, 'Now', ''), '# Name\n\n## Why\n\nBecause\n');
  assert.equal(appendToSection(body, 'Now', '- three'), '# Name\n\n## Now <!-- now -->\n\n- one\n- two\n\n- three\n\n## Why\n\nBecause\n');
  assert.equal(replaceSection(body, 'Steps', '1. Do'), `${body}\n## Steps\n\n1. Do\n`);
  assert.equal(dropSection(body, 'Why'), '# Name\n\n## Now <!-- now -->\n\n- one\n- two\n\n');
});

test('markdown body: renaming a heading changes only its word, keeping the comment and the line ending', () => {
  assert.equal(renameHeading('## Verify <!-- verify -->\r\n\r\nx\r\n', 'Verify', 'Change'), '## Change <!-- verify -->\r\n\r\nx\r\n');
  assert.equal(renameHeading('## A\n\n## A\n', 'A', 'B'), '## B\n\n## A\n');
  assert.equal(renameHeading('## A\n\n## A\n', 'A', 'B', true), '## B\n\n## B\n');
  assert.equal(moveHeading('## A\n\nx\n', 'A', 'B'), '## B\n\nx\n');
  assert.equal(moveHeading('## A\n\nx\n\n## B\n\ny\n', 'A', 'B'), '## B\n\ny\n');
});
