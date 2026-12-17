// Commands on the whole data folder (check, migrate, scaffold, build, release, screen, batch run), and the AI instructions and entry skills.

import fs from 'node:fs';
import path from 'node:path';
import * as agents from '../agents';
import { buildExports } from '../../export/build';
import { releaseZip } from '../../export/release';
import { runCheck } from '../../store/markdown-folder/file-check';
import { initRoot } from '../../store/markdown-folder/scaffold';
import { LANGS, isLang } from '../../i18n';
import { migrate } from '../../store/markdown-folder/migrate';
import { txOf } from '../../store/markdown-folder/folder-edit';
import { serve } from '../../server/server';
import { usage } from '../args';
import { overlapLines, writeCmd, type Cmd, type Ctx, type Planned } from '../command';
import type { Overlap } from '../../domain/insight-links';
import { KINDS, draft, submit, type FeedbackKind } from '../feedback';
import type { DataFolder } from '../../store/markdown-folder/read';

// Reads an apply file: a JSON array, or one per line (blank lines and lines starting with # are skipped). Each one is an argument list or {cmd, args, flags, as}.
// as names the ID the entry makes ("$g"), for later entries to use in any argument
type Entry = string[] | { cmd: string; args?: string[]; flags?: Record<string, string | boolean>; as?: string };
interface Read { words: string[]; as?: string }
const NAME = /^\$[A-Za-z][A-Za-z0-9_]*$/;
const NAMES = /\$[A-Za-z][A-Za-z0-9_]*/g;
function readEntries(file: string): Read[] {
  const t = fs.readFileSync(path.resolve(file), 'utf8').trim();
  let raw: Entry[];
  try {
    // The whole file is one JSON value (an array of commands, or a single one), or one per line
    const whole = JSON.parse(t) as unknown;
    raw = Array.isArray(whole) && whole.length && typeof whole[0] === 'string' ? [whole as string[]] : Array.isArray(whole) ? (whole as Entry[]) : [whole as Entry];
  } catch {
    try { raw = t.split('\n').map((l) => l.trim()).filter((l) => l && !l.startsWith('#')).map((l) => JSON.parse(l) as Entry); } catch (e) { return usage(`cannot read ${file} (a JSON array, or one JSON per line): ${(e as Error).message}`); }
  }
  const named = new Map<string, number>();
  return raw.map((e, i) => {
    if (Array.isArray(e)) return { words: e.map(String) };
    if (!e || typeof e !== 'object' || typeof e.cmd !== 'string') return usage(`entry ${i + 1} of ${file} has the wrong shape (an array of words, or {cmd, args, flags, as})`);
    if (e.as !== undefined) {
      if (typeof e.as !== 'string' || !NAME.test(e.as)) usage(`entry ${i + 1} of ${file}: as takes a name like "$goal" ($, a letter, then letters, digits and _): ${String(e.as)}`);
      if (named.has(e.as)) usage(`entry ${i + 1} of ${file}: ${e.as} is already the name of entry ${named.get(e.as)! + 1}`);
      named.set(e.as, i);
    }
    return { words: [...e.cmd.split(/\s+/), ...(e.args ?? []).map(String), ...Object.entries(e.flags ?? {}).flatMap(([k, val]) => (val === true ? [`--${k}`] : val === false ? [] : [`--${k}`, String(val)]))], as: e.as };
  }).map((r, i) => {
    // A name is used only after the entry that makes it; other words that look like names (a price in a reason) are left as they are
    for (const n of r.words.flatMap((w) => w.match(NAMES) ?? [])) if ((named.get(n) ?? -1) >= i) usage(`entry ${i + 1} of ${file} uses ${n} before entry ${named.get(n)! + 1} makes it`);
    return r;
  });
}

// The ID a command makes, where it is not the id of its result: promote keeps the action and makes an approach above it
const MADE: Record<string, string> = { 'action promote': 'approach' };

