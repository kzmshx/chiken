// The # part of the URL (ADR-0031): #<view>, #<view>:<selected id>, and #<view>@<scope> and #<view>@<scope>:<selected id>.
// The scope is what the view is narrowed to: the milestone on the milestone page, the goals focused on the map scene, joined by commas (ADR-0063, ADR-0065).
// The scope and the selection change apart, so each has its own place. Each part is encoded on its own, so an ID may hold any character.
// Kept apart from the store as plain functions of a string, so it can be tested without a browser

export interface HashParts {
  view: string;
  scope: string | null;
  id: string | null;
}

const decode = (s: string) => { try { return decodeURIComponent(s); } catch { return ''; } };

export function readHash(hash: string): HashParts {
  const h = hash.startsWith('#') ? hash.slice(1) : hash;
  const i = h.indexOf(':');
  const head = i < 0 ? h : h.slice(0, i);
  const j = head.indexOf('@');
  const view = decode(j < 0 ? head : head.slice(0, j));
  const scope = j < 0 ? '' : decode(head.slice(j + 1));
  const id = i < 0 ? '' : decode(h.slice(i + 1));
  return { view, scope: scope || null, id: id || null };
}

export function writeHash({ view, scope, id }: HashParts): string {
  return `#${view}${scope ? `@${scope.split(',').map(encodeURIComponent).join(',')}` : ''}${id ? `:${encodeURIComponent(id)}` : ''}`;
}
