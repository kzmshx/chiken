// The body of a note as Markdown: the sections under its "## heading" lines, and bullet lists.
// Reading the data folder, the edits and the migration all go through these, so they find the same sections.
// A heading may carry a comment after it (## Target state <!-- state -->, as docs/data-layout.md shows): it is found like the bare heading,
// and kept when the heading is renamed or its section rewritten

export const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// The heading line: the word, an optional comment (captured) and the end of the line
const heading = (h: string) => `^## ${escapeRe(h)}(?:[ \\t]*(<!--.*?-->))?[ \\t\\r]*`;
// A section: the heading line and what follows up to the next "## " heading or the end. Group 1 is the comment, group 2 the text
const sectionRe = (h: string) => new RegExp(`${heading(h)}\\n([\\s\\S]*?)(?=^## |(?![\\s\\S]))`, 'm');

// The section under a heading as written (whole, with its heading line) and its text, or undefined
export function findSection(body: string, h: string): { whole: string; text: string } | undefined {
  const m = sectionRe(h).exec(body);
  return m ? { whole: m[0], text: m[2] } : undefined;
}
// The text under a heading, trimmed; undefined when the section is missing or empty
export const sectionOf = (body: string, h: string): string | undefined => findSection(body, h)?.text.trim() || undefined;
// The words of the "## " headings, without their comments
export const headingsIn = (body: string) => [...body.replace(/<!--[\s\S]*?-->/g, '').matchAll(/^## (.+?)\s*$/gm)].map((x) => x[1]);
export const hasHeading = (body: string, h: string) => new RegExp(`${heading(h)}$`, 'm').test(body);

// Removes the section under a heading
export const dropSection = (body: string, h: string) => body.replace(sectionRe(h), '');
// Rewrites the section under a heading with text, adding it at the end if missing. Empty text removes the section
export function replaceSection(body: string, h: string, text: string): string {
  if (!text.trim()) return `${dropSection(body, h).replace(/\s*$/, '')}\n`;
  const m = sectionRe(h).exec(body);
  if (!m) return `${body.replace(/\s*$/, '')}\n\n## ${h}\n\n${text.trim()}\n`;
  const end = m.index + m[0].length;
  return `${body.slice(0, m.index)}## ${h}${m[1] ? ` ${m[1]}` : ''}\n\n${text.trim()}\n${end < body.length ? '\n' : ''}${body.slice(end)}`;
}
// Appends text to the end of the section under a heading, adding the section at the end if missing
export function appendToSection(body: string, h: string, text: string): string {
  const m = sectionRe(h).exec(body);
  if (!m) return `${body.replace(/\s*$/, '')}\n\n## ${h}\n\n${text.trim()}\n`;
  const end = m.index + m[0].length;
  return `${body.slice(0, m.index)}${m[0].replace(/\s*$/, '')}\n\n${text.trim()}\n${end < body.length ? '\n' : ''}${body.slice(end)}`;
}

// Renames a heading (the first one, or every one with all). Only the word changes: what follows it on the line (a comment, the line ending) stays
export const renameHeading = (body: string, from: string, to: string, all = false) =>
  body.replace(new RegExp(`^## ${escapeRe(from)}([ \\t]*(?:<!--.*?-->)?[ \\t\\r]*)$`, all ? 'gm' : 'm'), `## ${to}$1`);
// Puts the section under the heading from under the heading to: renamed in place when there is no section to, removed when there is
export function moveHeading(body: string, from: string, to: string): string {
  if (!hasHeading(body, from)) return body;
  return hasHeading(body, to) ? dropSection(body, from) : renameHeading(body, from, to);
}

// The items of a bullet list ("- " lines); the other lines are left out
export const bulletsOf = (t?: string) => (t ? t.split('\n').filter((l) => l.startsWith('- ')).map((l) => l.slice(2).trim()) : undefined);
// Lines as a bullet list
export const asBullets = (xs: string[]) => xs.map((x) => `- ${x}`).join('\n');
