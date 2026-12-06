// Draws Markdown. ```mermaid blocks become diagrams (mermaid is loaded only in builds with actions that contain diagrams).

import { useEffect, useMemo, useRef } from 'react';
import { renderMarkdown } from './markdown-html';
import { isDark } from '../parts/theme';

export { splitSections } from './markdown-html';

// compact is a version one step smaller in type, for narrow places such as the detail panel
export function Markdown({ src, compact }: { src: string; compact?: boolean }) {
  const html = useMemo(() => renderMarkdown(src), [src]);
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
