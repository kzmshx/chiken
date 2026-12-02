// データフォルダを書き換える命令（つなぐ・結ぶ・項目を変える・足す・名前を変える・まとめる・消す）。どれもトランザクション（tx.ts）の中で呼ぶ

import fs from 'node:fs';
import path from 'node:path';
import { TAKEN } from '../../schema/vocab';
import { SETTABLE, fieldError, fieldValue, isList, settable } from '../../schema/files';
import { LAYOUT, baseOf, headingsOf, linkRoot, mdFiles, section, type Root } from './read';
import { catalogOf } from '../../schema/i18n';
import { problemOfAction } from '../../schema/tree';
import type { Tx } from './tx';
import { editFm as editNote, editFmDoc, keyOf, newMd, parseMd, yamlText, type Fm } from './md';
import YAML from 'yaml';
import { Milestone } from '../../schema/model';

import { fail, notFound } from './errors';
const today = () => new Date().toISOString().slice(0, 10);
// 同じ命令の中の前の書き換えが見えるよう、ディスクではなくトランザクションから読む（dry-run では書き換えがディスクに出ないため）
const readMd = (tx: Tx, file: string) => parseMd(tx.read(file), file);

type Link = { id: string; kind: string; reason: string };
export const safeName = (name: string) => name.replace(/[\\/:*?"<>|#^[\]]/g, '・').trim();
export type ItemKind = 'goal' | 'problem' | 'approach' | 'action' | 'insight' | 'source';
export const kindOf = (v: Root, id: string): ItemKind | undefined => {
  const m = v.map;
  if (m.goals.some((x) => x.id === id)) return 'goal';
  if (m.problems.some((x) => x.id === id)) return 'problem';
  if (m.approaches.some((x) => x.id === id)) return 'approach';
  if (m.actions.some((x) => x.id === id)) return 'action';
  if (m.insights.some((x) => x.id === id)) return 'insight';
  return v.sourceOf.has(id) ? 'source' : undefined;
};
// 段のノート（Goal・課題・アプローチ・アクション）。updated を持ち、名前を変えられる
const LEVELS = ['goal', 'problem', 'approach', 'action'] as const;
type LevelKind = (typeof LEVELS)[number];
const isLevel = (k: string | undefined): k is LevelKind => (LEVELS as readonly string[]).includes(k ?? '');

// ID で指したノートの frontmatter を直す。課題とアクションは updated を今日にする
function editFm(tx: Tx, v: Root, id: string, fn: (fm: Fm) => void) {
  const file = v.files.get(id) ?? notFound(`not found: ${id}`);
  const k = kindOf(v, id);
  editNote(tx, file, (fm) => { fn(fm); if (isLevel(k)) fm.updated = today(); });
  return file;
}
// 知見はインプットのノートの frontmatter の insights に並ぶ。ref は「インプットの ID#n」
function editInsight(tx: Tx, v: Root, ref: string, fn: (it: Fm, list: Fm[]) => void) {
  const [sid, n] = ref.split('#');
  if (!n) fail(`point to an insight as <source ID>#<n> (e.g. conf/talk1#1): ${ref}`);
  const file = v.files.get(sid) ?? notFound(`no such source: ${sid} (a source inside a collection is <collection>/<short name>)`);
  editNote(tx, file, (fm) => {
    const list = (fm.insights as Fm[] | undefined) ?? [];
    const it = list.find((x) => String(x.n) === n) ?? notFound(`no such insight: ${ref}`);
    fn(it, list);
    fm.insights = list;
  });
}
// 知見の to（ADR-0034）。理由のないものは ID だけ、理由のあるものは {id, reason} で書く。AI が書いた理由には by: ai（ADR-0038）
type ToEntry = string | { id: string; reason: string; by?: 'ai' };
const toId = (t: ToEntry) => (typeof t === 'string' ? t : String(t.id));
const toEntry = (id: string, reason?: string, by?: 'ai'): ToEntry => (reason ? (by ? { id, reason, by } : { id, reason }) : id);
const reasonOf = (t: ToEntry | undefined) => (t && typeof t !== 'string' ? { reason: t.reason, by: t.by } : undefined);
// 行き先 target を指す知見のつながりを、into に付け替える（null なら外す）。付け替え先をすでに指していれば、理由のある方を残す
function retargetInsights(tx: Tx, v: Root, target: string, into: string | null): string[] {
  const touched = [...new Set(v.map.insightLinks.filter((l) => l.to === target).map((l) => l.insight))];
  for (const ref of touched) {
    editInsight(tx, v, ref, (it) => {
      const list = ((it.to as ToEntry[] | undefined) ?? []);
      const old = list.find((t) => toId(t) === target);
      let out = list.filter((t) => toId(t) !== target);
      if (into) {
        const cur = out.find((t) => toId(t) === into);
        const r = reasonOf(cur) ?? reasonOf(old);
        out = cur ? out.map((t) => (t === cur ? toEntry(into, r?.reason, r?.by) : t)) : [...out, toEntry(into, r?.reason, r?.by)];
      }
      if (out.length) it.to = out;
      else delete it.to;
    });
  }
  return touched;
}
const PREFIX = { goal: 'G', problem: 'P', approach: 'AP', action: 'A' } as const;
export function nextId(v: Root, k: LevelKind): string {
  const list = { goal: v.map.goals, problem: v.map.problems, approach: v.map.approaches, action: v.map.actions }[k];
  const p = PREFIX[k];
  const ids = list.map((x) => Number(x.id.slice(p.length))).filter(Number.isFinite);
  return `${p}${String(Math.max(0, ...ids) + 1).padStart(k === 'action' ? 3 : 2, '0')}`;
}

// chiken.yaml を YAML の文書として直す（コメントと書き方を残す）
function editConfig(tx: Tx, v: Root, fn: (doc: YAML.Document) => void) {
  const file = path.join(v.root, LAYOUT.config);
  const doc = YAML.parseDocument(tx.read(file));
  fn(doc);
  tx.writeRaw(file, yamlText(doc));
}
const escRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
// 本文の「## 見出し」の節を外す（次の ## 見出しの前まで）
const dropSection = (body: string, h: string) => body.replace(new RegExp(`^## ${escRe(h)}\\s*\\n[\\s\\S]*?(?=^## |(?![\\s\\S]))`, 'm'), '');
// 本文の「## 見出し」の節の最後に足す。節がなければ本文の最後に作る
function appendToSection(body: string, h: string, text: string): string {
  const m = new RegExp(`^## ${escRe(h)}\\s*\\n[\\s\\S]*?(?=^## |(?![\\s\\S]))`, 'm').exec(body);
  if (!m) return `${body.replace(/\s*$/, '')}\n\n## ${h}\n\n${text.trim()}\n`;
  const end = m.index + m[0].length;
  return `${body.slice(0, m.index)}${m[0].replace(/\s*$/, '')}\n\n${text.trim()}\n${end < body.length ? '\n' : ''}${body.slice(end)}`;
}
// データフォルダの中の wiki リンク（linkBase からの相対パスを / で区切って書いてある）を、from のファイルから to のファイルへ張り替える
function relink(tx: Tx, v: Root, from: string, to: string, skip: string[]): string[] {
  const base = linkRoot(v.root, v.config);
  const refOf = (f: string) => path.relative(base, f).replace(/\.md$/, '').split(path.sep).join('/');
  const oldRef = refOf(from);
  const newRef = refOf(to);
  const relinked: string[] = [];
  if (oldRef === newRef) return relinked;
  for (const f of mdFiles(v.root)) {
    if (skip.includes(f) || f.includes(`${path.sep}.chiken${path.sep}`)) continue;
    const text = tx.read(f);
    if (!text.includes(`[[${oldRef}`)) continue;
    tx.writeRaw(f, text.split(`[[${oldRef}`).join(`[[${newRef}`));
    relinked.push(path.relative(v.root, f));
  }
  return relinked;
}

export const ops = {
  // 課題どうし（後の課題の before）か、アクションどうし（後のアクションの needs）か、インプットどうし（参照している側の refs）をつなぐ・外す
  // Goal から課題へは、課題の goals に理由つきで書く（ADR-0029）。main を付けると、その Goal を主にする（並びの最初に置く）
  link(tx: Tx, v: Root, later: string, earlier: string, link: { kind?: string; reason?: string; main?: boolean } | null) {
    if (v.sourceOf.has(later) && v.sourceOf.has(earlier)) return ops.linkSources(tx, v, earlier, later, link);
    if (kindOf(v, earlier) === 'goal' && kindOf(v, later) === 'problem') return ops.linkGoal(tx, v, earlier, later, link);
    const k = kindOf(v, later);
    if (k !== kindOf(v, earlier) || (k !== 'problem' && k !== 'action' && k !== 'approach')) fail(`link problems to problems, approaches to approaches, actions to actions, sources to sources, or a goal to a problem (got ${earlier} and ${later}; check that they exist with chiken show)`);
    if (later === earlier) fail('cannot link an item to itself');
    const field = k === 'problem' ? 'before' : 'needs';
    editFm(tx, v, later, (fm) => {
      const xs = ((fm[field] as Link[] | undefined) ?? []).filter((x) => x.id !== earlier);
      if (link) xs.push({ id: earlier, kind: link.kind ?? 'pre', reason: link.reason ?? fail('a reason is required to link') });
      fm[field] = xs;
    });
    return { from: earlier, to: later, field };
  },
  linkGoal(tx: Tx, v: Root, goal: string, problem: string, link: { kind?: string; reason?: string; main?: boolean } | null) {
    if (link?.kind && link.kind !== 'goal') fail(`a link from a goal to a problem has no kind (or kind goal): ${link.kind}`);
    type GL = { id: string; reason: string };
    editFm(tx, v, problem, (fm) => {
      const cur = (fm.goals as GL[] | undefined) ?? [];
      const at = cur.findIndex((x) => x.id === goal);
      let xs = cur.filter((x) => x.id !== goal);
      if (link) {
        const reason = link.reason ?? (at >= 0 ? cur[at].reason : fail('a reason is required to link a goal and a problem (why the problem stands in the way of the goal)'));
        const entry = { id: goal, reason };
        xs = link.main ? [entry, ...xs] : at >= 0 ? [...xs.slice(0, at), entry, ...xs.slice(at)] : [...xs, entry];
      }
      fm.goals = xs.length ? xs : undefined;
    });
    return { from: goal, to: problem, field: 'goals' };
  },
  // インプットどうしのつながり（ADR-0018）。refer は参照している側（from）の refs に書く。same は向きを持たず、from の側に書く。
  // 外すときは、どちらの側に書いてあっても外す
  linkSources(tx: Tx, v: Root, from: string, to: string, link: { kind?: string; reason?: string } | null) {
    if (from === to) fail('cannot link an item to itself');
    const kind = link?.kind ?? 'refer';
    if (link && kind !== 'refer' && kind !== 'same') fail(`a link between sources is refer (one refers to the other) or same (same topic): ${kind}`);
    type Ref = { id: string; kind: string; reason?: string };
    const drop = (owner: string, other: string, kinds: string[]) => {
      const file = v.files.get(owner)!;
      const { fm } = readMd(tx, file);
      const refs = (fm.refs as Ref[] | undefined) ?? [];
      if (!refs.some((r) => r.id === other && kinds.includes(r.kind))) return;
      editFm(tx, v, owner, (f) => { f.refs = ((f.refs as Ref[] | undefined) ?? []).filter((r) => !(r.id === other && kinds.includes(r.kind))); });
    };
    if (!link) {
      drop(from, to, ['refer', 'same']);
      drop(to, from, ['same']);
      return { from, to, field: 'refs' };
    }
    if (kind === 'same') drop(to, from, ['same']);
    editFm(tx, v, from, (fm) => {
      const refs = ((fm.refs as Ref[] | undefined) ?? []).filter((r) => !(r.id === to && r.kind === kind));
      refs.push({ id: to, kind, ...(link.reason ? { reason: link.reason } : {}) });
      fm.refs = refs;
    });
    return { from, to, kind, field: 'refs' };
  },
  // 知見を Goal・課題・アプローチ・アクションに結ぶ・外す（ADR-0034）。reason を渡すと、add のすべてに理由を書く（すでに結んでいれば理由を書き換える）。
  // 理由を渡さずに結び直しても、書いてある理由（と書き手）は残す。created は、同じトランザクションで作ったばかりの項目の ID。
  // by は理由の書き手で、AI が書くときだけ ai。理由を渡して by を渡さなければ本人の理由になり、AI の印は外れる（ADR-0038）
  tag(tx: Tx, v: Root, ref: string, add: string[], remove: string[] = [], reason?: string, created: string[] = [], by?: 'ai') {
    if (by && !reason) fail('--by ai marks a reason written by AI; give the reason with --reason');
    const known = new Set([...v.map.goals, ...v.map.problems, ...v.map.approaches, ...v.map.actions].map((x) => x.id).concat(created));
    for (const t of add) if (!known.has(t)) notFound(`no such Goal, problem, approach or action: ${t}`, t);
    let out: ToEntry[] = [];
    editInsight(tx, v, ref, (it) => {
      out = ((it.to as ToEntry[] | undefined) ?? []).filter((t) => !remove.includes(toId(t)));
      for (const t of add) {
        const i = out.findIndex((x) => toId(x) === t);
        const keep = i >= 0 ? reasonOf(out[i]) : undefined;
        const next = reason ? toEntry(t, reason, by) : toEntry(t, keep?.reason, keep?.by);
        if (i >= 0) out[i] = next;
        else out.push(next);
      }
      if (out.length) it.to = out;
      else delete it.to;
    });
    return { id: ref, to: out.map((t) => (typeof t === 'string' ? { id: t } : t)) };
  },
  // frontmatter の 1 項目を変える。文章は本文で直すので、ここでは扱わない
  set(tx: Tx, v: Root, id: string, field: string, value: string | string[] | undefined) {
    // 変えられる項目は種類ごとに決める（課題に kind を書くような誤りを入れない）
    const k = v.collections.some((c) => c.id === id) ? 'collection' : kindOf(v, id);
    if (!k) notFound(`not found: ${id}`);
    if (k === 'insight') fail(`change insight fields with insight set: ${id}`);
    if (k === 'collection') fail(`${id} is a collection and set cannot change it; edit its file directly`);
    const kk = k as Exclude<ItemKind, 'insight'>;
    if (!settable(kk, field)) fail(`fields you can set on ${id}: ${SETTABLE[kk].join(', ')} (edit text in the body; link insights to problems with tag${kk === 'problem' ? '; link goals with link --from <goal> --to <problem>' : ''})`);
    const val = fieldValue(kk, field, value);
    const bad = fieldError(kk, field, val);
    if (bad) fail(bad);
    if (field === 'action' && value && !v.map.actions.some((x) => x.id === value)) notFound(`no such action: ${value}`, String(value));
    // アクションの主の親は 1 つ（ADR-0029）。problem・approach・goal のどれかを書くと、ほかの 2 つを外す
    const parents = ['problem', 'approach', 'goal'];
    const moving = kk === 'action' && parents.includes(field) && !!value;
    editFm(tx, v, id, (fm) => {
      if (moving) for (const f of parents) if (f !== field) delete fm[f];
      fm[field] = Array.isArray(val) ? (val.length ? val : undefined) : val === '' ? undefined : val;
    });
    return { id, field, value: val };
  },
  // 知見の項目を変える（kind・author・verify・groups・text・who）。groups はカンマ区切り
  setInsight(tx: Tx, v: Root, ref: string, field: string, value: string | undefined) {
    if (!settable('insight', field)) fail(`fields you can set on an insight: ${SETTABLE.insight.join(', ')}`);
    if (field === 'text' && !value) fail('the insight text cannot be empty');
    const v2 = isList('insight', field) ? (value ?? '').split(',').map((x) => x.trim()).filter(Boolean) : value;
    const bad = fieldError('insight', field, v2);
    if (bad) fail(bad);
    editInsight(tx, v, ref, (it) => { if (Array.isArray(v2) ? v2.length : v2) it[field] = v2; else delete it[field]; });
    return { id: ref, field, value };
  },
  // goal を渡すと、同じ書き換えでその Goal に束ねる（ADR-0037。Goal のつながりは課題の goals に書く）
  newProblem(tx: Tx, v: Root, a: { name: string; area: string; now: string[]; why?: string; origin?: string; goal?: { id: string; reason: string } }) {
    if (!a.now.length) fail('the current state (now) is required');
    if (a.goal && !v.map.goals.some((g) => g.id === a.goal!.id)) notFound(`no such goal: ${a.goal.id}`, a.goal.id);
    const id = nextId(v, 'problem');
    const file = path.join(v.root, LAYOUT.problems, `${id} ${safeName(a.name)}.md`);
    const H = headingsOf(v.config).problem;
    tx.writeRaw(file, newMd({ id, area: a.area, origin: a.origin ?? 'ai', goals: a.goal ? [a.goal] : undefined, updated: today() }, `# ${a.name}\n\n## ${H.now}\n\n${a.now.map((t) => `- ${t}`).join('\n')}\n${a.why ? `\n## ${H.why}\n\n${a.why}\n` : ''}`));
    return { id, file: path.relative(v.root, file) };
  },
  // 主の親（problem・approach・goal）は 1 つ。アプローチと維持の Goal の直下では、効きそうな理由の節を書かない（理由はアプローチが持つか、要らない）
  newAction(tx: Tx, v: Root, a: { name: string; problem?: string; approach?: string; goal?: string; kind: string; also?: string[]; sp?: string; milestone?: string; verify?: string; until?: string; why?: string; origin?: string }) {
    const parents = [a.problem, a.approach, a.goal].filter(Boolean);
    if (parents.length !== 1) fail(`give exactly one of --problem, --approach and --goal (got ${parents.length})`);
    const sp = fieldValue('action', 'sp', a.sp);
    const bad = fieldError('action', 'sp', sp) ?? fieldError('action', 'milestone', a.milestone);
    if (bad) fail(bad);
    const id = nextId(v, 'action');
    const file = path.join(v.root, LAYOUT.actions, `${id} ${safeName(a.name)}.md`);
    const H = headingsOf(v.config).action;
    const why = a.problem || a.why ? `\n## ${H.why}\n\n${a.why ?? ''}\n` : '';
    tx.writeRaw(file, newMd({ id, kind: a.kind, origin: a.origin ?? 'ai', problem: a.problem, approach: a.approach, goal: a.goal, also: a.also, sp, milestone: a.milestone, updated: today() }, `# ${a.name}\n\n## ${H.verify}\n\n${a.verify ?? ''}\n\n## ${H.until}\n\n${a.until ?? ''}\n${why}`));
    return { id, file: path.relative(v.root, file) };
  },
  // Goal（ADR-0029）。本文に目指す姿と、まだ分からないことを書く
  newGoal(tx: Tx, v: Root, a: { name: string; kind: string; state?: string; unknown?: string; origin?: string }) {
    const bad = fieldError('goal', 'kind', a.kind);
    if (bad) fail(bad);
    const id = nextId(v, 'goal');
    const file = path.join(v.root, LAYOUT.goals, `${id} ${safeName(a.name)}.md`);
    const H = headingsOf(v.config).goal;
    tx.writeRaw(file, newMd({ id, kind: a.kind, origin: a.origin ?? 'ai', updated: today() }, `# ${a.name}\n\n## ${H.state}\n\n${a.state ?? ''}\n${a.unknown ? `\n## ${H.unknown}\n\n${a.unknown}\n` : ''}`));
    return { id, file: path.relative(v.root, file) };
  },
  // アプローチ（ADR-0029）。課題の下に置き、本文に効きそうな理由を書く
  newApproach(tx: Tx, v: Root, a: { name: string; problem: string; also?: string[]; why?: string; origin?: string }) {
    const id = nextId(v, 'approach');
    const file = path.join(v.root, LAYOUT.approaches, `${id} ${safeName(a.name)}.md`);
    const H = headingsOf(v.config).approach;
    tx.writeRaw(file, newMd({ id, origin: a.origin ?? 'ai', problem: a.problem, also: a.also, updated: today() }, `# ${a.name}\n\n## ${H.why}\n\n${a.why ?? ''}\n`));
    return { id, file: path.relative(v.root, file) };
  },
  // インプットのノートの枠を作る。まとまりの中なら <まとまり>/（メモは notes/）、まとまりのないインプットは items/<年>/ に置く
  // 日時は --at（インプットそのものの日時）と --taken-at（受け取った日）。イベントの中で時刻のある日時を持つと、セッションになる（ADR-0016）
  // 試した結果は、メモの記録（--type record）に --action を付けて残す（ADR-0015）
  addSource(tx: Tx, v: Root, a: { medium: string; title: string; id: string; collection?: string; type?: string; taken?: string; at?: string; takenAt?: string; file?: string; url?: string; org?: string; who?: string; action?: string }) {
    const media = v.map.vocab.medium.map((e) => e.id);
    if (!media.includes(a.medium)) fail(`medium must be one of: ${media.join(', ')} (to add one, use vocab.medium in chiken.yaml)`);
    const note = baseOf(v.map.vocab.medium, a.medium) === 'note';
    if (!note && !a.taken) fail(`--taken is required (${TAKEN.join(', ')})`);
    if (!/^[a-z0-9][a-z0-9-]*$/.test(a.id)) fail(`--id takes lowercase letters, digits and hyphens: ${a.id}`);
    if (a.action && (!note || a.type !== 'record')) fail('--action goes on a record note (source add note --type record)');
    if (a.action && !v.map.actions.some((x) => x.id === a.action)) notFound(`no such action: ${a.action}`);
    for (const [f, x] of [['taken', a.taken], ['at', a.at], ['takenAt', a.takenAt]] as const) { const bad = fieldError('source', f, x); if (bad) fail(bad); }
    let file: string;
    let id: string;
    const name = `${safeName(a.file ?? a.title)}.md`;
    if (a.collection) {
      const b = v.collections.find((x) => x.id === a.collection) ?? notFound(`no such collection: ${a.collection} (collections: ${v.collections.map((x) => x.id).join(', ') || 'none'})`);
      if (a.at?.includes('T') && b.dates?.length && !b.dates.includes(a.at.slice(0, 10))) fail(`${a.at.slice(0, 10)} is not in the dates of ${b.id} (dates in _index.md: ${b.dates.join(', ')})`);
      id = `${b.id}/${a.id}`;
      file = path.join(v.root, b.dir, note ? 'notes' : '', name);
    } else {
      id = a.id;
      file = path.join(v.root, LAYOUT.sources, 'items', (a.at ?? today()).slice(0, 4), name);
    }
    if (v.sourceOf.has(id)) fail(`duplicate source ID: ${id}`, 'exists');
    if (fs.existsSync(file)) fail(`file already exists: ${file}`, 'exists');
    tx.writeRaw(file, newMd({ id, medium: a.medium, type: a.type, taken: note ? undefined : a.taken, title: a.title, org: a.org, who: a.who, at: a.at, takenAt: a.takenAt, url: a.url, action: a.action }, `# ${a.title}\n`));
    return { id, file: path.relative(v.root, file) };
  },
  addInsight(tx: Tx, v: Root, sid: string, a: { text: string; kind: string; author: string; who?: string; to?: string[]; verify?: string; scope?: string; cite?: string }) {
    const file = v.files.get(sid) ?? notFound(`no such source: ${sid}`);
    let n = 0;
    editNote(tx, file, (fm) => {
      const list = (fm.insights as Fm[] | undefined) ?? [];
      n = Math.max(0, ...list.map((x) => Number(x.n) || 0)) + 1;
      list.push(Object.fromEntries(Object.entries({ n, ...a, to: a.to?.length ? a.to : undefined }).filter(([, x]) => x !== undefined)));
      fm.insights = list;
    });
    return { id: `${sid}#${n}` };
  },
  // 課題・アクションの名前を変える。本文の 1 行目の見出しとファイル名を変え、データフォルダの中の wiki リンクを張り替える。ID は変えない。
  // origin: self の名前は本人の言葉なので、force を付けたときだけ変える
  rename(tx: Tx, v: Root, id: string, name: string, force = false) {
    const k = kindOf(v, id);
    if (!isLevel(k)) return fail('only goals, problems, approaches and actions can be renamed');
    const item = { goal: v.map.goals, problem: v.map.problems, approach: v.map.approaches, action: v.map.actions }[k].find((x) => x.id === id)!;
    if (item.origin === 'self' && !force) fail(`${id} was named by its owner (origin: self); add force to rename it`);
    const file = v.files.get(id)!;
    if (!/^#\s+.+$/m.test(readMd(tx, file).body)) fail(`${id} has no heading in its body`);
    const to = path.join(path.dirname(file), `${id} ${safeName(name)}.md`);
    if (to !== file && fs.existsSync(to)) fail(`file already exists: ${to}`);
    editNote(tx, file, (fm) => { fm.updated = today(); }, { body: (b) => b.replace(/^#\s+.+$/m, `# ${name}`), to });
    const relinked = relink(tx, v, file, to, [to]);
    return { id, name, file: path.relative(v.root, to), relinked };
  },
  // アクションをアプローチに上げる（ADR-0029）。新しいアプローチが、名前・効きそうな理由・課題・グループ・出どころと、アクションを支えていた知見のつながりを引き継ぐ。
  // もとのアクションは ID・状態・確かめること・終わりの条件・手順・needs・記録を保ったまま、そのアプローチの下の最初の PBI になる。
  // name を渡すと、もとのアクションの名前をそれに変える（origin: self は force が要る）
  promote(tx: Tx, v: Root, id: string, name?: string, force = false) {
    const a = v.map.actions.find((x) => x.id === id) ?? notFound(`no such action: ${id}`, id);
    if (a.problem === undefined) fail(`${id} is not directly under a problem (${a.approach ? `it is under ${a.approach}` : `it is under ${a.goal}`}); only an action under a problem can become an approach`);
    if (name && a.origin === 'self' && !force) fail(`${id} was named by its owner (origin: self); add force to rename it`);
    const file = v.files.get(id)!;
    const H = headingsOf(v.config);
    const why = section(readMd(tx, file).body, H.action.why);
    const ap = nextId(v, 'approach');
    const apFile = path.join(v.root, LAYOUT.approaches, `${ap} ${safeName(a.name)}.md`);
    if (fs.existsSync(apFile)) fail(`file already exists: ${apFile}`, 'exists');
    tx.writeRaw(apFile, newMd({ id: ap, origin: a.origin, problem: a.problem, also: a.also, groups: a.groups, updated: today() }, `# ${a.name}\n\n## ${H.approach.why}\n\n${why ?? ''}\n`));
    const to = name ? path.join(path.dirname(file), `${id} ${safeName(name)}.md`) : file;
    if (to !== file && fs.existsSync(to)) fail(`file already exists: ${to}`);
    editNote(tx, file, (fm) => {
      delete fm.problem;
      delete fm.also;
      fm.approach = ap;
      fm.updated = today();
    }, { body: (b) => { const nb = dropSection(b, H.action.why); return name ? nb.replace(/^#\s+.+$/m, `# ${name}`) : nb; }, to });
    const relinked = relink(tx, v, file, to, [to]);
    const insights = retargetInsights(tx, v, id, ap);
    return { id, approach: ap, insights, approachFile: path.relative(v.root, apFile), file: path.relative(v.root, to), relinked };
  },
  // アクションを、ほかのアクションの手順に畳む（ADR-0029）。本文を畳む先の「手順」に小見出しで写し、支える知見のつながり・needs を移し、
  // 指しているところ（ほかのアクションの needs、記録の action、wiki リンク）を畳む先に付け替えて、畳んだアクションを消す
  fold(tx: Tx, v: Root, id: string, into: string, force = false) {
    const m = v.map;
    const a = m.actions.find((x) => x.id === id) ?? notFound(`no such action: ${id}`, id);
    const t = m.actions.find((x) => x.id === into) ?? notFound(`no such action: ${into}`, into);
    if (id === into) fail('cannot fold an action into itself');
    if (a.origin === 'self' && !force) fail(`${id} is the owner's action (origin: self); add force to fold it (its name and body are kept in the steps of ${into})`);
    const file = v.files.get(id)!;
    const tfile = v.files.get(into)!;
    const H = headingsOf(v.config).action;
    // 畳む本文: 題の行を除き、見出しを 2 段下げる
    const body = readMd(tx, file).body.replace(/^#\s+.*\n+/m, '').replace(/^(#{2,4}) /gm, '##$1 ').trim();
    const step = `### ${a.name}${catalogOf(v.config.lang).write.foldedFrom(id)}${body ? `\n\n${body}` : ''}`;
    type L = { id: string; kind: string; reason: string };
    const pa = problemOfAction(m.approaches, a);
    const pt = problemOfAction(m.approaches, t);
    editNote(tx, tfile, (fm) => {
      const also = new Set((fm.also as string[] | undefined) ?? []);
      for (const p of [pa, ...(a.also ?? [])]) if (p && p !== pt) also.add(p);
      if (also.size) fm.also = [...also];
      // 畳むアクションの needs を移す。畳む先自身と、畳むアクションを指すもの（自分を指すことになる）は外す
      const needs = ((fm.needs as L[] | undefined) ?? []).filter((x) => x.id !== id);
      for (const l of m.actionLinks.filter((x) => x.to === id && x.from !== into)) if (!needs.some((x) => x.id === l.from)) needs.push({ id: l.from, kind: l.kind, reason: l.reason });
      fm.needs = needs.length ? needs : undefined;
      fm.updated = today();
    }, { body: (b) => appendToSection(b, H.steps, step) });
    const touched: string[] = [into, ...retargetInsights(tx, v, id, into)];
    // ほかのアクションの needs: 畳むアクションを、畳む先に付け替える
    for (const l of m.actionLinks.filter((x) => x.from === id && x.to !== into)) {
      editFm(tx, v, l.to, (fm) => {
        const xs = (fm.needs as L[] | undefined) ?? [];
        const has = xs.some((x) => x.id === into);
        fm.needs = xs.flatMap((x) => (x.id !== id ? [x] : has ? [] : [{ ...x, id: into }]));
      });
      touched.push(l.to);
    }
    // 記録の action
    for (const s of m.sources.filter((x) => x.action === id)) { editFm(tx, v, s.id, (fm) => { fm.action = into; }); touched.push(s.id); }
    const relinked = relink(tx, v, file, tfile, [file]);
    tx.remove(file);
    return { id, into, touched, relinked };
  },
  // 同じインプットの中で重なる知見を 1 件にまとめる。drop のつながりを keep に足し（同じ行き先は、keep に理由がなければ drop の理由を使う）、drop を消す
  merge(tx: Tx, v: Root, keep: string, drop: string) {
    if (keep === drop) fail('the insight to keep and the insight to drop are the same');
    if (keep.split('#')[0] !== drop.split('#')[0]) fail('only insights of the same source can be merged');
    if (!v.map.insights.some((i) => i.id === drop)) notFound(`no such insight: ${drop}`);
    let to: ToEntry[] = [];
    editInsight(tx, v, keep, (it, list) => {
      const d = list.find((x) => `${keep.split('#')[0]}#${x.n}` === drop);
      to = ((it.to as ToEntry[] | undefined) ?? []).slice();
      for (const t of (d?.to as ToEntry[] | undefined) ?? []) {
        const i = to.findIndex((x) => toId(x) === toId(t));
        if (i < 0) to.push(t);
        else if (typeof to[i] === 'string' && typeof t !== 'string') to[i] = t;
      }
      if (to.length) it.to = to;
      if (d) list.splice(list.indexOf(d), 1);
    });
    return { keep, drop, to: to.map(toId) };
  },
  // 課題・アクション・知見を消し、ほかから指しているところも外す。課題を主な課題にしているアクションがあれば止める
  rm(tx: Tx, v: Root, id: string) {
    const k = kindOf(v, id);
    const m = v.map;
    const touchedIds: string[] = [];
    if (k === 'goal') {
      const owners = m.actions.filter((a) => a.goal === id).map((a) => a.id);
      if (owners.length) fail(`${id} holds actions directly: ${owners.join(' ')} (move them or remove them first)`);
      for (const l of m.goalLinks.filter((x) => x.goal === id)) { ops.linkGoal(tx, v, id, l.problem, null); touchedIds.push(l.problem); }
      touchedIds.push(...retargetInsights(tx, v, id, null));
      tx.remove(v.files.get(id)!);
    } else if (k === 'approach') {
      const owners = m.actions.filter((a) => a.approach === id).map((a) => a.id);
      if (owners.length) fail(`${id} holds actions: ${owners.join(' ')} (move them or remove them first)`);
      for (const l of m.approachLinks.filter((x) => x.from === id)) { editFm(tx, v, l.to, (fm) => { fm.needs = ((fm.needs as Link[]) ?? []).filter((x) => x.id !== id); }); touchedIds.push(l.to); }
      touchedIds.push(...retargetInsights(tx, v, id, null));
      tx.remove(v.files.get(id)!);
    } else if (k === 'problem') {
      const owners = [...m.actions.filter((a) => a.problem === id), ...m.approaches.filter((x) => x.problem === id)].map((a) => a.id);
      if (owners.length) fail(`${id} is the main problem of: ${owners.join(' ')} (move them to another problem or remove them first)`);
      for (const x of m.approaches.filter((y) => y.also?.includes(id))) { editFm(tx, v, x.id, (fm) => { fm.also = ((fm.also as string[]) ?? []).filter((y) => y !== id); }); touchedIds.push(x.id); }
      for (const p of m.problemLinks.filter((l) => l.up === id)) { editFm(tx, v, p.down, (fm) => { fm.before = ((fm.before as Link[]) ?? []).filter((x) => x.id !== id); }); touchedIds.push(p.down); }
      for (const a of m.actions.filter((x) => x.also?.includes(id))) { editFm(tx, v, a.id, (fm) => { fm.also = ((fm.also as string[]) ?? []).filter((x) => x !== id); }); touchedIds.push(a.id); }
      touchedIds.push(...retargetInsights(tx, v, id, null));
      tx.remove(v.files.get(id)!);
    } else if (k === 'action') {
      for (const l of m.actionLinks.filter((x) => x.from === id)) { editFm(tx, v, l.to, (fm) => { fm.needs = ((fm.needs as Link[]) ?? []).filter((x) => x.id !== id); }); touchedIds.push(l.to); }
      touchedIds.push(...retargetInsights(tx, v, id, null));
      tx.remove(v.files.get(id)!);
    } else if (k === 'insight') {
      editInsight(tx, v, id, (it, list) => { list.splice(list.indexOf(it), 1); });
    } else fail(`only goals, problems, approaches, actions and insights can be removed: ${id}`);
    return { id, kind: k, touched: touchedIds };
  },
  // マイルストーン（ADR-0029）。chiken.yaml の milestones を、コメントと書き方を残して直す
  addMilestone(tx: Tx, v: Root, a: { id: string; start: string; end: string; capacity?: string }) {
    const cap = a.capacity === undefined || a.capacity === '' ? undefined : /^\d+(\.\d+)?$/.test(a.capacity) ? Number(a.capacity) : fail(`capacity has a wrong value: ${a.capacity} (a number of SP, 0 or more)`);
    const x = { id: a.id, start: a.start, end: a.end, ...(cap !== undefined ? { capacity: cap } : {}) };
    const bad = Milestone.safeParse(x);
    if (!bad.success) fail(`a milestone has an id of letters, digits and hyphens (e.g. 2027Q1) and start and end as YYYY-MM-DD: ${x.id} ${x.start} ${x.end}`);
    if (x.start > x.end) fail(`start ${x.start} is after end ${x.end}`);
    if (v.map.milestones.some((m) => m.id === x.id)) fail(`duplicate milestone ID: ${x.id}`, 'exists');
    editConfig(tx, v, (doc) => {
      let seq = doc.get('milestones');
      if (!YAML.isSeq(seq)) {
        seq = doc.createNode([]);
        const items = (doc.contents as YAML.YAMLMap).items;
        const at = items.findIndex((p) => ['rules', 'sections', 'vocab', 'exports'].includes(String(keyOf(p))));
        const pair = doc.createPair('milestones', seq);
        if (at >= 0) items.splice(at, 0, pair);
        else items.push(pair);
      }
      const node = doc.createNode(x) as YAML.YAMLMap;
      node.flow = true;
      (seq as YAML.YAMLSeq).add(node);
    });
    return x;
  },
  setMilestone(tx: Tx, v: Root, id: string, field: string, value: string) {
    const cur = v.map.milestones.find((m) => m.id === id) ?? notFound(`no such milestone: ${id}`, id);
    if (field !== 'start' && field !== 'end' && field !== 'capacity') fail(`fields you can set on a milestone: start, end, capacity (to change the ID, add a new one and move actions to it)`);
    // 上限は数。空にすると外す
    const val: string | number | undefined = field !== 'capacity' ? value : value === '' ? undefined : /^\d+(\.\d+)?$/.test(value) ? Number(value) : fail(`capacity has a wrong value: ${value} (a number of SP, 0 or more)`);
    if (field !== 'capacity') {
      const next = { ...cur, [field]: value };
      if (!Milestone.safeParse(next).success) fail(`${field} has a wrong value: ${value} (YYYY-MM-DD)`);
      if (next.start > next.end) fail(`start ${next.start} is after end ${next.end}`);
    }
    editConfig(tx, v, (doc) => {
      const seq = doc.get('milestones') as YAML.YAMLSeq;
      const node = seq.items.find((n) => YAML.isMap(n) && String(n.get('id')) === id) as YAML.YAMLMap;
      if (val === undefined) node.delete(field);
      else node.set(field, val);
    });
    return { id, field, value: val };
  },
  // 使っているアクションか Goal の工数があれば止める（参照が切れるため）
  rmMilestone(tx: Tx, v: Root, id: string) {
    if (!v.map.milestones.some((m) => m.id === id)) notFound(`no such milestone: ${id}`, id);
    const users = [...v.map.actions.filter((a) => a.milestone === id).map((a) => a.id), ...v.map.goals.filter((g) => g.budget?.[id] !== undefined).map((g) => `${g.id} budget`)];
    if (users.length) fail(`${id} is used by: ${users.join(' ')} (move them to another milestone or remove them first)`);
    editConfig(tx, v, (doc) => {
      const seq = doc.get('milestones') as YAML.YAMLSeq;
      seq.items = seq.items.filter((n) => !(YAML.isMap(n) && String(n.get('id')) === id));
      if (!seq.items.length) doc.delete('milestones');
    });
    return { id };
  },
  // まとまりを足す。sources/<種類のフォルダ>/<フォルダ>/_index.md を作る。イベントのフォルダは「YYYY-MM 名前」
  addCollection(tx: Tx, v: Root, a: { id: string; name: string; kind: string; type?: string; dates?: string[]; dir?: string; url?: string }) {
    if (!/^[a-z0-9][a-z0-9-]*$/.test(a.id)) fail(`--id takes lowercase letters, digits and hyphens: ${a.id}`);
    if (v.collections.some((c) => c.id === a.id)) fail(`duplicate collection ID: ${a.id}`, 'exists');
    const kinds = v.map.vocab.collection.map((e) => e.id);
    if (!kinds.includes(a.kind)) fail(`collection kind must be one of: ${kinds.join(', ')} (to add one, use vocab.collection in chiken.yaml)`);
    for (const d of a.dates ?? []) if (!/^\d{4}-\d{2}-\d{2}$/.test(d) || Number.isNaN(Date.parse(d))) fail(`--dates takes comma-separated YYYY-MM-DD: ${d}`);
    const base = baseOf(v.map.vocab.collection, a.kind);
    const folder = ({ event: 'events', series: 'series', book: 'books' } as Record<string, string>)[base ?? ''] ?? 'collections';
    const dates = a.dates?.length ? [...a.dates].sort() : undefined;
    const dir = safeName(a.dir ?? (base === 'event' && dates ? `${dates[0].slice(0, 7)} ${a.name}` : a.name));
    const file = path.join(v.root, LAYOUT.sources, folder, dir, '_index.md');
    if (fs.existsSync(file)) fail(`file already exists: ${file}`, 'exists');
    tx.writeRaw(file, newMd({ id: a.id, kind: a.kind, type: a.type, name: a.name, dates, url: a.url }, `# ${a.name}\n`));
    return { id: a.id, file: path.relative(v.root, file) };
  },
  // 領域を足す。areas.md の areas の最後に置く（並びの順が画面の並びと色の順になる）。コメントと書き方は残す
  addArea(tx: Tx, v: Root, a: { id: string; name: string; sum: string; context?: string }) {
    if (!/^[a-z]+$/.test(a.id)) fail(`--id takes lowercase letters only: ${a.id}`);
    if (v.map.areas.some((x) => x.id === a.id)) fail(`duplicate area ID: ${a.id}`, 'exists');
    if (a.context && !v.map.contexts.some((c) => c.id === a.context)) notFound(`no such context: ${a.context} (contexts in areas.md: ${v.map.contexts.map((c) => c.id).join(', ') || 'none'})`, a.context);
    const file = path.join(v.root, LAYOUT.areas);
    editFmDoc(tx, file, (doc) => {
      const areas = doc.get('areas') as { add: (x: unknown) => void } | undefined ?? fail(`${LAYOUT.areas} has no areas`);
      areas.add(doc.createNode({ id: a.id, name: a.name, ...(a.context ? { context: a.context } : {}), sum: a.sum }));
    });
    return { id: a.id, file: LAYOUT.areas };
  },
  // インプットの ID を指しているところ（ほかのインプットの refs、課題の気づいたインプット、まとまりのまとめ）を、to に付け替えるか外す。
  // 知見のつながりはインプットのノートの中にあるので、ノートと一緒に動く（ADR-0034）
  retargetSource(tx: Tx, v: Root, id: string, to: string | null) {
    const touched: string[] = [];
    for (const s of v.map.sources.filter((x) => x.id !== id && v.map.sourceLinks.some((l) => l.from === x.id && l.to === id))) {
      editFm(tx, v, s.id, (fm) => { fm.refs = ((fm.refs as { id: string }[] | undefined) ?? []).flatMap((r) => (r.id === id ? (to ? [{ ...r, id: to }] : []) : [r])); });
      touched.push(s.id);
    }
    for (const p of v.map.problems.filter((x) => x.found === id)) {
      editFm(tx, v, p.id, (fm) => { if (to) fm.found = to; else delete fm.found; });
      touched.push(p.id);
    }
    for (const c of v.collections) {
      const file = v.files.get(c.id)!;
      const hit = editNote(tx, file, (fm) => {
        const themes = (fm.summary as { themes?: { items?: { sessions?: string[] }[] }[] } | undefined)?.themes ?? [];
        let changed = false;
        for (const t of themes) for (const it of t.items ?? []) {
          if (!it.sessions?.includes(id)) continue;
          it.sessions = it.sessions.map((x) => (x === id ? to : x)).filter((x): x is string => !!x);
          changed = true;
        }
        return changed;
      });
      if (hit) touched.push(c.id);
    }
    return touched;
  },
  // インプットを消す。そのノートの知見を指しているところも外す
  rmSource(tx: Tx, v: Root, id: string) {
    const file = v.files.get(id) ?? notFound(`no such source: ${id}`, id);
    if (!v.sourceOf.has(id)) fail(`${id} is not a source`);
    const touched = ops.retargetSource(tx, v, id, null);
    tx.remove(file);
    return { id, touched };
  },
  // インプットの ID を変える。<まとまり>/<短い名前> にするとそのまとまりのフォルダへ、短い名前だけにすると items/<年>/ へ移す。
  // 知見の番号はそのままで、指しているところ（<ID>#<n>）を付け替える
  mvSource(tx: Tx, v: Root, id: string, to: string) {
    const file = v.files.get(id) ?? notFound(`no such source: ${id}`, id);
    if (!v.sourceOf.has(id)) fail(`${id} is not a source`);
    if (!/^[a-z0-9][a-z0-9-]*(\/[a-z0-9][a-z0-9-]*)?$/.test(to)) fail(`the new ID is <short name> or <collection>/<short name> (lowercase letters, digits and hyphens): ${to}`);
    if (to === id) return { id, to, file: path.relative(v.root, file), touched: [] as string[] };
    if (v.sourceOf.has(to)) fail(`duplicate source ID: ${to}`, 'exists');
    const { fm } = readMd(tx, file);
    const note = baseOf(v.map.vocab.medium, String(fm.medium ?? 'article')) === 'note';
    const cid = to.includes('/') ? to.split('/')[0] : null;
    let dest: string;
    if (cid) {
      const c = v.collections.find((x) => x.id === cid) ?? notFound(`no such collection: ${cid}`, cid);
      dest = path.join(v.root, c.dir, note ? 'notes' : '', path.basename(file));
    } else {
      dest = path.join(v.root, LAYOUT.sources, 'items', String(fm.at ?? new Date().toISOString()).slice(0, 4), path.basename(file));
    }
    if (dest !== file && fs.existsSync(dest)) fail(`file already exists: ${dest}`, 'exists');
    editNote(tx, file, (f) => { f.id = to; }, { to: dest });
    const touched = ops.retargetSource(tx, v, id, to);
    return { id, to, file: path.relative(v.root, dest), touched };
  },

};
