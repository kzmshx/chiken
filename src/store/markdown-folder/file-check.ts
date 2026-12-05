// Check of the data folder (chiken check). Stops broken references, wrong values and cycles, and reports problems without links and the like.
// This file checks what only the files can tell (the format, AGENTS.md, what reading found, the export settings in chiken.yaml); the rules of the knowledge base are in src/domain/rules.ts

import fs from 'node:fs';
import path from 'node:path';
import { headingsOf, LAYOUT, readDataFolder, type DataFolder } from './read';
import { groupsInUse, ruleFindings, type Finding } from '../../domain/rules';
import { CURRENT_FORMAT, formatOf } from './format';
import { hasAgentsLead } from './scaffold';
import { olderThan, schemaVersionOf } from './schema-line';
import { PACKAGE } from '../../runtime/paths';

export type { Finding };
export interface CheckResult { ok: boolean; findings: Finding[] }

// Checks a part that cannot be imported here adds to every check (writes, chiken check, edit mode): the CLI adds the words an export would stop on,
// which only the export code can work out (src/export/forbid-check.ts). Kept as a list so the store does not depend on the export
const extra: ((v: DataFolder) => Finding[])[] = [];
export const addCheck = (fn: (v: DataFolder) => Finding[]) => { if (!extra.includes(fn)) extra.push(fn); };

export function check(v: DataFolder): Finding[] {
  const f: Finding[] = [];
  const err = (code: string, msg: string, id?: string) => f.push({ level: 'error', code, msg, ...(id ? { id } : {}) });
  const warn = (code: string, msg: string, id?: string) => f.push({ level: 'warn', code, msg, ...(id ? { id } : {}) });
  // Format version
  const fmt = formatOf(v.config);
  // Reading an old format as is misreads dates and sessions. Nothing is built until it is migrated
  if (fmt < CURRENT_FORMAT) err('format_outdated', `the data folder format is outdated (${fmt}, current is ${CURRENT_FORMAT}); see what changes with chiken migrate --dry-run, then run chiken migrate`);
  // Whether AI tools can find the instructions (chiken agents). Missing in data folders created before 0.3.0
  if (!hasAgentsLead(v.root)) warn('no_agents_md', 'AGENTS.md does not point to chiken, so AI tools cannot find the guides (chiken init creates the file, or appends the line to an existing one)');
  // The schema the first line of chiken.yaml points editors at (ADR-0058). Silent without the line: it may have been turned off on purpose
  const at = schemaVersionOf(fs.readFileSync(path.join(v.root, LAYOUT.config), 'utf8'));
  if (at && olderThan(at, PACKAGE.version)) warn('schema_outdated', `the first line of chiken.yaml points editors at the schema of chiken ${at}, older than this one (${PACKAGE.version}); chiken migrate rewrites it`);
  // Errors found while reading (unknown field names, notes without id, insights without n, and so on)
  for (const i of v.issues) (i.level === 'error' ? err : warn)(i.code, i.msg);
  // Export settings. Checks rule names and group spelling (a misspelling would let out what was meant to be excluded)
  const used = groupsInUse(v.map);
  for (const e of v.config.exports ?? []) {
    // An export that excludes by group may keep the content of excluded insights in body text. Ask for an explicit choice
    if ((e.include?.length || e.exclude?.length) && e.body === undefined) warn('export_body', `export ${e.name} filters by group but does not say whether to include the body (the body can still contain excluded insights; body: false leaves it out, body: true keeps it)`);
    if (e.checks && !v.config.checks?.[e.checks]) err('missing_checks', `export ${e.name}: no such checks: ${e.checks} (checks in chiken.yaml)`);
    for (const g of [...(e.include ?? []), ...(e.exclude ?? [])]) if (!used.has(g)) warn('unused_group', `export ${e.name}: nothing has the group ${g} (check the spelling)`);
  }
  f.push(...ruleFindings(v.map, new Set(v.sourceOf.keys()), headingsOf(v.config)));
  for (const fn of extra) f.push(...fn(v));
  return f;
}

export function runCheck(root: string): CheckResult {
  const v = readDataFolder(root);
  const findings = check(v);
  return { ok: !findings.some((x) => x.level === 'error'), findings };
}
