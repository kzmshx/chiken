// Words an export would stop on, found at check time (stop-words-check, 0.32.0). The build stops when a forbidden word of its checks remains in what it hands out
// (assertClean in scope.ts); a text with one is dropped, but a name cannot be. Without this, a write passed the check and the build failed later, after the work was done.
// Here each export with forbid words is narrowed as the build does, and every item left that still holds one is reported as a warning, with the export and the words

import type { DataFolder } from '../store/markdown-folder/read';
import type { Finding } from '../store/markdown-folder/file-check';
import { leaked, narrow } from './scope';

export function forbiddenWords(v: DataFolder): Finding[] {
  const out: Finding[] = [];
  for (const e of v.config.exports ?? []) {
    const checks = e.checks ? v.config.checks?.[e.checks] : undefined;
    const forbid = checks?.forbid ?? [];
    if (!forbid.length) continue;
    let m;
    try { m = narrow(v, e, checks, () => {}); } catch { continue; }
    const items: { id: string }[] = [...m.goals, ...m.problems, ...m.approaches, ...m.actions, ...m.questions, ...m.insights, ...m.sources, ...m.areas];
    for (const x of items) {
      const words = leaked(forbid, JSON.stringify(x));
      if (words.length) out.push({ level: 'warn', code: 'forbidden_word', id: x.id, msg: `${x.id}: still holds ${words.map((w) => `"${w}"`).join(', ')}, which export ${e.name} stops on (checks ${e.checks}); the build will fail until it is rewritten or left out of the export` });
    }
  }
  return out;
}
