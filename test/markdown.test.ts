// The Markdown of the data folder as HTML (src/screen/panels/markdown-html.ts). Exports are handed to other people and edit mode holds the token of the API,
// so links and images whose address could run script lose the address and keep their text

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { renderMarkdown, safeHref } from '../src/screen/panels/markdown-html';

test('markdown: web, mail, in-page and relative addresses stay', () => {
  for (const h of ['https://example.com/a?b=c', 'http://example.com', 'mailto:someone@example.com', '#P01', 'notes/a.md', '../x.png', '/abs/path', '']) assert.ok(safeHref(h), h);
  const html = renderMarkdown('[site](https://example.com) and ![pic](img/a.png)');
  assert.match(html, /<a href="https:\/\/example.com">site<\/a>/);
  assert.match(html, /<img src="img\/a.png" alt="pic"/);
});

test('markdown: script addresses are dropped, however they are spelled', () => {
  for (const h of ['javascript:alert(1)', 'JavaScript:alert(1)', ' javascript:alert(1)', 'java\tscript:alert(1)', 'javascript&#58;alert(1)', 'javascript&#x3A;alert(1)', 'javascript&colon;alert(1)', '&#106;avascript:alert(1)', 'data:text/html,<script>alert(1)</script>', 'vbscript:msgbox(1)']) {
    assert.equal(safeHref(h), false, h);
  }
  for (const src of ['[click](javascript:alert(1))', '[click](<javascript:alert(1)>)', '<javascript:alert(1)>', '[click][r]\n\n[r]: javascript:alert(1)', '![x](javascript:alert(1))', '[click](javascript&#58;alert(1))']) {
    const html = renderMarkdown(src);
    assert.doesNotMatch(html, /<a |<img /, `${src} -> ${html}`);
  }
  assert.equal(renderMarkdown('[**click**](javascript:alert(1))').trim(), '<p><strong>click</strong></p>');
});

test('markdown: raw HTML stays text', () => {
  assert.doesNotMatch(renderMarkdown('<img src=x onerror=alert(1)>'), /<img/);
  assert.doesNotMatch(renderMarkdown('<a href="javascript:alert(1)">x</a>'), /<a /);
});
