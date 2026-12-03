// Format versions of the data folder and migration between them (chiken migrate). ADR-0019
// format in chiken.yaml is the data folder's format version. Missing means 0 (the shape before versions).
// Migration runs one step per version in order. Edits happen in a transaction (transaction.ts); dry-run shows them without writing

import fs from 'node:fs';
import path from 'node:path';
import YAML from 'yaml';
import { catalogOf } from '../../i18n';
import { CURRENT_FORMAT, formatOf } from './format';
import { LAYOUT, mdFiles } from './read';
import type { Tx } from './transaction';
import { editFm, editFmDoc, keyOf, yamlText } from './frontmatter';


export interface MigrateOptions { offset?: string } // UTC offset added to times (+09:00). Defaults to the local clock's offset
interface Step { from: number; to: number; title: string; run: (tx: Tx, root: string, o: MigrateOptions) => string[] }

const STEPS: Step[] = [
  {
    from: 0,
    to: 1,
    title: 'write the format, move share: self to groups: [private], and move org and audience in chiken.yaml to rules and exclude',
    run(tx, root) {
      const done: string[] = [];
      const rel = (f: string) => path.relative(root, f);
      // chiken.yaml (edited as a YAML document to keep comments)
      const cfgFile = path.join(root, LAYOUT.config);
      const doc = YAML.parseDocument(tx.read(cfgFile));
      const org = doc.get('org') as YAML.YAMLMap | undefined;
      if (org) {
        const rules = org.toJSON() as Record<string, unknown>;
        delete rules.title;
        delete rules.subtitle;
        const self = catalogOf(doc.get('lang')).write.selfDrop;
        doc.setIn(['rules', 'team'], { ...rules, drop: [self, ...((rules.drop as string[]) ?? [])] });
        doc.delete('org');
        done.push(`${LAYOUT.config}: moved org to rules.team (added a drop for sentences with "${self}", as the old org audience did)`);
      }
      const exps = doc.get('exports') as YAML.YAMLSeq | undefined;
      for (const e of exps?.items ?? []) {
        const em = e as YAML.YAMLMap;
        const aud = em.get('audience');
        if (aud === undefined) continue;
        em.delete('audience');
        if (aud === 'org') { em.set('exclude', ['private']); em.set('rules', 'team'); }
        done.push(`${LAYOUT.config}: removed audience: ${aud} from export ${em.get('name')}${aud === 'org' ? ' (set exclude: [private] and rules: team)' : ''}`);
      }
      doc.set('format', 1);
      const items = (doc.contents as YAML.YAMLMap).items;
      const fi = items.findIndex((p) => keyOf(p) === 'format');
      if (fi > 0) items.unshift(items.splice(fi, 1)[0]);
      tx.writeRaw(cfgFile, yamlText(doc));
      done.push(`${LAYOUT.config}: wrote format: 1`);
      // share: self → groups: [private]
      const toGroups = (o: Record<string, unknown>) => {
        if (o.share === undefined) return false;
        if (o.share === 'self') o.groups = [...new Set([...((o.groups as string[]) ?? []), 'private'])];
        delete o.share;
        return true;
      };
      for (const f of [...mdFiles(path.join(root, LAYOUT.problems)), ...mdFiles(path.join(root, LAYOUT.actions)), ...mdFiles(path.join(root, LAYOUT.sources))]) {
        const changed = editFm(tx, f, (fm) => {
          let c = toGroups(fm);
          for (const i of (fm.insights as Record<string, unknown>[] | undefined) ?? []) c = toGroups(i) || c;
          return c;
        });
        if (changed) done.push(`${rel(f)}: moved share to groups`);
      }
      return done;
    },
  },
  {
    from: 1,
    to: 2,
    title: 'merge dates and times into at (day, time and date of sources, days of collections) and rename session of problems to found (ADR-0016)',
    run(tx, root, o) {
      const done: string[] = [];
      const rel = (f: string) => path.relative(root, f);
      const pad = (n: number) => String(n).padStart(2, '0');
      if (o.offset && !/^([+-]\d{2}:\d{2}|Z)$/.test(o.offset)) throw new Error(`--offset takes the form +09:00: ${o.offset}`);
      const offsets = new Set<string>();
      // Offset: --offset, or the local clock's offset at that date and time (computed per date so daylight saving time is right)
      const offsetAt = (date: string, time: string) => {
        if (o.offset) return o.offset;
        const m = -new Date(`${date}T${time}:00`).getTimezoneOffset();
        return `${m >= 0 ? '+' : '-'}${pad(Math.floor(Math.abs(m) / 60))}:${pad(Math.abs(m) % 60)}`;
      };
      const cfgFile = path.join(root, LAYOUT.config);
      const doc = YAML.parseDocument(tx.read(cfgFile));
      doc.set('format', 2);
      tx.writeRaw(cfgFile, yamlText(doc));
      done.push(`${LAYOUT.config}: wrote format: 2`);
      // Collections: days (day number → date) become dates. Read first, since migrating sources uses them
      const days = new Map<string, Record<string, string>>();
      const index = mdFiles(path.join(root, LAYOUT.sources)).filter((f) => path.basename(f) === '_index.md');
      for (const f of index) {
        editFm(tx, f, (fm) => {
          const d = fm.days as Record<string, unknown> | undefined;
          const ds = (fm.dates as unknown[] | undefined)?.map(String);
          if (d) days.set(path.dirname(f), Object.fromEntries(Object.entries(d).map(([k, v]) => [k, String(v)])));
          else if (ds) days.set(path.dirname(f), Object.fromEntries(ds.map((x, i) => [String(i + 1), x])));
          if (!d) return false;
          fm.dates = [...new Set([...(ds ?? []), ...Object.values(d).map(String)])].sort();
          delete fm.days;
          done.push(`${rel(f)}: merged days into dates`);
          return true;
        });
      }
      // Sources: day, time, date → at
      for (const f of mdFiles(path.join(root, LAYOUT.sources)).filter((x) => path.basename(x) !== '_index.md')) {
        editFm(tx, f, (fm) => {
          if (!fm.id || (fm.day === undefined && fm.time === undefined && fm.date === undefined)) return false;
          if (fm.at !== undefined) return false;
          const dir = [...days.keys()].find((d) => f.startsWith(d + path.sep));
          const date = fm.day !== undefined && dir ? days.get(dir)![String(fm.day)] : fm.date !== undefined ? String(fm.date) : undefined;
          const tm = fm.time !== undefined ? /^(\d{1,2}):(\d{2})$/.exec(String(fm.time)) : null;
          if (!date || (fm.time !== undefined && !tm)) {
            done.push(`${rel(f)}: could not move the date (day: ${fm.day ?? 'none'}, time: ${fm.time ?? 'none'}, date: ${fm.date ?? 'none'}); write at by hand`);
            return false;
          }
          const hhmm = tm ? `${pad(Number(tm[1]))}:${tm[2]}` : undefined;
          const off = hhmm ? offsetAt(date, hhmm) : undefined;
          if (off) offsets.add(off);
          fm.at = hhmm ? `${date}T${hhmm}${off}` : date;
          delete fm.day;
          delete fm.time;
          delete fm.date;
          done.push(`${rel(f)}: at: ${fm.at}`);
          return true;
        });
      }
      // Problems: session (the session where it was noticed) → found (the source where it was noticed). A session's ID is the same as its source's ID
      for (const f of mdFiles(path.join(root, LAYOUT.problems))) {
        editFm(tx, f, (fm) => {
          if (fm.session === undefined) return false;
          fm.found = fm.session;
          delete fm.session;
          done.push(`${rel(f)}: renamed session to found`);
          return true;
        });
      }
      if (offsets.size) done.splice(1, 0, `time zone offset added to times: ${[...offsets].join(', ')} (${o.offset ? 'from --offset' : 'from the local clock; if wrong, pass --offset +09:00 or similar'})`);
      return done;
    },
  },
  {
    from: 2,
    to: 3,
    title: 'name fields with the English canonical words: split sections into problem and action (check → verify, done → until, reason → why), rename taken_at to takenAt, and move notes into impression insights (ADR-0027)',
    run(tx, root) {
      const done: string[] = [];
      const rel = (f: string) => path.relative(root, f);
      const cfgFile = path.join(root, LAYOUT.config);
      const doc = YAML.parseDocument(tx.read(cfgFile));
      doc.set('format', 3);
      // sections: split the problem and action headings by kind. Action keys: check → verify, done → until, reason → why
      const old = doc.get('sections') as YAML.YAMLMap | undefined;
      if (old && YAML.isMap(old) && !old.has('problem') && !old.has('action')) {
        const flat = old.toJSON() as Record<string, string>;
        const pick = (m: Record<string, string>) => Object.fromEntries(Object.entries(m).filter(([k]) => flat[k] !== undefined).map(([k, to]) => [to, flat[k]]));
        const problem = pick({ now: 'now', concern: 'concern', own: 'own', why: 'why' });
        const action = pick({ check: 'verify', done: 'until', reason: 'why', steps: 'steps' });
        const unknown = Object.keys(flat).filter((k) => !['now', 'concern', 'own', 'why', 'check', 'done', 'reason', 'steps'].includes(k));
        doc.set('sections', { ...(Object.keys(problem).length ? { problem } : {}), ...(Object.keys(action).length ? { action } : {}), ...Object.fromEntries(unknown.map((k) => [k, flat[k]])) });
        done.push(`${LAYOUT.config}: split sections into problem and action${unknown.length ? ` (left unknown keys as they were: ${unknown.join(', ')})` : ''}`);
      }
      tx.writeRaw(cfgFile, yamlText(doc));
      done.push(`${LAYOUT.config}: wrote format: 3`);
      for (const f of mdFiles(path.join(root, LAYOUT.sources)).filter((x) => path.basename(x) !== '_index.md')) {
        // taken_at → takenAt
        if (editFm(tx, f, (fm) => {
          if (!fm.id || fm.taken_at === undefined) return false;
          if (fm.takenAt === undefined) fm.takenAt = fm.taken_at;
          delete fm.taken_at;
          return true;
        })) done.push(`${rel(f)}: renamed taken_at to takenAt`);
        // notes (impressions) → impression insights (kind: impression, author: self), appended with the next numbers
        editFmDoc(tx, f, (d) => {
          const notes = d.get('notes');
          if (notes === undefined) return false;
          const texts = (YAML.isSeq(notes) ? (notes.toJSON() as unknown[]) : [d.toJS().notes]).map((x) => String(x ?? '').trim()).filter(Boolean);
          d.delete('notes');
          if (texts.length) {
            let list = d.get('insights');
            if (!YAML.isSeq(list)) { list = d.createNode([]); d.set('insights', list); }
            const seq = list as YAML.YAMLSeq;
            let n = Math.max(0, ...(seq.toJSON() as { n?: unknown }[]).map((x) => Number(x?.n)).filter((x) => Number.isInteger(x)));
            // If the existing insights are written inline, write the new ones the same way
            const flow = seq.items.length > 0 && YAML.isMap(seq.items[0]) && !!(seq.items[0] as YAML.YAMLMap).flow;
            for (const text of texts) {
              const node = d.createNode({ n: ++n, text, kind: 'impression', author: 'self' }) as YAML.YAMLMap;
              node.flow = flow;
              seq.add(node);
            }
          }
          done.push(`${rel(f)}: moved ${texts.length} notes to impression insights (author: self)`);
          return true;
        });
      }
      return done;
    },
  },
  {
    from: 3,
    to: 4,
    title: 'add the Goal and Approach levels, sizes and milestones (all optional), and make the problem status open or resolved: parked becomes open (ADR-0029)',
    run(tx, root) {
      const done: string[] = [];
      const rel = (f: string) => path.relative(root, f);
      const cfgFile = path.join(root, LAYOUT.config);
      const doc = YAML.parseDocument(tx.read(cfgFile));
      doc.set('format', 4);
      tx.writeRaw(cfgFile, yamlText(doc));
      done.push(`${LAYOUT.config}: wrote format: 4`);
      // Parked problems become open (not written) problems not tied to any goal
      for (const f of mdFiles(path.join(root, LAYOUT.problems))) {
        if (editFm(tx, f, (fm) => {
          if (fm.status !== 'parked') return false;
          delete fm.status;
          return true;
        })) done.push(`${rel(f)}: status parked → open (a problem not bound to any goal is one you are not working on now)`);
      }
      return done;
    },
  },
  {
    from: 4,
    to: 5,
    title: 'make insight links one kind that can point at any level with an optional reason: rename the problems of insights to to, and move the basis of approaches and actions to the to of the insights they list (ADR-0034)',
    run(tx, root) {
      const done: string[] = [];
      const rel = (f: string) => path.relative(root, f);
      const cfgFile = path.join(root, LAYOUT.config);
      const doc = YAML.parseDocument(tx.read(cfgFile));
      doc.set('format', 5);
      tx.writeRaw(cfgFile, yamlText(doc));
      done.push(`${LAYOUT.config}: wrote format: 5`);
      // Remove basis from approaches and actions, collecting the targets per insight they point to
      const adds = new Map<string, string[]>();
      for (const f of [...mdFiles(path.join(root, LAYOUT.approaches)), ...mdFiles(path.join(root, LAYOUT.actions))]) {
        let moved: string[] = [];
        if (editFm(tx, f, (fm) => {
          if (fm.basis === undefined) return false;
          moved = (Array.isArray(fm.basis) ? fm.basis : [fm.basis]).map(String);
          for (const ref of moved) (adds.get(ref) ?? adds.set(ref, []).get(ref)!).push(String(fm.id));
          delete fm.basis;
          return true;
        })) done.push(`${rel(f)}: moved basis (${moved.join(', ') || 'none'}) to the to of those insights`);
      }
      // Source notes: rename the insights' problems to to, and add the collected targets
      const used = new Set<string>();
      for (const f of mdFiles(path.join(root, LAYOUT.sources))) {
        editFmDoc(tx, f, (d) => {
          const sid = d.get('id');
          const list = d.get('insights');
          if (sid === undefined || !YAML.isSeq(list)) return false;
          let changed = false;
          let renamed = 0;
          let added = 0;
          for (const item of list.items) {
            if (!YAML.isMap(item)) continue;
            const pair = item.items.find((p) => keyOf(p) === 'problems');
            if (pair) { (pair.key as YAML.Scalar).value = 'to'; renamed++; changed = true; }
            const ref = `${String(sid)}#${String(item.get('n'))}`;
            const extra = adds.get(ref);
            if (!extra) continue;
            used.add(ref);
            let to = item.get('to');
            if (!YAML.isSeq(to)) { to = d.createNode([]); (to as YAML.YAMLSeq).flow = true; item.set('to', to); }
            const seq = to as YAML.YAMLSeq;
            const have = new Set((seq.toJSON() as unknown[]).map((x) => String(typeof x === 'object' && x ? (x as { id?: unknown }).id : x)));
            for (const t of extra) if (!have.has(t)) { seq.add(t); have.add(t); added++; }
            changed = true;
          }
          if (changed) done.push(`${rel(f)}: ${renamed ? `renamed problems to to in ${renamed} insights` : ''}${renamed && added ? ', ' : ''}${added ? `added ${added} links moved from basis` : ''}`);
          return changed;
        });
      }
      for (const [ref, targets] of adds) if (!used.has(ref)) done.push(`basis of ${targets.join(', ')} listed a missing insight ${ref}; dropped`);
      return done;
    },
  },
  {
    from: 5,
    to: 6,
    title: 'drop up and down from priority.md: the screen now works out what comes before and after from the problem links (ADR-0035)',
    run(tx, root) {
      const done: string[] = [];
      const cfgFile = path.join(root, LAYOUT.config);
      const doc = YAML.parseDocument(tx.read(cfgFile));
      doc.set('format', 6);
      tx.writeRaw(cfgFile, yamlText(doc));
      done.push(`${LAYOUT.config}: wrote format: 6`);
      const prio = path.join(root, LAYOUT.priority);
      let gone: string[] = [];
      if (fs.existsSync(prio) && editFm(tx, prio, (fm) => {
        gone = ['up', 'down'].filter((k) => fm[k] !== undefined).map((k) => `${k}: [${(Array.isArray(fm[k]) ? fm[k] : [fm[k]]).join(', ')}]`);
        if (!gone.length) return false;
        delete fm.up;
        delete fm.down;
        return true;
      })) done.push(`${LAYOUT.priority}: dropped ${gone.join(' and ')}`);
      return done;
    },
  },
  {
    from: 6,
    to: 7,
    title: 'a reason of an insight link can carry by: ai, marking a reason written by AI (ADR-0038), and a problem can be archived (ADR-0039); nothing to move',
    run(tx, root) {
      const cfgFile = path.join(root, LAYOUT.config);
      const doc = YAML.parseDocument(tx.read(cfgFile));
      doc.set('format', 7);
      tx.writeRaw(cfgFile, yamlText(doc));
      return [`${LAYOUT.config}: wrote format: 7`];
    },
  },
  {
    from: 7,
    to: 8,
    title: 'rename the default goal headings (ADR-0049): rewrite the goal headings that use the old default words of the lang of the data folder, unless sections.goal in chiken.yaml sets them',
    run(tx, root) {
      const done: string[] = [];
      const rel = (f: string) => path.relative(root, f);
      const cfgFile = path.join(root, LAYOUT.config);
      const doc = YAML.parseDocument(tx.read(cfgFile));
      const config = doc.toJS() as { lang?: unknown; sections?: { goal?: Record<string, unknown> } };
      doc.set('format', 8);
      tx.writeRaw(cfgFile, yamlText(doc));
      done.push(`${LAYOUT.config}: wrote format: 8`);
      const c = catalogOf(config.lang);
      const set = config.sections?.goal ?? {};
      const renames = (['state', 'unknown'] as const)
        .filter((k) => set[k] === undefined && c.goalSectionsBefore8[k] !== c.sections.goal[k])
        .map((k) => ({ from: c.goalSectionsBefore8[k], to: c.sections.goal[k] }));
      if (!renames.length) return done;
      const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      for (const f of mdFiles(path.join(root, LAYOUT.goals))) {
        const before = tx.read(f);
        let after = before;
        const hit: string[] = [];
        for (const r of renames) {
          // Only the heading line changes; a trailing comment (<!-- state -->) stays
          const re = new RegExp(`^## ${esc(r.from)}([ \\t]*(?:<!--.*?-->)?[ \\t\\r]*)$`, 'gm');
          if (!re.test(after)) continue;
          hit.push(`${r.from} → ${r.to}`);
          after = after.replace(re, `## ${r.to}$1`);
        }
        if (after === before) continue;
        tx.writeRaw(f, after);
        done.push(`${rel(f)}: renamed the headings ${hit.join(', ')}`);
      }
      return done;
    },
  },
];

export function migrate(tx: Tx, root: string, o: MigrateOptions = {}): { from: number; to: number; changes: string[] } {
  const from = formatOf(YAML.parse(fs.readFileSync(path.join(root, LAYOUT.config), 'utf8')));
  if (from > CURRENT_FORMAT) throw new Error(`this data folder has format ${from}, newer than this chiken reads (format ${CURRENT_FORMAT}); upgrade chiken`);
  const changes: string[] = [];
  let v = from;
  for (const s of STEPS) if (s.from === v) { changes.push(`# ${s.from} → ${s.to}: ${s.title}`, ...s.run(tx, root, o)); v = s.to; }
  return { from, to: v, changes };
}
