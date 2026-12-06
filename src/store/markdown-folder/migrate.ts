// Format versions of the data folder and migration between them (chiken migrate). ADR-0019
// format in chiken.yaml is the data folder's format version. Missing means 0 (the shape before versions).
// Migration runs one step per version in order. Edits happen in a transaction (transaction.ts); dry-run shows them without writing

import fs from 'node:fs';
import path from 'node:path';
import YAML from 'yaml';
import { catalogOf, migrateWordsOf } from '../../i18n';
import { asBullets, findSection, hasHeading, renameHeading } from '../markdown-body';
import { CURRENT_FORMAT, formatOf, tooNew } from './format';
import { LAYOUT, headingsOf, mdFiles } from './read';
import type { Tx } from './transaction';
import { editFm, editFmDoc, keyOf, newMd, parseMd, yamlText } from './frontmatter';
import { insertConfigKey, lastIdsNode, safeName } from './folder-edit';
import { ID_PATTERNS, numberOf, type NoteKind } from '../../domain/ids';
import { localDate } from '../../domain/levels';
import { withSchemaLine } from './schema-line';
import { PACKAGE } from '../../runtime/paths';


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
        const self = migrateWordsOf(doc.get('lang')).selfDrop;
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
      const w = migrateWordsOf(config.lang);
      const set = config.sections?.goal ?? {};
      // Format 8 still had the uncertainties of a goal; their heading word is kept with the words of migrate for this step and the next
      const now8 = { state: c.sections.goal.state, unknown: w.goalUnknownBefore9 };
      const renames = (['state', 'unknown'] as const)
        .filter((k) => set[k] === undefined && w.goalSectionsBefore8[k] !== now8[k])
        .map((k) => ({ from: w.goalSectionsBefore8[k], to: now8[k] }));
      if (!renames.length) return done;
      for (const f of mdFiles(path.join(root, LAYOUT.goals))) {
        const before = tx.read(f);
        let after = before;
        const hit: string[] = [];
        for (const r of renames) {
          // Only the heading line changes; a trailing comment (<!-- state -->) stays
          const next = renameHeading(after, r.from, r.to, true);
          if (next === after) continue;
          hit.push(`${r.from} → ${r.to}`);
          after = next;
        }
        if (after === before) continue;
        tx.writeRaw(f, after);
        done.push(`${rel(f)}: renamed the headings ${hit.join(', ')}`);
      }
      return done;
    },
  },
  {
    from: 8,
    to: 9,
    title: 'hold forks as questions (ADR-0053): turn each group of either-one (alt) links into an open question with the linked items as its options, and each uncertainty of a goal into an open question under the goal',
    run(tx, root) {
      const done: string[] = [];
      const rel = (f: string) => path.relative(root, f);
      const cfgFile = path.join(root, LAYOUT.config);
      const doc = YAML.parseDocument(tx.read(cfgFile));
      const config = doc.toJS() as { lang?: unknown; sections?: { goal?: Record<string, unknown> } };
      const c = catalogOf(config.lang);
      const word = String(config.sections?.goal?.unknown ?? migrateWordsOf(config.lang).goalUnknownBefore9);
      doc.set('format', 9);
      // The uncertainties heading is gone, so its word in sections goes too (with the maps left empty)
      if (config.sections?.goal?.unknown !== undefined) {
        doc.deleteIn(['sections', 'goal', 'unknown']);
        if (!Object.keys((doc.getIn(['sections', 'goal']) as YAML.YAMLMap).toJSON()).length) doc.deleteIn(['sections', 'goal']);
        if (!Object.keys((doc.get('sections') as YAML.YAMLMap).toJSON()).length) doc.delete('sections');
        done.push(`${LAYOUT.config}: removed sections.goal.unknown`);
      }
      tx.writeRaw(cfgFile, yamlText(doc));
      done.push(`${LAYOUT.config}: wrote format: 9`);
      const qDir = path.join(root, LAYOUT.questions);
      const taken = mdFiles(qDir).map((f) => Number(/^Q(\d+)/.exec(path.basename(f))?.[1] ?? 0));
      let next = Math.max(0, ...taken);
      const updated = localDate();
      const addQuestion = (fm: Record<string, unknown>, name: string, criteria?: string[]) => {
        const id = `Q${String(++next).padStart(2, '0')}`;
        const file = path.join(qDir, `${id} ${safeName(name)}.md`);
        const crit = criteria?.length ? `\n## ${c.sections.question.criteria}\n\n${asBullets(criteria)}\n` : '';
        tx.writeRaw(file, newMd({ id, ...fm, updated }, `# ${name}\n${crit}`));
        return { id, file };
      };
      // Uncertainties of goals: one question per list item, or one for the whole text when it is not a list. The words are kept as they are
      const join = c.lang === 'ja' ? '' : ' ';
      for (const f of mdFiles(path.join(root, LAYOUT.goals)).sort()) {
        const raw = tx.read(f);
        const { fm, body } = parseMd(raw, f);
        const m = findSection(body, word);
        if (!m) continue;
        const text = m.text.replace(/<!--[\s\S]*?-->/g, '').trim();
        const items: string[] = [];
        if (/^- /m.test(text)) {
          for (const line of text.split('\n')) {
            if (line.startsWith('- ')) items.push(line.slice(2).trim());
            else if (line.trim() && items.length) items[items.length - 1] += join + line.trim();
          }
        } else if (text) items.push(text.split('\n').map((l) => l.trim()).filter(Boolean).join(join));
        const made = items.map((name) => addQuestion({ origin: fm.origin ?? 'ai', goal: fm.id, ...(Array.isArray(fm.groups) ? { groups: fm.groups } : {}) }, name).id);
        tx.writeRaw(f, raw.replace(m.whole, '').replace(/\n{3,}/g, '\n\n').replace(/\n+$/, '\n'));
        done.push(`${rel(f)}: moved the "${word}" section into questions ${made.join(', ') || '(it was empty)'}`);
      }
      // Either-one links: linked items form groups (A–B and B–C make one), and each group becomes a question with all of them as options
      type Item = { id: string; file: string; parent?: string; needs: { id: string; kind: string; reason: string }[] };
      const items = new Map<string, Item>();
      for (const [dir, parentOf] of [[LAYOUT.approaches, (fm: Record<string, unknown>) => fm.problem], [LAYOUT.actions, (fm: Record<string, unknown>) => fm.approach ?? fm.problem ?? fm.goal]] as const) {
        for (const f of mdFiles(path.join(root, dir)).sort()) {
          const { fm } = parseMd(tx.read(f), f);
          items.set(String(fm.id), { id: String(fm.id), file: f, parent: parentOf(fm) === undefined ? undefined : String(parentOf(fm)), needs: Array.isArray(fm.needs) ? fm.needs as Item['needs'] : [] });
        }
      }
      const up = new Map<string, string>();
      const find = (x: string): string => { const p = up.get(x) ?? x; if (p === x) return x; const r = find(p); up.set(x, r); return r; };
      const links: { from: string; to: string; reason: string }[] = [];
      for (const it of items.values()) for (const l of it.needs) if (l.kind === 'alt') { links.push({ from: String(l.id), to: it.id, reason: String(l.reason ?? '') }); up.set(find(String(l.id)), find(it.id)); }
      const groups = new Map<string, typeof links>();
      for (const l of links) { const k = find(l.to); groups.set(k, [...(groups.get(k) ?? []), l]); }
      const field = (id: string) => (/^G\d/.test(id) ? 'goal' : /^AP\d/.test(id) ? 'approach' : 'problem');
      for (const ls of groups.values()) {
        const members = [...new Set(ls.flatMap((l) => [l.to, l.from]))];
        const parents = new Set(members.map((x) => items.get(x)?.parent));
        // The shared parent, else the parent of the item that held the first link (the others show up as options outside its tree)
        const parent = parents.size === 1 && [...parents][0] ? [...parents][0]! : items.get(ls[0].to)?.parent;
        const reasons = [...new Set(ls.map((l) => l.reason).filter(Boolean))];
        const name = reasons[0] || members.join(' / ');
        const q = addQuestion({ origin: 'ai', ...(parent ? { [field(parent)]: parent } : {}) }, name, reasons.slice(1));
        for (const x of members) {
          const it = items.get(x);
          if (!it) continue;
          // Edited as a YAML document so the other links keep their style. option goes before updated, where the CLI puts fields
          editFmDoc(tx, it.file, (doc) => {
            const needs = doc.get('needs');
            if (YAML.isSeq(needs)) {
              needs.items = needs.items.filter((n) => !(YAML.isMap(n) && n.get('kind') === 'alt'));
              if (!needs.items.length) doc.delete('needs');
            }
            const items = (doc.contents as YAML.YAMLMap).items;
            const at = items.findIndex((p) => String(keyOf(p)) === 'updated');
            const pair = doc.createPair('option', q.id);
            if (at >= 0) items.splice(at, 0, pair); else items.push(pair);
          });
        }
        done.push(`${rel(q.file)}: made question ${q.id} from either-one links between ${members.join(', ')}${parent ? ` under ${parent}` : ''}`);
      }
      return done;
    },
  },
  {
    from: 9,
    to: 10,
    title: 'split the language of the data from the language of the screen (ADR-0056): rename lang in chiken.yaml to writtenIn. The screen follows writtenIn when lang is not set, so it looks the same',
    run(tx, root) {
      const cfgFile = path.join(root, LAYOUT.config);
      const doc = YAML.parseDocument(tx.read(cfgFile));
      const done: string[] = [];
      const pair = (doc.contents as YAML.YAMLMap).items.find((p) => keyOf(p) === 'lang');
      if (pair) {
        // Renamed in place, so its position and comments stay
        pair.key = YAML.isScalar(pair.key) ? Object.assign(pair.key, { value: 'writtenIn' }) : doc.createNode('writtenIn');
        done.push(`${LAYOUT.config}: renamed lang: ${String(doc.get('writtenIn'))} to writtenIn`);
      }
      doc.set('format', 10);
      tx.writeRaw(cfgFile, yamlText(doc));
      return [...done, `${LAYOUT.config}: wrote format: 10`];
    },
  },
  {
    from: 10,
    to: 11,
    title: 'split what an export shows from how it is checked (ADR-0060): rename rules to checks, and move the texts kept in rules next to the texts they stand in for (lead to each export, areaSum to sumFor in areas.md, priorityText to for in priority.md)',
    run(tx, root) {
      const cfgFile = path.join(root, LAYOUT.config);
      const doc = YAML.parseDocument(tx.read(cfgFile));
      const done: string[] = [];
      const top = doc.contents as YAML.YAMLMap;
      const rename = (p: YAML.Pair, to: string) => { p.key = YAML.isScalar(p.key) ? Object.assign(p.key, { value: to }) : doc.createNode(to); };
      // Pulls the texts out of each named rule set; what is left are the checks (replace, drop, forbid)
      const texts = new Map<string, { lead?: string; areaSum?: Record<string, string>; priorityText?: string[] }>();
      const rulesPair = top.items.find((p) => keyOf(p) === 'rules');
      if (rulesPair) {
        rename(rulesPair, 'checks');
        done.push(`${LAYOUT.config}: renamed rules to checks`);
        if (YAML.isMap(rulesPair.value)) for (const named of rulesPair.value.items) {
          if (!YAML.isMap(named.value)) continue;
          const n = String(keyOf(named));
          const pick = (k: string) => { const v = (named.value as YAML.YAMLMap).get(k, true); (named.value as YAML.YAMLMap).delete(k); return YAML.isNode(v) ? v.toJSON() : v; };
          texts.set(n, { lead: pick('lead') as string | undefined, areaSum: pick('areaSum') as Record<string, string> | undefined, priorityText: pick('priorityText') as string[] | undefined });
        }
      }
      // An export points to its checks with checks:, and holds its own lead (the description on its home)
      const pointed = new Set<string>();
      const exps = top.get('exports');
      if (YAML.isSeq(exps)) for (const em of exps.items) {
        if (!YAML.isMap(em)) continue;
        const p = em.items.find((x) => keyOf(x) === 'rules');
        if (!p) continue;
        rename(p, 'checks');
        const n = String(em.get('checks'));
        pointed.add(n);
        const lead = texts.get(n)?.lead;
        let note = '';
        if (lead !== undefined && !em.has('lead')) {
          // Next to title and subtitle, the other texts of its home
          const after = Math.max(em.items.findIndex((x) => keyOf(x) === 'title'), em.items.findIndex((x) => keyOf(x) === 'subtitle'));
          em.items.splice(after < 0 ? em.items.length : after + 1, 0, doc.createPair('lead', lead));
          note = ` and moved lead of rules ${n} to it`;
        }
        done.push(`${LAYOUT.config}: export ${String(em.get('name'))}: renamed rules: ${n} to checks: ${n}${note}`);
      }
      for (const [n, t] of texts) if (t.lead !== undefined && !pointed.has(n)) done.push(`${LAYOUT.config}: dropped lead of rules ${n}, as no export pointed to it: ${t.lead}`);
      doc.set('format', 11);
      tx.writeRaw(cfgFile, yamlText(doc));
      done.push(`${LAYOUT.config}: wrote format: 11`);
      // The descriptions of areas for a name, next to sum
      const areaSums = [...texts].filter(([, t]) => t.areaSum && Object.keys(t.areaSum).length);
      const areasFile = path.join(root, LAYOUT.areas);
      if (areaSums.length && fs.existsSync(areasFile)) {
        const left = new Set(areaSums.flatMap(([n, t]) => Object.keys(t.areaSum!).map((id) => `${n}\u0000${id}`)));
        editFmDoc(tx, areasFile, (ad) => {
          const seq = ad.get('areas');
          if (!YAML.isSeq(seq)) return false;
          for (const a of seq.items) {
            if (!YAML.isMap(a)) continue;
            const id = String(a.get('id'));
            const mine = areaSums.filter(([, t]) => t.areaSum![id] !== undefined);
            if (!mine.length) continue;
            const prev = (YAML.isMap(a.get('sumFor')) ? (a.get('sumFor') as YAML.YAMLMap).toJSON() : {}) as Record<string, string>;
            const next = { ...prev, ...Object.fromEntries(mine.map(([n, t]) => [n, t.areaSum![id]])) };
            if (a.has('sumFor')) a.set('sumFor', ad.createNode(next));
            else { const at = a.items.findIndex((x) => keyOf(x) === 'sum'); a.items.splice(at < 0 ? a.items.length : at + 1, 0, ad.createPair('sumFor', next)); }
            for (const [n] of mine) { left.delete(`${n}\u0000${id}`); done.push(`${LAYOUT.areas}: area ${id}: moved areaSum of rules ${n} to sumFor.${n}`); }
          }
          return true;
        });
        for (const k of left) { const [n, id] = k.split('\u0000'); done.push(`${LAYOUT.config}: dropped areaSum of rules ${n} for ${id}, as areas.md has no such area: ${texts.get(n)!.areaSum![id]}`); }
      }
      // The view of where to start for a name, next to text
      const prioTexts = [...texts].filter(([, t]) => t.priorityText);
      const prioFile = path.join(root, LAYOUT.priority);
      if (prioTexts.length && fs.existsSync(prioFile)) {
        editFmDoc(tx, prioFile, (pd) => {
          const prev = (YAML.isMap(pd.get('for')) ? (pd.get('for') as YAML.YAMLMap).toJSON() : {}) as Record<string, string[]>;
          pd.set('for', pd.createNode({ ...prev, ...Object.fromEntries(prioTexts.map(([n, t]) => [n, t.priorityText!])) }));
        });
        for (const [n, t] of prioTexts) done.push(`${LAYOUT.priority}: moved priorityText of rules ${n} to for.${n} (${t.priorityText!.length} lines)`);
      } else for (const [n] of prioTexts) done.push(`${LAYOUT.config}: dropped priorityText of rules ${n}, as there is no ${LAYOUT.priority} (it was not shown)`);
      return done;
    },
  },
  {
    from: 11,
    to: 12,
    title: 'let actions hold the tickets of another tool they stand for (ADR-0069): tickets in the frontmatter of actions and in chiken.yaml. Nothing to move; only the format goes up, so that an older chiken does not drop them unseen',
    run(tx, root) {
      const cfgFile = path.join(root, LAYOUT.config);
      const doc = YAML.parseDocument(tx.read(cfgFile));
      doc.set('format', 12);
      tx.writeRaw(cfgFile, yamlText(doc));
      return [`${LAYOUT.config}: wrote format: 12`];
    },
  },
  {
    from: 12,
    to: 13,
    title: 'read a milestone with what it returns, what it keeps back and whose hands do the work (ADR-0071): cost of problems, reserve and draft of milestones, hand of actions. Nothing to move; only the format goes up, so that an older chiken does not read a draft as decided or team work as the user\'s',
    run(tx, root) {
      const cfgFile = path.join(root, LAYOUT.config);
      const doc = YAML.parseDocument(tx.read(cfgFile));
      doc.set('format', 13);
      tx.writeRaw(cfgFile, yamlText(doc));
      return [`${LAYOUT.config}: wrote format: 13`];
    },
  },
  {
    from: 13,
    to: 14,
    title: 'read a milestone in two rows (ADR-0073: teamCapacity and reserveNote of milestones, outsideCost and risk of problems, due of actions) and drop what no decision uses (ADR-0074): move hours of actions into their body as a line, and remove idea and doing from goals (a goal without status is open). priority.md is no longer read; it is left for you to delete',
    run(tx, root) {
      const done: string[] = [];
      const rel = (f: string) => path.relative(root, f);
      const cfgFile = path.join(root, LAYOUT.config);
      const doc = YAML.parseDocument(tx.read(cfgFile));
      const config = doc.toJS() as { writtenIn?: unknown; lang?: unknown };
      const w = migrateWordsOf(config.writtenIn ?? config.lang);
      doc.set('format', 14);
      tx.writeRaw(cfgFile, yamlText(doc));
      done.push(`${LAYOUT.config}: wrote format: 14`);
      for (const f of mdFiles(path.join(root, LAYOUT.actions))) {
        const h = parseMd(tx.read(f), f).fm.hours;
        if (h === undefined) continue;
        editFm(tx, f, (x) => { delete x.hours; }, { body: (b) => `${b.replace(/\s*$/, '')}\n\n${w.hoursSpent(Number(h))}\n` });
        done.push(`${rel(f)}: moved hours: ${h} into the body`);
      }
      for (const f of mdFiles(path.join(root, LAYOUT.goals))) {
        let was: unknown;
        if (editFm(tx, f, (fm) => {
          if (fm.status !== 'idea' && fm.status !== 'doing') return false;
          was = fm.status;
          delete fm.status;
          return true;
        })) done.push(`${rel(f)}: removed status: ${was} (an open goal has no status; whether it is worked on now is read from the current milestone)`);
      }
      if (fs.existsSync(path.join(root, LAYOUT.priority))) done.push(`${LAYOUT.priority}: no longer read (kept; delete it when you no longer need it)`);
      return done;
    },
  },
  {
    from: 14,
    to: 15,
    title: 'drop the hands of actions and the team room of milestones (ADR-0076): chiken counts the user\'s hands only. An action with hand: team becomes the user\'s own, kept as it is otherwise, and teamCapacity is removed from milestones. What the team\'s actions add to the capacity is reported by the check (over_capacity)',
    run(tx, root) {
      const done: string[] = [];
      const rel = (f: string) => path.relative(root, f);
      const cfgFile = path.join(root, LAYOUT.config);
      const doc = YAML.parseDocument(tx.read(cfgFile));
      doc.set('format', 15);
      const ms = doc.get('milestones');
      if (YAML.isSeq(ms)) for (const x of ms.items) if (YAML.isMap(x) && x.has('teamCapacity')) { done.push(`${LAYOUT.config}: removed teamCapacity: ${JSON.stringify(x.toJSON().teamCapacity)} from milestone ${String(x.get('id'))}`); x.delete('teamCapacity'); }
      tx.writeRaw(cfgFile, yamlText(doc));
      done.unshift(`${LAYOUT.config}: wrote format: 15`);
      for (const f of mdFiles(path.join(root, LAYOUT.actions))) {
        let was: unknown;
        if (editFm(tx, f, (fm) => { if (fm.hand === undefined) return false; was = fm.hand; delete fm.hand; return true; })) done.push(`${rel(f)}: removed hand: ${String(was)}${was === 'team' ? ' (now your own action)' : ''}`);
      }
      return done;
    },
  },
  {
    from: 15,
    to: 16,
    title: 'let problems, approaches and actions keep where they came from (ADR-0084): lineage, written by problem split and merge, action split, fold and promote. Nothing to move; only the format goes up, so that an older chiken does not stop on the new field',
    run(tx, root) {
      const cfgFile = path.join(root, LAYOUT.config);
      const doc = YAML.parseDocument(tx.read(cfgFile));
      doc.set('format', 16);
      tx.writeRaw(cfgFile, yamlText(doc));
      return [`${LAYOUT.config}: wrote format: 16`];
    },
  },
  {
    from: 16,
    to: 17,
    title: 'let goals and approaches hold end conditions and actions and approaches say which they move (ADR-0085): the "done when" section of goals and approaches, serves of actions and approaches. The content of an action takes the heading of its kind (ADR-0086): on change actions, the heading of what to verify becomes the heading of what to change; the text under it is kept',
    run(tx, root) {
      const done: string[] = [];
      const rel = (f: string) => path.relative(root, f);
      const cfgFile = path.join(root, LAYOUT.config);
      const doc = YAML.parseDocument(tx.read(cfgFile));
      doc.set('format', 17);
      tx.writeRaw(cfgFile, yamlText(doc));
      done.push(`${LAYOUT.config}: wrote format: 17`);
      const H = headingsOf(doc.toJS() as Parameters<typeof headingsOf>[0]).action;
      for (const f of mdFiles(path.join(root, LAYOUT.actions))) {
        const { fm, body } = parseMd(tx.read(f), f);
        if (fm.kind !== 'change' || H.verify === H.change) continue;
        if (!hasHeading(body, H.verify) || hasHeading(body, H.change)) continue;
        editFm(tx, f, () => false, { body: (b) => renameHeading(b, H.verify, H.change) });
        done.push(`${rel(f)}: renamed the heading "${H.verify}" to "${H.change}" (a change action)`);
      }
      return done;
    },
  },
  {
    from: 17,
    to: 18,
    title: 'call the "done when" heading of goals, approaches and actions by the word the user uses (ADR-0089): in a data folder written in Japanese, rewrite the old default word of the heading to the new one, unless sections.<kind>.until in chiken.yaml sets it. A folder written in English changes only its format',
    run(tx, root) {
      const done: string[] = [];
      const rel = (f: string) => path.relative(root, f);
      const cfgFile = path.join(root, LAYOUT.config);
      const doc = YAML.parseDocument(tx.read(cfgFile));
      doc.set('format', 18);
      tx.writeRaw(cfgFile, yamlText(doc));
      done.push(`${LAYOUT.config}: wrote format: 18`);
      const config = doc.toJS() as Parameters<typeof headingsOf>[0];
      const H = headingsOf(config);
      const old = migrateWordsOf(config.writtenIn).untilBefore18;
      for (const [kind, dir] of [['goal', LAYOUT.goals], ['approach', LAYOUT.approaches], ['action', LAYOUT.actions]] as const) {
        const now = H[kind].until;
        if (config.sections?.[kind]?.until !== undefined || now === old) continue;
        for (const f of mdFiles(path.join(root, dir))) {
          const before = tx.read(f);
          // Only the heading line changes; a trailing comment (<!-- until -->) stays
          const after = renameHeading(before, old, now, true);
          if (after === before) continue;
          tx.writeRaw(f, after);
          done.push(`${rel(f)}: renamed the heading "${old}" to "${now}"`);
        }
      }
      return done;
    },
  },
  {
    from: 18,
    to: 19,
    title: 'keep the highest number given to each kind of numbered ID (ADR-0096): write lastIds in chiken.yaml from the notes there now, so that chiken does not give the number of a removed item again',
    run(tx, root) {
      const cfgFile = path.join(root, LAYOUT.config);
      const doc = YAML.parseDocument(tx.read(cfgFile));
      doc.set('format', 19);
      const kept = (doc.get('lastIds') as YAML.YAMLMap | undefined)?.toJSON() as Partial<Record<NoteKind, number>> | undefined;
      const ids: Partial<Record<NoteKind, number>> = {};
      for (const [kind, dir] of [['goal', LAYOUT.goals], ['problem', LAYOUT.problems], ['approach', LAYOUT.approaches], ['action', LAYOUT.actions], ['question', LAYOUT.questions]] as const) {
        const n = Math.max(kept?.[kind] ?? 0, ...mdFiles(path.join(root, dir)).map((f) => path.basename(f).split(' ')[0]).filter((id) => ID_PATTERNS[kind].test(id)).map((id) => numberOf(kind, id)));
        if (n > 0) ids[kind] = n;
      }
      const done = [`${LAYOUT.config}: wrote format: 19`];
      if (Object.keys(ids).length) {
        doc.delete('lastIds');
        insertConfigKey(doc, 'lastIds', lastIdsNode(doc, ids));
        done.push(`${LAYOUT.config}: wrote lastIds: ${Object.entries(ids).map(([k, n]) => `${k} ${n}`).join(', ')}`);
      }
      tx.writeRaw(cfgFile, yamlText(doc));
      return done;
    },
  },
];

export function migrate(tx: Tx, root: string, o: MigrateOptions = {}): { from: number; to: number; changes: string[] } {
  const from = formatOf(YAML.parse(fs.readFileSync(path.join(root, LAYOUT.config), 'utf8')));
  if (from > CURRENT_FORMAT) throw new Error(tooNew(from));
  const changes: string[] = [];
  let v = from;
  for (const s of STEPS) if (s.from === v) { changes.push(`# ${s.from} → ${s.to}: ${s.title}`, ...s.run(tx, root, o)); v = s.to; }
  // Point editors at the schema of this chiken, also when the format is current (ADR-0058)
  const cfgFile = path.join(root, LAYOUT.config);
  const cur = tx.read(cfgFile);
  const next = withSchemaLine(cur);
  if (next !== cur) { tx.writeRaw(cfgFile, next); changes.push(`${LAYOUT.config}: point editors at the schema of chiken ${PACKAGE.version} (first line)`); }
  return { from, to: v, changes };
}
