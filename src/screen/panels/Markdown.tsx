// Draws Markdown. ```mermaid blocks become diagrams (mermaid is loaded only in builds with actions that contain diagrams).

import { useEffect, useMemo, useRef } from 'react';
import { marked } from 'marked';
import { isDark } from '../parts/theme';

// Raw HTML in the data folder is shown as text, not rendered (so scripts and embeds from the data folder do not slip into the exported HTML)
const esc = (t: string) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
marked.use({ renderer: { html: ({ text }) => esc(text) } });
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

// compact is a version one step smaller in type, for narrow places such as the detail panel
export function Markdown({ src, compact }: { src: string; compact?: boolean }) {
  const html = useMemo(() => marked.parse(src, { async: false, gfm: true }) as string, [src]);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!__MERMAID__) return;
    const blocks = [...(ref.current?.querySelectorAll('code.language-mermaid') ?? [])];
    if (!blocks.length) return;
    let alive = true;
    import('mermaid').then(async ({ default: mermaid }) => {
      const dark = isDark();
      mermaid.initialize({ startOnLoad: false, theme: dark ? 'dark' : 'neutral', securityLevel: 'strict' });
      for (const [i, code] of blocks.entries()) {
        if (!alive) return;
        try {
          const { svg } = await mermaid.render(`mm-${Date.now()}-${i}`, code.textContent ?? '');
          const box = document.createElement('div');
          box.className = 'md-diagram';
          box.innerHTML = svg;
          code.parentElement?.replaceWith(box);
        } catch {
          code.parentElement?.classList.add('md-diagram-error');
        }
      }
    });
    return () => { alive = false; };
  }, [html]);
  return <div ref={ref} className={compact ? 'md md-sm' : 'md'} dangerouslySetInnerHTML={{ __html: html }} />;
}
