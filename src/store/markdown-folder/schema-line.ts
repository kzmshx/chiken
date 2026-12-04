// The first line of chiken.yaml that points editors at the JSON Schema of the chiken that last wrote it (ADR-0058).
// Editors with the YAML language server (such as the YAML extension of VS Code) then complete and check chiken.yaml without any setting.
// Only chiken.yaml: those editors do not apply schemas to the frontmatter of Markdown notes, which chiken check and edit mode cover instead

import { PACKAGE } from '../../runtime/paths';

const MODELINE = /^# yaml-language-server: \$schema=(\S*)[^\n]*\n?/;
const HEAD = `https://cdn.jsdelivr.net/npm/${PACKAGE.name}@`;
const TAIL = '/dist/json-schema/chiken.yaml.schema.json';
const url = (version: string) => `${HEAD}${version}${TAIL}`;
const versionIn = (u: string) => (u.startsWith(HEAD) && u.endsWith(TAIL) ? u.slice(HEAD.length, -TAIL.length) : '');

export const schemaLine = (version = PACKAGE.version) => `# yaml-language-server: $schema=${url(version)}`;

// The version of chiken whose schema the first line points at. null when there is no such line, or it points elsewhere ($schema=none turns it off)
export function schemaVersionOf(text: string): string | null {
  const m = MODELINE.exec(text);
  return m && /^\d+\.\d+\.\d+/.test(versionIn(m[1])) ? versionIn(m[1]) : null;
}

// Puts the line of this version at the top, or rewrites the version of ours. A line pointing elsewhere, or none, is left as written
export function withSchemaLine(text: string, version = PACKAGE.version): string {
  const m = MODELINE.exec(text);
  if (!m) return `${schemaLine(version)}\n${text}`;
  return schemaVersionOf(text) === null ? text : `${schemaLine(version)}\n${text.slice(m[0].length)}`;
}

// Whether version a is older than b (x.y.z; a pre-release suffix is ignored)
export function olderThan(a: string, b: string): boolean {
  const n = (v: string) => v.split(/[.-]/).slice(0, 3).map(Number);
  const [x, y] = [n(a), n(b)];
  for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return x[i] < y[i];
  return false;
}
