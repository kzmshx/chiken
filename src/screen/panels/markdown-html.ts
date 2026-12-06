// Turns the Markdown of the data folder into HTML for the screen. Kept apart from the component so the tests can render without React.
// The exported HTML is handed to other people and edit mode holds the token of the API, so nothing in the data folder may run as script there

import { marked } from 'marked';

// Raw HTML in the data folder is shown as text, not rendered (so scripts and embeds from the data folder do not slip into the exported HTML)
const esc = (t: string) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
// Links and images keep only addresses that cannot run script: web and mail addresses, places in the page and relative paths.
// Any other scheme (javascript:, data:, vbscript:) drops the address and keeps the text. Character references and control characters are undone first,
// as the browser undoes them before it reads the scheme
const SAFE_SCHEMES = new Set(['http', 'https', 'mailto']);
export function safeHref(href: string): boolean {
  const plain = href
    .replace(/&#x([0-9a-f]+);?/gi, (_, h: string) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);?/g, (_, d: string) => String.fromCodePoint(Number(d)))
    .replace(/&colon;/gi, ':').replace(/&tab;|&newline;/gi, '')
    .replace(/[\u0000-\u0020\u007f-\u009f]/g, '');
  const scheme = /^([a-z][a-z0-9+.-]*):/i.exec(plain);
  return !scheme || SAFE_SCHEMES.has(scheme[1].toLowerCase());
}
marked.use({
  renderer: {
    html: ({ text }) => esc(text),
    link(token) { return safeHref(token.href) ? false : this.parser.parseInline(token.tokens); },
    image(token) { return safeHref(token.href) ? false : esc(token.text); },
  },
});
// Strikethrough only with ~~. By GFM rules a single ~ also strikes through, which would strike text written like "~domain, design, spec~"
marked.use({
  tokenizer: {
    del(src) {
      const m = /^~~(?=[^\s~])([\s\S]*?[^\s~])~~(?!~)/.exec(src);
      // Returning false falls back to the default rule (which also takes a single ~), so return undefined when it does not match
      return m ? { type: 'del', raw: m[0], text: m[1], tokens: this.lexer.inlineTokens(m[1]) } : (undefined as unknown as false);
    },
  },
});

// Obsidian embeds (![[photo.jpg|400]]) are not drawn: the files they point to are outside the export, and the photos of a session are shown in its own section.
// Done as an inline token, so an embed written inside code stays as text
marked.use({
  extensions: [{
    name: 'embed',
    level: 'inline',
    start: (src: string) => { const i = src.indexOf('![['); return i < 0 ? undefined : i; },
    tokenizer: (src: string) => { const m = /^!\[\[[^\]\n]*\]\]/.exec(src); return m ? { type: 'embed', raw: m[0] } : undefined; },
    renderer: () => '',
  }],
});

// Splits Markdown at its level-2 headings (## ...), outside code blocks. Text before the first heading has no title
export function splitSections(src: string): { title?: string; body: string }[] {
  const out: { title?: string; body: string }[] = [];
  for (const t of marked.lexer(src, { gfm: true })) {
    if (t.type === 'heading' && t.depth === 2) out.push({ title: t.text, body: '' });
    else if (out.length) out[out.length - 1].body += t.raw;
    else out.push({ body: t.raw });
  }
  return out.filter((p) => p.title !== undefined || p.body.trim());
}

export const renderMarkdown = (src: string): string => marked.parse(src, { async: false, gfm: true }) as string;
