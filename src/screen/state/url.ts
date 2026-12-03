// The # part of the URL (ADR-0031): #<view>, #<view>:<selected id>, and on the milestone page #<view>@<milestone> and #<view>@<milestone>:<selected id>.
// The milestone and the selection change apart, so each has its own place. Each part is encoded on its own, so an ID may hold any character.
// Kept apart from the store as plain functions of a string, so it can be tested without a browser

export interface HashParts {
  view: string;
  milestone: string | null;
  id: string | null;
}

const decode = (s: string) => { try { return decodeURIComponent(s); } catch { return ''; } };

export function readHash(hash: string): HashParts {
  const h = hash.startsWith('#') ? hash.slice(1) : hash;
  const i = h.indexOf(':');
  const head = i < 0 ? h : h.slice(0, i);
  const j = head.indexOf('@');
  const view = decode(j < 0 ? head : head.slice(0, j));
  const milestone = j < 0 ? '' : decode(head.slice(j + 1));
  const id = i < 0 ? '' : decode(h.slice(i + 1));
  return { view, milestone: milestone || null, id: id || null };
}

export function writeHash({ view, milestone, id }: HashParts): string {
  return `#${view}${milestone ? `@${encodeURIComponent(milestone)}` : ''}${id ? `:${encodeURIComponent(id)}` : ''}`;
}