// Plans the entries of an apply. An entry that uses names is planned again when it runs, with the IDs the earlier entries made put in place of the names.
// Planning it first with the names left in checks the command and its options before anything is written
function planEntries(entries: Read[], c: Ctx): Planned[] {
  const made = new Map<string, string>();
  const put = (words: string[]) => words.map((w) => w.replace(NAMES, (n) => made.get(n) ?? n));
  return entries.map((en, i) => {
    let p: Planned;
    try { p = c.plan(en.words); } catch (e) { (e as Error).message = `entry ${i + 1}: ${(e as Error).message}`; throw e; }
    const uses = en.words.some((w) => (w.match(NAMES) ?? []).some((n) => entries.some((x) => x.as === n)));
    if (!uses && !en.as) return p;
    return {
      key: p.key,
      op: {
        human: p.op.human,
        op: (e, s) => {
          const r = (uses ? c.plan(put(en.words)) : p).op.op(e, s);
          if (en.as) {
            const field = MADE[p.key] ?? 'id';
            const id = r && typeof r === 'object' && field in r ? String((r as Record<string, unknown>)[field]) : usage(`${p.key} makes no ID to name ${en.as}`);
            made.set(en.as, id);
          }
          return r;
        },
      },
    };
  });
}

export const FOLDER: Record<string, Cmd> = {
  feedback: {
    usage: '--title … (--body … | --body-file <file>) [--kind bug|request|docs] [--submit]',
    about: 'Draft feedback on chiken itself (a bug, a request or a docs problem) as an issue on its public repository (ADR-0030). Without --submit it only prints the draft and the words from your data folder or machine that it contains. With --submit, a draft with such words is refused; otherwise it is filed with gh if gh is installed and logged in, or a prefilled issue URL is printed to open in a browser. Describe the problem with made-up examples (Acme, the example data folder), never with the contents of your data folder, and submit only after the user has read the draft. The version, the data folder format, Node and the OS are added to the body. Works outside a data folder too',
    flags: ['title', 'body', 'body-file', 'kind', 'submit'],
    examples: ['chiken feedback --kind bug --title "action fold drops the needs of the folded action" --body-file draft.md', 'chiken feedback --kind request --title "Set the capacity from milestone add" --body "…" --submit'],
    run: (a, c) => {
      const kind = (a.flag('kind') ?? 'bug') as FeedbackKind;
      if (!(KINDS as readonly string[]).includes(kind)) return usage(`--kind must be one of: ${KINDS.join(', ')}`);
      const file = a.flag('body-file');
      const body = file ? fs.readFileSync(path.resolve(file), 'utf8') : a.flag('body');
      if (!body?.trim()) return usage('--body or --body-file is required');
      // Works outside a data folder too. If there is one, it checks against the words in it
      let v: DataFolder | null = null;
      try { v = c.v(); } catch { v = null; }
      const d = draft({ title: a.need('title', 'title'), body, kind }, v);
      const shown = [`# ${d.title}`, '', d.body, `labels: ${d.labels.join(', ')}  repository: ${d.repo}`, d.leaks.length ? `contains words from your data folder or machine: ${d.leaks.join(', ')}` : 'no words from your data folder or machine were found'];
      if (!a.has('submit')) return c.out([...shown, 'not submitted: show this draft to the user, then run again with --submit'].join('\n'), { submitted: false, ...d });
      const r = submit(d);
      c.out(r.via === 'gh' ? `submitted: ${r.url}` : `gh could not file it; open this URL to submit it in a browser:\n${r.url}`, { submitted: r.via === 'gh', ...d, ...r });
    },
  },
  check: { usage: '', about: 'Check the data folder (IDs, references, values, cycles). Exits with 3 when there are errors', run: (_a, c) => c.printCheck(runCheck(c.root())) },
  migrate: writeCmd({
    usage: '[--offset +09:00]',
    about: 'Move the data folder to the format of this chiken, and point the first line of chiken.yaml at the schema of this chiken. --offset is the UTC offset for times; it defaults to the local clock',
    flags: ['offset'],
    write: (a) => ({
      op: (e) => { const tx = txOf(e); return migrate(tx, tx.root, { offset: a.flag('offset') }); },
      human: (r) => (r.from === r.to ? (r.changes.length ? [`the format is current (${r.to})`, ...r.changes] : [`the format is current (${r.to}); nothing to move`]) : [`format ${r.from} → ${r.to}`, ...r.changes]).join('\n'),
    }),
  }),
  init: {
    usage: '[<folder>] [--title …] [--written-in ja|en]',
    about: 'Place the data folder scaffold (chiken.yaml, areas.md, empty folders, and AGENTS.md and CLAUDE.md for AI tools). --written-in is the language the data folder is written in (default ja); the screen follows it unless lang is set in chiken.yaml. In an existing data folder, place only what is missing; when AGENTS.md or CLAUDE.md is there without a pointer to chiken agents, add one at the end',
    flags: ['title', 'written-in'],
    max: 1,
    run: (a, c) => {
      const dir = path.resolve(a.args[0] ?? '.');
      const writtenIn = a.flag('written-in') ?? 'ja';
      if (!isLang(writtenIn)) return usage(`--written-in must be one of: ${LANGS.join(', ')}`);
      const r = initRoot(dir, a.flag('title'), writtenIn);
      const lines = [...r.made.map((f) => `  placed: ${f}`), ...r.appended.map((f) => `  appended the pointer to chiken: ${f}`)];
      const data = { dir, created: r.created, files: r.made, appended: r.appended };
      if (!r.created) return c.out(lines.length ? `existing data folder: ${dir}\n${lines.join('\n')}` : `existing data folder: ${dir}\nthe scaffold is complete; nothing to place`, data);
      c.out(`created: ${dir}\n${lines.join('\n')}\nnext, edit the contexts and areas in areas.md and run chiken check`, data);
    },
  },
  build: {
    usage: '[<export name>]',
    about: 'Write the HTML of the exports in chiken.yaml',
    max: 1,
    run: async (a, c) => {
      const b = await buildExports(c.root('write'), a.args[0], c.log);
      if (c.json) c.emit(true, { exports: b });
    },
  },
  release: {
    usage: '[<export name>]',
    about: 'Make the zip of an export with release, next to its HTML (run build first)',
    max: 1,
    run: (a, c) => {
      const zip = releaseZip(c.root('write'), a.args[0], undefined, c.log);
      if (c.json) c.emit(true, { zip });
    },
  },
  serve: {
    usage: '[--view] [--port 5178] [--export <export name>] [--watch]',
    about: 'Open the screen on this machine (127.0.0.1) in edit mode. --view opens it for viewing only. --watch (only when run from a clone of the source) rebuilds the screen when src/ changes and reloads the page',
    flags: ['view', 'port', 'export', 'watch'],
    run: async (a, c) => {
      const port = a.flag('port');
      if (port && !/^\d+$/.test(port)) usage(`--port must be a number: ${port}`);
      const root = c.root(a.has('view') ? 'read' : 'write');
      // Edits from the screen are planned with the same command table as the CLI and run in the same transaction
      await serve(root, { port: Number(port ?? 5178), edit: !a.has('view'), exportName: a.flag('export'), watch: a.has('watch') }, (words) => c.execute(root, [c.plan(words)], {}));
    },
  },
  apply: {
    usage: '<file>',
    about: 'Run the writing commands listed in a file (a JSON array, or NDJSON with one per line) in one transaction (one lock, one check). Each entry is an argument list (["problem", "add", …]) or {"cmd": "link", "args": […], "flags": {…}}. An entry that makes an item can name its ID with "as": "$goal", and later entries use $goal in any argument; it is replaced by the ID made (for action promote, the new approach), so one file can add an item and link to it. The result lists the result of each command (the ID made, for add commands), the same with --dry-run and without (data.results with --json). If one fails, everything is undone. With --dry-run, run them on a copy of the data folder and show what would change',
    max: 1,
    examples: [
      'chiken apply plan.ndjson --dry-run',
      'one line: ["problem", "add", "--name", "…", "--area", "db", "--now", "…", "--origin", "ai"]',
      'or: {"cmd": "link", "flags": {"from": "P01", "to": "P02", "kind": "ease", "reason": "…"}}',
      'naming an ID: {"cmd": "goal add", "flags": {"name": "…", "kind": "keep", "origin": "ai"}, "as": "$goal"} then {"cmd": "action add", "flags": {"name": "…", "goal": "$goal", "kind": "try", "origin": "ai"}}',
    ],
    run: (a, c) => {
      const file = a.arg(0, 'file');
      const entries = readEntries(file);
      if (!entries.length) usage(`${file} has no commands`);
      const plans = planEntries(entries, c);
      const root = c.root(a.has('dry-run') ? 'read' : 'write');
      const x = c.execute(root, plans, { dryRun: a.has('dry-run'), force: a.has('force') });
      const results = x.results.map((r, i) => ({ cmd: plans[i].key, ...(entries[i].as ? { as: entries[i].as } : {}), result: r }));
      const made = results.flatMap((r) => (r.result && typeof r.result === 'object' && 'id' in r.result ? [`  ${r.cmd} → ${String((r.result as { id: unknown }).id)}${'as' in r ? ` (${r.as})` : ''}`, ...overlapLines((r.result as { overlaps?: Overlap[] }).overlaps).map((l) => `  ${l}`)] : []));
      c.report(root, x, [`ran ${entries.length} commands${x.changed ? '' : ' (nothing changed)'}`, ...made].join('\n'), { results, changed: x.changed });
    },
  },

  agents: {
    usage: '[<topic>]',
    about: 'Print the guide for AI tools, for this version. Without a topic, print the overall rules and the list of topics. chiken skill install places the entry skills in AI tools. When the installed entry skills differ from this version, it says to install them again',
    max: 1,
    examples: ['chiken agents', 'chiken agents ingest'],
    run: (a, c) => {
      const topic = a.args[0] ?? 'overview';
      const text = agents.guide(topic);
      const stale = agents.list().filter((t) => t.stale.length);
      const note = stale.map((t) => `\n\n(the entry skills ${t.stale.join(', ')} in ${t.dir} differ from this version; reinstall with chiken skill install --to ${t.to})`).join('');
      c.out(text.replace(/\s*$/, '') + note, { topic, text, topics: agents.topics(), stale: stale.map((t) => ({ to: t.to, names: t.stale })) });
    },
  },
  'skill install': {
    usage: '--to claude|agents',
    about: 'Write the entry skills (chiken-init, chiken-ingest, chiken-cli) where AI tools read them: claude is ~/.claude/skills/ (Claude Code), agents is ~/.agents/skills/ (Codex, GitHub Copilot, Cursor, Gemini CLI and others). Comma-separate for both. The skills are the same for every target; the guide comes from chiken agents. When a skill of the same name without the mark of chiken skill install is there, nothing is written (exists)',
    flags: ['to'],
    examples: ['chiken skill install --to claude', 'chiken skill install --to claude,agents'],
    run: (a, c) => {
      const rs = agents.parseTargets(a.flag('to')).map((t) => agents.install(t));
      c.out(rs.map((r) => [`${r.to}: ${r.dir}`, ...r.written.map((n) => `  wrote ${n}`), ...r.unchanged.map((n) => `  unchanged ${n}`), ...(r.alsoIn.length ? [`  (also installed in ${r.alsoIn.join(', ')}; a tool that reads both may show two entries)`] : [])].join('\n')).join('\n'), rs);
    },
  },
  'skill uninstall': {
    usage: '--to claude|agents',
    about: 'Delete the entry skills that chiken skill install wrote. Skills without its mark are left alone',
    flags: ['to'],
    examples: ['chiken skill uninstall --to claude'],
    run: (a, c) => {
      const rs = agents.parseTargets(a.flag('to')).map((t) => agents.uninstall(t));
      c.out(rs.map((r) => (r.removed.length ? [`${r.to}: deleted from ${r.dir}`, ...r.removed.map((n) => `  ${n}`)].join('\n') : `${r.to}: nothing to delete in ${r.dir}`)).join('\n'), rs);
    },
  },
  'skill ls': {
    usage: '',
    about: 'For each target, show which entry skills are installed and which differ from this version',
    run: (_a, c) => {
      const ts = agents.list();
      c.out(ts.map((t) => `${t.to.padEnd(7)} ${t.installed.length ? t.installed.join(' ') : 'not installed'}${t.stale.length ? ` (outdated: ${t.stale.join(' ')})` : ''}  ${t.dir}`).join('\n'), ts);
    },
  },
};
