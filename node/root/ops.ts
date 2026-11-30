// データフォルダを書き換える命令（つなぐ・結ぶ・項目を変える・足す・名前を変える・まとめる・消す）。どれもトランザクション（tx.ts）の中で呼ぶ

import fs from 'node:fs';
import path from 'node:path';
import { TAKEN } from '../../src/model/source';
import { ACTION_STATUS, PROBLEM_STATUS } from '../../schema/vocab';
import { At } from '../../schema/model';
import { LAYOUT, baseOf, headingsOf, linkRoot, mdFiles, readMd, type Root } from './read';
import type { Tx } from './tx';

import { fail, notFound } from './errors';
const today = () => new Date().toISOString().slice(0, 10);

type Fm = Record<string, unknown>;
type Link = { id: string; kind: string; reason: string };
export const safeName = (name: string) => name.replace(/[\\/:*?"<>|#^[\]]/g, '・').trim();
export const kindOf = (v: Root, id: string) => (v.map.problems.some((p) => p.id === id) ? 'problem' : v.map.actions.some((a) => a.id === id) ? 'action' : v.map.insights.some((i) => i.id === id) ? 'insight' : v.files.has(id) ? 'source' : undefined);

function editFm(tx: Tx, v: Root, id: string, fn: (fm: Fm) => void) {
  const file = v.files.get(id) ?? notFound(`見つからない: ${id}`);
  const { fm, body } = readMd(file);
  fn(fm);
  const k = kindOf(v, id);
  if (k === 'problem' || k === 'action') fm.updated = today();
  tx.writeMd(file, fm, body);
  return file;
}
// 知見はインプットのノートの frontmatter の insights に並ぶ。ref は「インプットの ID#n」
function editInsight(tx: Tx, v: Root, ref: string, fn: (it: Fm, list: Fm[]) => void) {
  const [sid, n] = ref.split('#');
  if (!n) fail(`知見は <インプットの ID>#<n> で指す（例: conf/talk1#1）: ${ref}`);
  const file = v.files.get(sid) ?? notFound(`インプットがない: ${sid}（まとまりの中のインプットは <まとまり>/<短い名前>）`);
  const { fm, body } = readMd(file);
  const list = (fm.insights as Fm[] | undefined) ?? [];
  const it = list.find((x) => String(x.n) === n) ?? notFound(`知見がない: ${ref}`);
  fn(it, list);
  fm.insights = list;
  tx.writeMd(file, fm, body);
}
export function nextId(v: Root, prefix: 'P' | 'A'): string {
  const ids = (prefix === 'P' ? v.map.problems : v.map.actions).map((x) => Number(x.id.slice(1))).filter(Number.isFinite);
  return `${prefix}${String(Math.max(0, ...ids) + 1).padStart(prefix === 'P' ? 2 : 3, '0')}`;
}

export const ops = {
  // 課題どうし（後の課題の before）か、アクションどうし（後のアクションの needs）をつなぐ・外す
  link(tx: Tx, v: Root, later: string, earlier: string, link: { kind?: string; reason?: string } | null) {
    const k = kindOf(v, later);
    if (k !== kindOf(v, earlier) || (k !== 'problem' && k !== 'action')) fail(`課題どうしか、アクションどうしをつなぐ（渡された ID: ${later} と ${earlier}）`);
    if (later === earlier) fail('同じものどうしはつなげない');
    const field = k === 'problem' ? 'before' : 'needs';
    editFm(tx, v, later, (fm) => {
      const xs = ((fm[field] as Link[] | undefined) ?? []).filter((x) => x.id !== earlier);
      if (link) xs.push({ id: earlier, kind: link.kind ?? 'pre', reason: link.reason ?? fail('つなぐ理由（reason）が要る') });
      fm[field] = xs;
    });
    return { later, earlier, field };
  },
  // 知見を課題に結ぶ・外す
  tag(tx: Tx, v: Root, ref: string, add: string[], remove: string[] = []) {
    let out: string[] = [];
    editInsight(tx, v, ref, (it) => {
      const cur = new Set((it.problems as string[] | undefined) ?? []);
      for (const p of add) cur.add(p);
      for (const p of remove) cur.delete(p);
      out = [...cur];
      if (out.length) it.problems = out;
      else delete it.problems;
    });
    return { id: ref, problems: out };
  },
  // frontmatter の 1 項目を変える。文章は本文で直すので、ここでは扱わない
  set(tx: Tx, v: Root, id: string, field: string, value: string | string[] | undefined) {
    // 変えられる項目は種類ごとに決める（課題に kind を書くような誤りを入れない）
    const k = v.collections.some((c) => c.id === id) ? 'collection' : kindOf(v, id);
    const ALLOWED: Record<string, string[]> = {
      problem: ['area', 'origin', 'status', 'groups', 'found'],
      action: ['kind', 'origin', 'status', 'problem', 'also', 'basis', 'groups'],
      source: ['groups', 'at', 'taken_at', 'taken', 'title', 'org', 'who', 'url', 'action'],
    };
    if (!k) notFound(`見つからない: ${id}`);
    if (k === 'insight') fail(`知見の項目は insight set で変える: ${id}`);
    const allowed = ALLOWED[k as string] ?? [];
    if (!allowed.includes(field)) fail(allowed.length ? `${id} で変えられる項目: ${allowed.join(', ')}（文章は本文で直す。知見と課題は tag）` : `${id}（${k}）は set で変えられない。ファイルを直接直す`);
    if ((field === 'at' || field === 'taken_at') && value && (typeof value !== 'string' || !At.safeParse(value).success)) fail(`${field} は YYYY-MM-DD か、時差つきの日時 YYYY-MM-DDTHH:MM+09:00: ${value}`);
    if (field === 'taken' && value && !(String(value) in TAKEN)) fail(`受け取り方の値: ${Object.keys(TAKEN).join(', ')}`);
    if (field === 'action' && value && !v.map.actions.some((x) => x.id === value)) notFound(`アクションがない: ${value}`, String(value));
    if (field === 'status' && value) {
      const ok = Object.keys(k === 'action' ? ACTION_STATUS : PROBLEM_STATUS);
      if (typeof value !== 'string' || !ok.includes(value)) fail(`状態の値: ${ok.join(', ')}`);
    }
    editFm(tx, v, id, (fm) => { fm[field] = Array.isArray(value) ? (value.length ? value : undefined) : value || undefined; });
    return { id, field, value };
  },
  // 知見の項目を変える（kind・author・verify・groups・text・who）。groups はカンマ区切り
  setInsight(tx: Tx, v: Root, ref: string, field: string, value: string | undefined) {
    if (!['kind', 'author', 'verify', 'groups', 'text', 'who'].includes(field)) fail(`知見で変えられる項目: kind, author, verify, groups, text, who`);
    if (field === 'text' && !value) fail('知見の文は空にできない');
    const v2 = field === 'groups' ? (value ?? '').split(',').map((x) => x.trim()).filter(Boolean) : value;
    editInsight(tx, v, ref, (it) => { if (Array.isArray(v2) ? v2.length : v2) it[field] = v2; else delete it[field]; });
    return { id: ref, field, value };
  },
  newProblem(tx: Tx, v: Root, a: { name: string; area: string; now: string[]; why?: string; origin?: string }) {
    if (!a.now.length) fail('今の状態（now）が要る');
    const id = nextId(v, 'P');
    const file = path.join(v.root, LAYOUT.problems, `${id} ${safeName(a.name)}.md`);
    const H = headingsOf(v.config);
    tx.writeMd(file, { id, area: a.area, origin: a.origin ?? 'ai', updated: today() }, `# ${a.name}\n\n## ${H.now}\n\n${a.now.map((t) => `- ${t}`).join('\n')}\n${a.why ? `\n## ${H.why}\n\n${a.why}\n` : ''}`);
    return { id, file: path.relative(v.root, file) };
  },
  newAction(tx: Tx, v: Root, a: { name: string; problem: string; kind: string; also?: string[]; basis?: string[]; check?: string; done?: string; why?: string; origin?: string }) {
    const id = nextId(v, 'A');
    const file = path.join(v.root, LAYOUT.actions, `${id} ${safeName(a.name)}.md`);
    const H = headingsOf(v.config);
    tx.writeMd(file, { id, kind: a.kind, origin: a.origin ?? 'ai', problem: a.problem, also: a.also, basis: a.basis, updated: today() }, `# ${a.name}\n\n## ${H.check}\n\n${a.check ?? ''}\n\n## ${H.done}\n\n${a.done ?? ''}\n\n## ${H.reason}\n\n${a.why ?? ''}\n`);
    return { id, file: path.relative(v.root, file) };
  },
  // インプットのノートの枠を作る。まとまりの中なら <まとまり>/（メモは notes/）、まとまりのないインプットは items/<年>/ に置く
  // 日時は --at（インプットそのものの日時）と --taken-at（受け取った日）。イベントの中で時刻のある日時を持つと、セッションになる（ADR-0016）
  // 試した結果は、メモの記録（--type record）に --action を付けて残す（ADR-0015）
  addSource(tx: Tx, v: Root, a: { medium: string; title: string; id: string; collection?: string; type?: string; taken?: string; at?: string; takenAt?: string; file?: string; url?: string; org?: string; who?: string; action?: string }) {
    const media = v.map.vocab.medium.map((e) => e.id);
    if (!media.includes(a.medium)) fail(`媒体の値: ${media.join(', ')}（足すなら chiken.yaml の vocab.medium）`);
    const note = baseOf(v.map.vocab.medium, a.medium) === 'note';
    if (!note && !a.taken) fail(`--taken が要る（${Object.keys(TAKEN).join(', ')}）`);
    if (a.taken && !(a.taken in TAKEN)) fail(`受け取り方の値: ${Object.keys(TAKEN).join(', ')}`);
    if (!/^[a-z0-9][a-z0-9-]*$/.test(a.id)) fail(`--id は英小文字と数字とハイフン: ${a.id}`);
    if (a.action && (!note || a.type !== 'record')) fail('--action はメモの記録（source add note --type record）に付ける');
    if (a.action && !v.map.actions.some((x) => x.id === a.action)) notFound(`アクションがない: ${a.action}`);
    for (const [k, x] of [['--at', a.at], ['--taken-at', a.takenAt]] as const) if (x && !At.safeParse(x).success) fail(`${k} は YYYY-MM-DD か、時差つきの日時 YYYY-MM-DDTHH:MM+09:00: ${x}`);
    let file: string;
    let id: string;
    const name = `${safeName(a.file ?? a.title)}.md`;
    if (a.collection) {
      const b = v.collections.find((x) => x.id === a.collection) ?? notFound(`まとまりがない: ${a.collection}（使えるまとまり: ${v.collections.map((x) => x.id).join(', ') || 'なし'}）`);
      if (a.at?.includes('T') && b.dates?.length && !b.dates.includes(a.at.slice(0, 10))) fail(`${b.id} の dates に ${a.at.slice(0, 10)} がない（_index.md の dates: ${b.dates.join(', ')}）`);
      id = `${b.id}/${a.id}`;
      file = path.join(v.root, b.dir, note ? 'notes' : '', name);
    } else {
      id = a.id;
      file = path.join(v.root, LAYOUT.sources, 'items', (a.at ?? today()).slice(0, 4), name);
    }
    if (v.sourceOf.has(id)) fail(`インプットの ID が重なる: ${id}`, 'exists');
    if (fs.existsSync(file)) fail(`ファイルがすでにある: ${file}`, 'exists');
    tx.writeMd(file, { id, medium: a.medium, type: a.type, taken: note ? undefined : a.taken, title: a.title, org: a.org, who: a.who, at: a.at, taken_at: a.takenAt, url: a.url, action: a.action }, `# ${a.title}\n`);
    return { id, file: path.relative(v.root, file) };
  },
  addInsight(tx: Tx, v: Root, sid: string, a: { text: string; kind: string; author: string; who?: string; problems?: string[]; verify?: string }) {
    const file = v.files.get(sid) ?? notFound(`インプットがない: ${sid}`);
    const { fm, body } = readMd(file);
    const list = (fm.insights as Fm[] | undefined) ?? [];
    const n = Math.max(0, ...list.map((x) => Number(x.n) || 0)) + 1;
    list.push(Object.fromEntries(Object.entries({ n, ...a, problems: a.problems?.length ? a.problems : undefined }).filter(([, x]) => x !== undefined)));
    fm.insights = list;
    tx.writeMd(file, fm, body);
    return { id: `${sid}#${n}` };
  },
  // 課題・アクションの名前を変える。本文の 1 行目の見出しとファイル名を変え、データフォルダの中の wiki リンクを張り替える。ID は変えない。
  // origin: self の名前は本人の言葉なので、force を付けたときだけ変える
  rename(tx: Tx, v: Root, id: string, name: string, force = false) {
    const k = kindOf(v, id);
    if (k !== 'problem' && k !== 'action') fail('名前を変えられるのは課題とアクション');
    const item = k === 'problem' ? v.map.problems.find((p) => p.id === id)! : v.map.actions.find((a) => a.id === id)!;
    if (item.origin === 'self' && !force) fail(`${id} は本人が付けた名前（origin: self）。変えるなら force を付ける`);
    const file = v.files.get(id)!;
    const { fm, body } = readMd(file);
    if (!/^#\s+.+$/m.test(body)) fail(`${id} の本文に見出しがない`);
    const to = path.join(path.dirname(file), `${id} ${safeName(name)}.md`);
    fm.updated = today();
    const nextBody = body.replace(/^#\s+.+$/m, `# ${name}`);
    if (to !== file) { if (fs.existsSync(to)) fail(`ファイルがすでにある: ${to}`); tx.remove(file); }
    tx.writeMd(to, fm, nextBody);
    // wiki リンクは linkBase からの相対パスで書いてある
    const base = linkRoot(v.root, v.config);
    const oldRef = path.relative(base, file).replace(/\.md$/, '');
    const newRef = path.relative(base, to).replace(/\.md$/, '');
    const relinked: string[] = [];
    if (oldRef !== newRef) {
      for (const f of mdFiles(v.root)) {
        if (f === to || f.includes(`${path.sep}.chiken${path.sep}`)) continue;
        const text = fs.readFileSync(f, 'utf8');
        if (!text.includes(`[[${oldRef}`)) continue;
        tx.writeRaw(f, text.split(`[[${oldRef}`).join(`[[${newRef}`));
        relinked.push(path.relative(v.root, f));
      }
    }
    return { id, name, file: path.relative(v.root, to), relinked };
  },
  // 同じインプットの中で重なる知見を 1 件にまとめる。drop の課題を keep に足し、drop を根拠にしていたアクションを keep に付け替えて、drop を消す
  merge(tx: Tx, v: Root, keep: string, drop: string) {
    if (keep === drop) fail('残す知見と消す知見が同じ');
    if (keep.split('#')[0] !== drop.split('#')[0]) fail('まとめられるのは同じインプットの知見だけ');
    const d = v.map.insights.find((i) => i.id === drop) ?? notFound(`知見がない: ${drop}`);
    ops.tag(tx, v, keep, d.problems);
    for (const a of v.map.actions.filter((x) => x.basis?.includes(drop))) {
      editFm(tx, v, a.id, (fm) => { fm.basis = [...new Set(((fm.basis as string[]) ?? []).map((x) => (x === drop ? keep : x)))]; });
    }
    editInsight(tx, v, drop, (it, list) => { list.splice(list.indexOf(it), 1); });
    return { keep, drop, problems: [...new Set([...(v.map.insights.find((i) => i.id === keep)?.problems ?? []), ...d.problems])] };
  },
  // 課題・アクション・知見を消し、ほかから指しているところも外す。課題を主な課題にしているアクションがあれば止める
  rm(tx: Tx, v: Root, id: string) {
    const k = kindOf(v, id);
    const m = v.map;
    const touchedIds: string[] = [];
    if (k === 'problem') {
      const owners = m.actions.filter((a) => a.problem === id).map((a) => a.id);
      if (owners.length) fail(`${id} を主な課題にしているアクションがある: ${owners.join(' ')}（先に付け替えるか消す）`);
      for (const p of m.problemLinks.filter((l) => l.up === id)) { editFm(tx, v, p.down, (fm) => { fm.before = ((fm.before as Link[]) ?? []).filter((x) => x.id !== id); }); touchedIds.push(p.down); }
      for (const a of m.actions.filter((x) => x.also?.includes(id))) { editFm(tx, v, a.id, (fm) => { fm.also = ((fm.also as string[]) ?? []).filter((x) => x !== id); }); touchedIds.push(a.id); }
      for (const i of m.insights.filter((x) => x.problems.includes(id))) { ops.tag(tx, v, i.id, [], [id]); touchedIds.push(i.id); }
      tx.remove(v.files.get(id)!);
    } else if (k === 'action') {
      for (const l of m.actionLinks.filter((x) => x.from === id)) { editFm(tx, v, l.to, (fm) => { fm.needs = ((fm.needs as Link[]) ?? []).filter((x) => x.id !== id); }); touchedIds.push(l.to); }
      tx.remove(v.files.get(id)!);
    } else if (k === 'insight') {
      for (const a of m.actions.filter((x) => x.basis?.includes(id))) { editFm(tx, v, a.id, (fm) => { fm.basis = ((fm.basis as string[]) ?? []).filter((x) => x !== id); }); touchedIds.push(a.id); }
      editInsight(tx, v, id, (it, list) => { list.splice(list.indexOf(it), 1); });
    } else fail(`消せるのは課題・アクション・知見: ${id}`);
    return { id, kind: k, touched: touchedIds };
  },
};
