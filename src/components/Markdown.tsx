// Markdown を描く。```mermaid のブロックは図にする（図を含むアクションがあるビルドだけ mermaid を読み込む）。

import { useEffect, useMemo, useRef } from 'react';
import { marked } from 'marked';
import { isDark } from './theme';

// データフォルダに書かれた生の HTML は描かずに文字として出す（書き出した HTML に、データフォルダの script や埋め込みが紛れ込まないように）
const esc = (t: string) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
marked.use({ renderer: { html: ({ text }) => esc(text) } });

// compact は詳細の欄のように狭い場所で使う、1 段階小さい文字の版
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
