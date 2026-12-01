// chiken の CLI。データフォルダを、一覧・検索・追加・つながりの付け外し・点検する。
// 人はエディタで文章を、編集モードでつながりを、AI はこの CLI で ID とつながりを扱う（docs/data-layout.md「編集の入口」）。
//
//   pnpm chiken [--root <データフォルダ>] [--json] [--dry-run] [--force] <名詞> <動詞> …
//
// 命令は「名詞 動詞」（problem add、insight set）と、種類をまたぐ命令（show、link、check、build）に分ける（ADR-0017）。
// 0.1 の書き方（new problem、ls problems、set <ID>…）は 0.x の間は別名として動かし、新しい書き方を案内する。
// --json はすべての命令で同じ封筒 {version, ok, data, error, check} を返す。封筒の version が変わらない限り形を壊さない。
// 書き換える命令は node/root/tx.ts のトランザクションで流す。書き換える前のファイルを <データフォルダ>/.chiken/history/<日時>/ にバックアップし、書き換えた後に点検し、エラーが増えたら戻す。

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { buildExports } from './export/build';
import { releaseZip } from './export/release';
import { serve } from './serve';
import { runCheck, type CheckResult, type Finding } from './root/check';
import { ChikenError, EXIT, type ErrorCode } from './root/errors';
import * as agents from './agents';
import { kindOf, ops } from './root/ops';
import { LAYOUT, readRoot, type Root } from './root/read';
import { transact, type Tx } from './root/tx';
import { initRoot } from './root/init';
import { migrate } from './root/migrate';
import { REPO } from './lib/paths';
import { execFileSync } from 'node:child_process';

// JSON の封筒の版。形を壊すときだけ上げる
const VERSION = 1;

// ---- 引数 ----

const argv = process.argv.slice(2);
// 値を取らないフラグ。後ろの引数を値として扱わない
const BOOL = new Set(['json', 'force', 'edit', 'help', 'version', 'dry-run', 'add', 'remove', 'insights']);
// どの命令でも受け付けるオプション
const GLOBAL = ['root', 'json', 'force', 'dry-run', 'help', 'version'];
const flags = new Map<string, string | true>();
const pos: string[] = [];
for (let i = 0; i < argv.length; i++) {
  const a = argv[i];
  if (a === '-h') { flags.set('help', true); continue; }
  if (a === '-V') { flags.set('version', true); continue; }
  if (a.startsWith('--')) {
    const eq = a.indexOf('=');
    const k = eq < 0 ? a.slice(2) : a.slice(2, eq);
    const v = eq < 0 ? undefined : a.slice(eq + 1);
    if (v !== undefined) flags.set(k, v);
    else if (!BOOL.has(k) && argv[i + 1] !== undefined && !argv[i + 1].startsWith('--')) flags.set(k, argv[++i]);
    else flags.set(k, true);
  } else pos.push(a);
}
const flag = (k: string) => { const v = flags.get(k); return typeof v === 'string' ? v : undefined; };
const json = flags.has('json');
const list = (v?: string) => (v ? v.split(',').map((x) => x.trim()).filter(Boolean) : []);
const usage = (msg: string): never => { throw new ChikenError('usage', msg); };
const need = (k: string, what: string) => flag(k) ?? usage(`--${k}（${what}）が要る`);

let rootOverride: string | null = null; // apply の dry-run は、データフォルダの写しで流す
function findRoot(): string {
  if (rootOverride) return rootOverride;
  const given = flag('root') ?? process.env.CHIKEN_ROOT;
  if (given) {
    const dir = path.resolve(given);
    if (!fs.existsSync(dir)) throw new ChikenError('not_found', `データフォルダがない: ${dir}`);
    if (!fs.existsSync(path.join(dir, LAYOUT.config))) throw new ChikenError('not_found', `${LAYOUT.config} がない。chiken のデータフォルダか確かめる（新しく作るなら chiken init）: ${dir}`);
    return dir;
  }
  let dir = process.cwd();
  while (true) {
    if (fs.existsSync(path.join(dir, LAYOUT.config))) return dir;
    if (fs.existsSync(path.join(dir, 'chiken', LAYOUT.config))) return path.join(dir, 'chiken');
    const up = path.dirname(dir);
    if (up === dir) throw new ChikenError('not_found', 'chiken のデータフォルダが見つからない。--root か CHIKEN_ROOT で渡す');
    dir = up;
  }
}

// ---- 出力 ----

const finding = (f: Finding) => ({ code: f.code, level: f.level, ...(f.id ? { id: f.id } : {}), message: f.msg });
// JSON の封筒（ADR-0017）。data は命令ごとの中身、error は失敗の理由、check は点検の結果
function emit(ok: boolean, data: unknown, extra: { error?: { code: string; message: string; id?: string; file?: string }; check?: { rolledBack: boolean; findings: ReturnType<typeof finding>[] } } = {}) {
  console.log(JSON.stringify({ version: VERSION, ok, data: data ?? null, ...extra }, null, 2));
}
const out = (human: string, data: unknown) => (json ? emit(true, data) : console.log(human));
// 進みの表示。--json のときは標準出力を封筒だけにするため、標準エラーに書く
const log = (s: string) => (json ? console.error(s) : console.log(s));

function printCheck(c: CheckResult) {
  const errors = c.findings.filter((x) => x.level === 'error').length;
  if (json) {
    emit(c.ok, { errors, warnings: c.findings.length - errors }, { ...(c.ok ? {} : { error: { code: 'check_failed', message: `点検でエラーが ${errors} 件ある` } }), check: { rolledBack: false, findings: c.findings.map(finding) } });
  } else {
    console.log([...c.findings.map((x) => `${x.level === 'error' ? 'エラー' : '警告  '} ${x.msg}`), `エラー ${errors}、警告 ${c.findings.length - errors}`].join('\n'));
  }
  if (!c.ok) process.exitCode = EXIT.check_failed;
}

// dry-run のときに、変わるファイルと変わる行を見せる
function showPlan(root: string, planned: Tx['planned'], head: string, result: unknown) {
  const files = planned.map((p) => ({ file: path.relative(root, p.file), before: p.before, after: p.after }));
  if (json) return emit(true, { result, changed: planned.length > 0, dryRun: true, planned: files });
  console.log(`dry-run: ${head}`);
  if (!planned.length) return console.log('変わるファイルはない');
  const lines: string[] = [];
  for (const p of planned) {
    const rel = path.relative(root, p.file);
    if (p.before === null) { lines.push(`+ ${rel}（作る）`); continue; }
    if (p.after === null) { lines.push(`- ${rel}（消す）`); continue; }
    lines.push(`~ ${rel}`);
    const b = p.before.split('\n');
    const a = p.after.split('\n');
    const bs = new Set(b);
    const as = new Set(a);
    for (const l of b) if (!as.has(l)) lines.push(`    - ${l}`);
    for (const l of a) if (!bs.has(l)) lines.push(`    + ${l}`);
  }
  console.log([...lines, `（dry-run。${planned.length} ファイル。書いていない）`].join('\n'));
}

// apply の中では、書き換えをその場で同じトランザクションに流し、結果を集める
let applying: { tx: Tx; results: unknown[] } | null = null;

// 書き換えの命令を 1 回のトランザクションとして流し、点検でエラーが増えたら戻す（--force なら残す）
function write<R>(fn: (tx: Tx, v: Root) => R, human: (r: R) => string) {
  if (applying) { applying.results.push(fn(applying.tx, readRoot(applying.tx.root))); return; }
  const root = findRoot();
  if (flags.has('dry-run')) {
    const d = transact(root, fn, { dryRun: true });
    return showPlan(root, d.planned, human(d.result), d.result);
  }
  const r = transact(root, fn, { force: flags.has('force') });
  if (r.check) {
    // この書き換えで増えたエラーだけを出す（もとからあるエラーと警告は chiken check で見る）
    const message = r.rolledBack ? 'この書き換えでエラーが増えたので、書き換えを戻した（残すなら --force）' : `エラーが増えたが --force なので残した。書き換える前のファイルは ${r.history} にある`;
    if (json) emit(false, r.rolledBack ? null : r.result, { error: { code: r.rolledBack ? 'rolled_back' : 'check_failed', message }, check: { rolledBack: r.rolledBack, findings: r.introduced.map(finding) } });
    else console.error([...r.introduced.map((x) => `エラー ${x.msg}`), message].join('\n'));
    process.exitCode = EXIT.rolled_back;
    return;
  }
  const data = r.result && typeof r.result === 'object' && !Array.isArray(r.result) ? { ...r.result, changed: r.changed } : { result: r.result, changed: r.changed };
  done(r.changed ? human(r.result) : `${human(r.result)}（変わったものはない）`, data, r.warned);
}

// 書き換えが通ったときの出力。この書き換えで増えた警告があれば添える（もとからある警告は chiken check で見る）
function done(human: string, data: unknown, warned: Finding[]) {
  if (json) return emit(true, data, warned.length ? { check: { rolledBack: false, findings: warned.map(finding) } } : {});
  console.log([human, ...warned.map((x) => `警告   ${x.msg}（この書き換えで増えた）`)].join('\n'));
}

function cloneCommit(): { commit: string; dirty: boolean } | null {
  if (!fs.existsSync(path.join(REPO, '.git'))) return null;
  try {
    const git = (...a: string[]) => execFileSync('git', ['-C', REPO, ...a], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
    return { commit: git('rev-parse', '--short', 'HEAD'), dirty: git('status', '--porcelain').length > 0 };
  } catch {
    return null;
  }
}

// ---- 命令 ----

interface Cmd {
  write?: boolean; // データフォルダを書き換える命令（apply で流せる）
  usage: string; // 使い方（名詞と動詞を除く）
  about: string;
  flags?: string[]; // この命令が受け付けるオプション（GLOBAL を除く）
  max?: number; // 位置引数の数の上限（既定 0）。Infinity は文として後ろを全部使う
  examples?: string[];
  run: () => void;
}

let args: string[] = [];
let aliasNew = false; // 0.1 の new から来たか（--origin を省くと ai にする）
const root = () => findRoot();
const v = () => readRoot(root());
const arg = (i: number, what: string) => args[i] ?? usage(`${what}が要る`);
const rel = (vv: Root, id: string) => path.relative(vv.root, vv.files.get(id)!);
// 新しい add は --origin を省けない（AI が足したものを自分のものと取り違えないため）。0.1 の new は省くと ai
const originOf = () => {
  const x = flag('origin') ?? (aliasNew ? 'ai' : usage('--origin（self か ai）が要る。自分で出したものは self、AI が出したものは ai'));
  if (x !== 'self' && x !== 'ai') usage(`--origin は self か ai: ${x}`);
  return x;
};
const KIND_WORD = { problem: '課題', action: 'アクション', source: 'インプット', insight: '知見' } as const;
const ofKind = (id: string, k: keyof typeof KIND_WORD) => {
  const got = kindOf(v(), id);
  if (!got) throw new ChikenError('not_found', `見つからない: ${id}`, id);
  if (got !== k) usage(`${id} は${KIND_WORD[got]}（chiken ${got} …）`);
  return id;
};
// カンマ区切りで持つ項目と、今の値
const LISTS: Record<'problem' | 'action' | 'source', string[]> = { problem: ['groups'], action: ['also', 'basis', 'groups'], source: ['groups'] };
function currentList(vv: Root, k: 'problem' | 'action' | 'source', id: string, field: string): string[] {
  const m = vv.map;
  const o = (k === 'problem' ? m.problems.find((x) => x.id === id) : k === 'action' ? m.actions.find((x) => x.id === id) : m.insightSources.find((x) => x.id === id)) as Record<string, unknown> | undefined;
  return Array.isArray(o?.[field]) ? (o[field] as string[]) : [];
}
const setCmd = (k: 'problem' | 'action' | 'source', fields: string, examples: string[]): Cmd => ({
  write: true,
  usage: '<ID> <項目> <値> [--add | --remove]',
  about: `frontmatter の項目を 1 つ変える。項目: ${fields}。カンマ区切りの項目（${LISTS[k].join('・')}）は、値で置き換える。--add は今の値に足し、--remove は今の値から外す。値を空にすると外す`,
  flags: ['add', 'remove'],
  max: Infinity,
  examples,
  run: () => {
    const id = ofKind(arg(0, 'ID '), k);
    const field = arg(1, '項目');
    const value = args.slice(2).join(' ');
    const isList = LISTS[k].includes(field);
    const mode = flags.has('add') ? 'add' : flags.has('remove') ? 'remove' : null;
    if (mode && flags.has('add') && flags.has('remove')) usage('--add と --remove は一緒に使えない');
    if (mode && !isList) usage(`--${mode} はカンマ区切りの項目（${LISTS[k].join('・')}）にだけ使える`);
    if (mode && !list(value).length) usage(`--${mode} には値が要る`);
    return write((tx, vv) => {
      const cur = isList ? currentList(vv, k, id, field) : [];
      const next = mode === 'add' ? [...cur, ...list(value).filter((x) => !cur.includes(x))] : mode === 'remove' ? cur.filter((x) => !list(value).includes(x)) : isList ? list(value) : value;
      return ops.set(tx, vv, id, field, next);
    }, (r) => `${id}.${field} = ${(Array.isArray(r.value) ? r.value.join(',') : r.value) || '（外した）'}`);
  },
});
const renameCmd = (k: 'problem' | 'action'): Cmd => ({
  write: true,
  usage: '<ID> <新しい名前>',
  about: '見出しとファイル名を変え、データフォルダの中の wiki リンクを張り替える。ID は変えない。origin: self の名前は --force が要る',
  max: Infinity,
  run: () => {
    const id = ofKind(arg(0, 'ID '), k);
    const name = args.slice(1).join(' ') || usage('新しい名前が要る');
    return write((tx, vv) => ops.rename(tx, vv, id, name, flags.has('force')), (r) => `${r.id} → ${r.file}${r.relinked.length ? `（リンクを張り替えた: ${r.relinked.join('、')}）` : ''}`);
  },
});
const rmCmd = (k: 'problem' | 'action' | 'insight'): Cmd => ({
  write: true,
  usage: k === 'insight' ? '<インプット>#<n>' : '<ID>',
  about: `${KIND_WORD[k]}を消し、ほかから指しているところも外す`,
  max: 1,
  run: () => {
    const id = ofKind(arg(0, 'ID '), k);
    return write((tx, vv) => ops.rm(tx, vv, id), (r) => `消した: ${r.id}${r.touched.length ? `（指していたところを外した: ${r.touched.join(' ')}）` : ''}`);
  },
});

const CMDS: Record<string, Cmd> = {
  'problem add': {
    write: true,
    usage: '--name … --area <領域> --now …（カンマ区切りで複数） --origin self|ai [--why …]',
    about: '課題を足す。ID を振り、本文の「今の状態」（と「なぜ課題と見たか」）を書く',
    flags: ['name', 'area', 'now', 'why', 'origin'],
    examples: ['chiken problem add --name "リリースの日を選べない" --area release --now "週に 1 回だけ出せる" --origin self'],
    run: () => {
      const a = { name: need('name', '名前'), area: need('area', '領域'), now: list(need('now', '今の状態。カンマ区切りで複数')), why: flag('why'), origin: originOf() };
      return write((tx, vv) => ops.newProblem(tx, vv, a), (r) => `作った: ${r.id} ${r.file}`);
    },
  },
  'problem ls': {
    usage: '[--area <領域>] [--status open|resolved|parked]',
    about: '課題の一覧',
    flags: ['area', 'status'],
    run: () => {
      const xs = v().map.problems.filter((p) => (!flag('area') || p.area === flag('area')) && (!flag('status') || p.status === flag('status')));
      return out(['# ID  領域  状態  出どころ（AI は AI の提案）  名前', ...xs.map((p) => `${p.id}  ${p.area.padEnd(8)} ${p.status.padEnd(8)} ${p.origin === 'ai' ? 'AI  ' : '    '}${p.name}`)].join('\n'), xs.map(({ id, area, origin, status, name }) => ({ id, area, origin, status, name })));
    },
  },
  'problem set': setCmd('problem', 'area・origin・status（open|resolved|parked）・groups・found', ['chiken problem set P03 status resolved', 'chiken problem set P03 groups private']),
  'problem rename': renameCmd('problem'),
  'problem rm': rmCmd('problem'),
  'action add': {
    write: true,
    usage: '--name … --problem <課題> --kind study|try|change --origin self|ai [--basis <知見>,…] [--also <課題>,…] [--check …] [--done …] [--why …]',
    about: 'アクションを足す。ID を振り、本文の「確かめること」「終わりの条件」「効きそうな理由」の枠を書く',
    flags: ['name', 'problem', 'kind', 'origin', 'also', 'basis', 'check', 'done', 'why'],
    examples: ['chiken action add --name "1 画面だけ API に切り出す" --problem P01 --kind try --basis conf/talk1#1 --origin ai --why "小さく始められる"'],
    run: () => {
      const a = { name: need('name', '名前'), problem: need('problem', '主な課題'), kind: need('kind', 'study|try|change'), also: list(flag('also')), basis: list(flag('basis')), check: flag('check'), done: flag('done'), why: flag('why'), origin: originOf() };
      return write((tx, vv) => ops.newAction(tx, vv, a), (r) => `作った: ${r.id} ${r.file}`);
    },
  },
  'action ls': {
    usage: '[--problem <課題>] [--kind study|try|change] [--status idea|doing|done|dropped]',
    about: 'アクションの一覧',
    flags: ['problem', 'kind', 'status'],
    run: () => {
      const xs = v().map.actions.filter((a) => (!flag('problem') || a.problem === flag('problem')) && (!flag('kind') || a.kind === flag('kind')) && (!flag('status') || a.status === flag('status')));
      return out(['# ID  主な課題  種類  状態  詳細の有無  名前', ...xs.map((a) => `${a.id}  ${a.problem}  ${a.kind.padEnd(6)} ${a.status.padEnd(8)} ${a.doc ? '詳細 ' : '     '}${a.name}`)].join('\n'), xs.map(({ id, problem, kind, origin, status, name, also, basis, doc }) => ({ id, problem, kind, origin, status, name, also, basis, detailed: !!doc })));
    },
  },
  'action set': setCmd('action', 'kind・origin・status（idea|doing|done|dropped）・problem・also・basis・groups', ['chiken action set A012 status doing', 'chiken action set A012 basis conf/talk1#2,conf/talk2#1']),
  'action rename': renameCmd('action'),
  'action rm': rmCmd('action'),
  'source add': {
    write: true,
    usage: '<媒体> --id <短い名前> --title … --taken live|watched|read|skimmed [--collection <まとまり>] [--at <日時>] [--taken-at <日>] [--type <メモの種別>] [--action <アクション>] [--url …] [--org …] [--who …] [--file <ファイル名>]',
    about: 'インプットのノートの枠を作る。日時は 2026-11-26 か、時差つきの 2026-11-26T10:40+09:00。媒体が note なら --taken は要らない。イベントの中で時刻のある日時を付けると、セッションになる。試した結果は note --type record --action <アクション> で残す',
    flags: ['id', 'title', 'taken', 'collection', 'type', 'at', 'taken-at', 'action', 'url', 'org', 'who', 'file'],
    max: 1,
    examples: [
      'chiken source add talk --collection conf --id talk3 --title "三本目" --taken live --at 2026-01-09T13:00+09:00',
      'chiken source add article --id online-ddl --title "オンラインのスキーマ変更" --taken read --at 2026-01-05 --url https://example.com/a',
      'chiken source add note --id try1 --title "1 画面を切り出した結果" --type record --action A001 --at 2026-01-20',
    ],
    run: () => {
      const medium = arg(0, '媒体（talk・article・video・podcast・book・paper・doc・note・interview・meeting か、vocab で足した値）');
      const a = { medium, title: need('title', '題'), id: need('id', '英小文字と数字とハイフンの短い名前'), collection: flag('collection'), type: flag('type'), taken: flag('taken'), at: flag('at'), takenAt: flag('taken-at'), file: flag('file'), url: flag('url'), org: flag('org'), who: flag('who'), action: flag('action') };
      return write((tx, vv) => ops.addSource(tx, vv, a), (r) => `作った: ${r.id} ${r.file}`);
    },
  },
  'source ls': {
    usage: '[--collection <まとまり>] [--medium <媒体>]',
    about: 'インプットの一覧',
    flags: ['collection', 'medium'],
    run: () => {
      const vv = v();
      const xs = vv.map.insightSources.filter((s) => (!flag('collection') || s.collection === flag('collection')) && (!flag('medium') || s.medium === flag('medium')))
        .map((s) => ({ id: s.id, collection: s.collection ?? null, medium: s.medium ?? null, at: s.at ?? null, session: !!s.session, insights: vv.map.insights.filter((i) => i.source === s.id).length, file: rel(vv, s.id) }));
      return out(['# インプット  知見の数  ファイル', ...xs.map((s) => `${s.id.padEnd(32)} ${String(s.insights).padStart(3)}  ${s.file}`)].join('\n'), xs);
    },
  },
  'source set': setCmd('source', 'groups・at・taken_at・taken・title・org・who・url・action・sum（概要）・take（持ち帰ったこと）', ['chiken source set conf/talk1 taken_at 2026-02-01']),
  'insight add': {
    write: true,
    usage: '<インプット> --text … --kind fact|impression --author self|external|ai [--problems P01,P02] [--who …] [--verify …]',
    about: '知見を足す。番号 n はノートの中で振り、外からは <インプット>#<n> で指す',
    flags: ['text', 'kind', 'author', 'who', 'problems', 'verify'],
    max: 1,
    examples: ['chiken insight add conf/talk1 --text "画面ごとに移すと戻しやすい" --kind fact --author external --problems P01'],
    run: () => {
      const sid = arg(0, 'インプットの ID ');
      const a = { text: need('text', '文'), kind: need('kind', 'fact|impression'), author: need('author', 'self|external|ai'), who: flag('who'), problems: list(flag('problems')), verify: flag('verify') };
      return write((tx, vv) => ops.addInsight(tx, vv, sid, a), (r) => `足した: ${r.id}`);
    },
  },
  'insight ls': {
    usage: '[--problem <課題>] [--source <インプット>]',
    about: '知見の一覧',
    flags: ['problem', 'source'],
    run: () => {
      const xs = v().map.insights.filter((i) => (!flag('problem') || i.problems.includes(flag('problem')!)) && (!flag('source') || i.source === flag('source')));
      return out(['# 知見  [手がかりになる課題]  文', ...xs.map((i) => `${i.id}  [${i.problems.join(',')}]  ${i.text.slice(0, 60)}`)].join('\n'), xs);
    },
  },
  'insight set': {
    write: true,
    usage: '<インプット>#<n> kind|author|text|who|verify|groups <値>',
    about: '知見の項目を変える。課題との結び付きは tag で変える',
    max: Infinity,
    run: () => {
      const ref = arg(0, '知見（<インプット>#<n>）');
      const field = arg(1, '項目');
      return write((tx, vv) => ops.setInsight(tx, vv, ref, field, args.slice(2).join(' ') || undefined), (r) => `${r.id}.${r.field} = ${r.value ?? '（外した）'}`);
    },
  },
  'insight merge': {
    write: true,
    usage: '<残す知見> <消す知見>',
    about: '同じインプットの中の重なる知見をまとめる。消す知見の課題と、それを根拠にするアクションを、残す知見に移す',
    max: 2,
    run: () => {
      const keep = arg(0, '残す知見');
      const drop = arg(1, '消す知見');
      return write((tx, vv) => ops.merge(tx, vv, keep, drop), (r) => `まとめた: ${r.drop} → ${r.keep} [${r.problems.join(',')}]`);
    },
  },
  'insight rm': rmCmd('insight'),
  'source rm': {
    write: true,
    usage: '<インプット>',
    about: 'インプットのノートを消し、その知見を指しているところ（アクションの根拠、課題の気づいたインプット、まとまりのまとめ）も外す',
    max: 1,
    run: () => {
      const id = ofKind(arg(0, 'インプットの ID '), 'source');
      return write((tx, vv) => ops.rmSource(tx, vv, id), (r) => `消した: ${r.id}${r.touched.length ? `（指していたところを外した: ${r.touched.join(' ')}）` : ''}`);
    },
  },
  'source mv': {
    write: true,
    usage: '<インプット> <新しい ID>',
    about: 'インプットの ID を変える。<まとまり>/<短い名前> にするとそのまとまりのフォルダへ、短い名前だけにすると items/<年>/ へ移す。知見を指しているところも付け替える',
    max: 2,
    examples: ['chiken source mv fowler-talk conf/keynote'],
    run: () => {
      const id = ofKind(arg(0, 'インプットの ID '), 'source');
      const to = arg(1, '新しい ID ');
      return write((tx, vv) => ops.mvSource(tx, vv, id, to), (r) => `${r.id} → ${r.to}  ${r.file}${r.touched.length ? `（付け替えた: ${r.touched.join(' ')}）` : ''}`);
    },
  },
  'collection add': {
    write: true,
    usage: '--id <短い名前> --name … --kind event|series|book [--type conference|meetup|…] [--dates YYYY-MM-DD,…] [--url …] [--dir <フォルダ名>]',
    about: 'まとまりを足す。sources/<events|series|books>/<フォルダ>/_index.md を作る。イベントのフォルダ名は既定で「YYYY-MM 名前」',
    flags: ['id', 'name', 'kind', 'type', 'dates', 'url', 'dir'],
    examples: ['chiken collection add --id conf26 --name "Example Conf 2026" --kind event --type conference --dates 2026-06-10,2026-06-11'],
    run: () => {
      const a = { id: need('id', '英小文字と数字とハイフンの短い名前'), name: need('name', '名前'), kind: need('kind', 'event|series|book か、vocab で足した値'), type: flag('type'), dates: list(flag('dates')), url: flag('url'), dir: flag('dir') };
      return write((tx, vv) => ops.addCollection(tx, vv, a), (r) => `作った: ${r.id} ${r.file}`);
    },
  },
  'area add': {
    write: true,
    usage: '--id <英小文字> --name … --sum … [--context <コンテキスト>]',
    about: '領域を足す。areas.md の areas の最後に置く（並びの順が画面の並びと色の順になる）',
    flags: ['id', 'name', 'sum', 'context'],
    examples: ['chiken area add --id release --name リリース --sum "出し方と頻度" --context acme'],
    run: () => {
      const a = { id: need('id', '英小文字だけ'), name: need('name', '名前'), sum: need('sum', '説明'), context: flag('context') };
      return write((tx, vv) => ops.addArea(tx, vv, a), (r) => `足した: ${r.id}`);
    },
  },
  'collection ls': {
    usage: '',
    about: 'まとまり（イベント・連載・本）の一覧',
    run: () => {
      const vv = v();
      const xs = vv.collections.map((c) => ({ id: c.id, kind: c.kind, name: c.name, dates: c.dates ?? [], dir: c.dir, sources: [...vv.sourceOf.values()].filter((x) => x === c.id).length }));
      return out(['# まとまり  種類  インプットの数  名前', ...xs.map((c) => `${c.id.padEnd(16)} ${c.kind.padEnd(8)} ${String(c.sources).padStart(3)}  ${c.name}`)].join('\n'), xs);
    },
  },
  'area ls': {
    usage: '',
    about: 'コンテキストと領域の一覧',
    run: () => {
      const m = v().map;
      const data = { contexts: m.contexts, areas: m.problemAreas.map((a) => ({ ...a, problems: m.problems.filter((p) => p.area === a.id).length })) };
      return out([...m.contexts.map((c) => `コンテキスト ${c.id}  ${c.name}`), ...data.areas.map((a) => `${a.id.padEnd(12)} ${String(a.problems).padStart(3)}  ${a.name}${a.context ? `（${a.context}）` : ''}`)].join('\n'), data);
    },
  },
  show: {
    usage: '<ID> [--insights]',
    about: '1 件の中身と、逆向きを含むつながり。--insights は、課題とインプットの知見の本文の冒頭も出す',
    flags: ['insights'],
    examples: ['chiken show P01 --insights'],
    max: 1,
    run: () => {
      const id = arg(0, 'ID ');
      const vv = v();
      const m = vv.map;
      const link = (l: { up: string; down: string; kind: string; reason: string }) => ({ from: l.up, to: l.down, kind: l.kind, reason: l.reason });
      // --insights: 知見を 1 行ずつ（本文は冒頭 60 字）。JSON では insightList に本文ごと入れる
      const withIns = flags.has('insights');
      const head = (t: string) => (t.length > 60 ? `${t.slice(0, 60)}…` : t);
      const insLines = (is: typeof m.insights) => (withIns ? is.map((x) => `  ${x.id}  ${x.kind}/${x.author}  [${x.problems.join(',')}]  ${head(x.text)}`) : []);
      const insList = (is: typeof m.insights) => (withIns ? { insightList: is.map((x) => ({ id: x.id, kind: x.kind, author: x.author, problems: x.problems, text: x.text })) } : {});
      const p = m.problems.find((x) => x.id === id);
      if (p) {
        const pis = m.insights.filter((i) => i.problems.includes(id));
        const data = { type: 'problem', ...p, before: m.problemLinks.filter((l) => l.down === id).map(link), after: m.problemLinks.filter((l) => l.up === id).map(link), actions: m.actions.filter((a) => a.problem === id || a.also?.includes(id)).map((a) => a.id), insights: pis.map((i) => i.id), ...insList(pis), file: rel(vv, id) };
        return out([`${p.id} ${p.name}\n領域 ${p.area}  出どころ ${p.origin}  状態 ${p.status}\n前にある課題 ${data.before.map((l) => `${l.from}(${l.kind})`).join(' ') || '-'}\n後に続く課題 ${data.after.map((l) => `${l.to}(${l.kind})`).join(' ') || '-'}\nアクション ${data.actions.join(' ') || '-'}\n知見 ${data.insights.length} 件`, ...insLines(pis), data.file].join('\n'), data);
      }
      const a = m.actions.find((x) => x.id === id);
      if (a) {
        const { doc: _d, ...rest } = a;
        const data = { type: 'action', ...rest, needs: m.actionLinks.filter((l) => l.to === id), enables: m.actionLinks.filter((l) => l.from === id), results: m.insightSources.filter((s) => s.action === id).map((s) => s.id), detailed: !!a.doc, file: rel(vv, id) };
        return out(`${a.id} ${a.name}\n種類 ${a.kind}  状態 ${a.status}  主な課題 ${a.problem}  あわせて ${a.also?.join(' ') || '-'}\n前に要る ${data.needs.map((l) => `${l.from}(${l.kind})`).join(' ') || '-'}\n後に続く ${data.enables.map((l) => `${l.to}(${l.kind})`).join(' ') || '-'}\n根拠 ${a.basis?.join(' ') || '-'}\n結果 ${data.results.join(' ') || '-'}\n${data.file}`, data);
      }
      const i = m.insights.find((x) => x.id === id);
      if (i) return out(`${i.id}  ${i.kind}/${i.author}  [${i.problems.join(',')}]\n${i.text}${i.verify ? `\n確かめられること: ${i.verify}` : ''}\n根拠にしているアクション ${m.actions.filter((x) => x.basis?.includes(id)).map((x) => x.id).join(' ') || '-'}`, { type: 'insight', ...i, usedBy: m.actions.filter((x) => x.basis?.includes(id)).map((x) => x.id) });
      const s = m.insightSources.find((x) => x.id === id);
      if (s) {
        const ins = m.insights.filter((x) => x.source === id);
        return out([`${id}  ${rel(vv, id)}\n${[s.medium, s.at, s.session ? 'セッション' : null].filter(Boolean).join('  ')}\n知見 ${ins.length} 件`, ...insLines(ins)].join('\n'), { type: 'source', ...s, file: rel(vv, id), insights: ins });
      }
      throw new ChikenError('not_found', `見つからない: ${id}${!id.includes('/') && [...vv.sourceOf.keys()].some((k) => k.endsWith(`/${id}`)) ? `（まとまりの中のインプットは ${[...vv.sourceOf.keys()].filter((k) => k.endsWith(`/${id}`)).join(', ')}）` : ''}`, id);
    },
  },
  search: {
    usage: '<語>',
    about: '課題・アクション・知見の名前と文章から探す',
    max: Infinity,
    run: () => {
      const q = (args.join(' ') || usage('探す語が要る')).toLowerCase();
      const m = v().map;
      const hit = (t?: string) => !!t && t.toLowerCase().includes(q);
      const res = [
        ...m.problems.filter((p) => hit(p.name) || p.now.some(hit) || hit(p.why)).map((p) => ({ type: 'problem', id: p.id, text: p.name })),
        ...m.actions.filter((a) => hit(a.name) || hit(a.check) || hit(a.why)).map((a) => ({ type: 'action', id: a.id, text: a.name })),
        ...m.insights.filter((i) => hit(i.text)).map((i) => ({ type: 'insight', id: i.id, text: i.text })),
      ];
      return out(res.map((r) => `${r.type.padEnd(8)} ${r.id.padEnd(24)} ${r.text.slice(0, 70)}`).join('\n') || '見つからない', res);
    },
  },
  link: {
    write: true,
    usage: '--from <前の ID> --to <後の ID> --kind … --reason …',
    about: '課題どうし（pre|ease|same）、アクションどうし（pre|alt）、インプットどうし（refer|same）をつなぐ。前 → 後の向きで渡す。インプットは参照している側を --from にする。課題とアクションは --reason が要る',
    flags: ['from', 'to', 'kind', 'reason'],
    examples: ['chiken link --from P01 --to P02 --kind ease --reason "API が分かれると、テーブルの持ち主が決めやすい"', 'chiken link --from conf/keynote --to expert-generalist --kind refer'],
    max: Infinity,
    run: () => {
      if (args.length) usage('link は --from <前> --to <後> で渡す（0.1 の link <後> <前> の順は、取り違えないよう受け付けない）');
      const from = need('from', '前の ID');
      const to = need('to', '後の ID');
      const a = { kind: flag('kind'), reason: flag('reason') };
      return write((tx, vv) => ops.link(tx, vv, to, from, a), () => `つないだ: ${from} → ${to}`);
    },
  },
  unlink: {
    write: true,
    usage: '--from <前の ID> --to <後の ID>',
    about: 'つながりを外す',
    flags: ['from', 'to'],
    max: Infinity,
    run: () => {
      if (args.length) usage('unlink は --from <前> --to <後> で渡す');
      const from = need('from', '前の ID');
      const to = need('to', '後の ID');
      return write((tx, vv) => ops.link(tx, vv, to, from, null), () => `外した: ${from} → ${to}`);
    },
  },
  tag: {
    write: true,
    usage: '<インプット>#<n> <課題…>',
    about: '知見を、手がかりになる課題に結ぶ',
    max: Infinity,
    examples: ['chiken tag conf/talk1#2 P01 P03'],
    run: () => {
      const ref = arg(0, '知見（<インプット>#<n>）');
      const probs = args.length > 1 ? args.slice(1) : usage('課題が要る');
      return write((tx, vv) => ops.tag(tx, vv, ref, probs, []), (r) => `${r.id}: [${r.problems.join(',')}]`);
    },
  },
  untag: {
    write: true,
    usage: '<インプット>#<n> <課題…>',
    about: '知見と課題の結び付きを外す',
    max: Infinity,
    run: () => {
      const ref = arg(0, '知見（<インプット>#<n>）');
      const probs = args.length > 1 ? args.slice(1) : usage('課題が要る');
      return write((tx, vv) => ops.tag(tx, vv, ref, [], probs), (r) => `${r.id}: [${r.problems.join(',')}]`);
    },
  },
  apply: {
    usage: '<ファイル>',
    about: '書き換える命令を並べたファイル（JSON の配列か、1 行 1 つの NDJSON）を、1 回のトランザクション（1 回の lock と 1 回の点検）で流す。途中で失敗したらすべて戻す。--dry-run では、データフォルダの写しで流して変わるものを見せる',
    max: 1,
    examples: [
      'chiken apply plan.ndjson --dry-run',
      '1 行の形: ["problem", "add", "--name", "…", "--area", "db", "--now", "…", "--origin", "ai"]',
      'または: {"cmd": "link", "flags": {"from": "P01", "to": "P02", "kind": "ease", "reason": "…"}}',
    ],
    run: () => runApply(arg(0, 'ファイル')),
  },
  check: { usage: '', about: '点検（ID・参照・値・前後の輪）。エラーがあると終了コード 3', run: () => printCheck(runCheck(root())) },
  migrate: {
    usage: '[--offset +09:00]',
    about: 'データフォルダの形式を、この chiken の版に移す。--offset は時刻に付ける時差で、省くと手元の時計の時差',
    flags: ['offset'],
    run: () => {
      const r0 = root();
      return write((tx) => migrate(tx, r0, { offset: flag('offset') }), (r) => (r.from === r.to ? `形式は最新（${r.to}）。移すものはない` : [`形式を ${r.from} から ${r.to} に移${flags.has('dry-run') ? 'す' : 'した'}`, ...r.changes].join('\n')));
    },
  },
  build: {
    usage: '[<エクスポートの名前>]',
    about: 'chiken.yaml の exports の HTML を書き出す',
    max: 1,
    run: () => {
      buildExports(root(), args[0], log).then((b) => { if (json) emit(true, { exports: b }); }).catch(fatal);
    },
  },
  release: {
    usage: '[<エクスポートの名前>]',
    about: 'release を持つエクスポートの zip を、書き出した HTML と同じフォルダに作る（先に build）',
    max: 1,
    run: () => { const zip = releaseZip(root(), args[0], undefined, log); if (json) emit(true, { zip }); },
  },
  serve: {
    usage: '[--edit] [--port 5178] [--export <エクスポートの名前>]',
    about: '画面を手元（127.0.0.1）で開く。--edit で編集モード',
    flags: ['edit', 'port', 'export'],
    run: () => {
      if (flag('port') && !/^\d+$/.test(flag('port')!)) usage(`--port は数: ${flag('port')}`);
      void serve(root(), { port: Number(flag('port') ?? 5178), edit: flags.has('edit'), exportName: flag('export') });
    },
  },
  agents: {
    usage: '[<主題>]',
    about: 'AI 向けの手順を、この版に合わせて出す。主題を省くと全体の決まりと主題の一覧。入口のスキルを AI の道具に置くのは chiken skill install',
    max: 1,
    examples: ['chiken agents', 'chiken agents ingest'],
    run: () => {
      const topic = args[0] ?? 'overview';
      const text = agents.guide(topic);
      const stale = agents.list().filter((t) => t.stale.length);
      const note = stale.map((t) => `\n\n（${t.dir} の入口 ${t.stale.join('、')} が、この版の入口と違う。chiken skill install --to ${t.to} で入れ直す）`).join('');
      return out(text.replace(/\s*$/, '') + note, { topic, text, topics: agents.topics(), stale: stale.map((t) => ({ to: t.to, names: t.stale })) });
    },
  },
  'skill install': {
    usage: '--to claude|agents',
    about: '入口のスキル（chiken-init・chiken-ingest・chiken-cli）を、AI の道具の置き場所に書く。claude は ~/.claude/skills/（Claude Code）、agents は ~/.agents/skills/（Codex・GitHub Copilot・Cursor・Gemini CLI など）。カンマ区切りで両方。中身は書く先によらず同じで、手順は chiken agents が出す',
    flags: ['to'],
    examples: ['chiken skill install --to claude', 'chiken skill install --to claude,agents'],
    run: () => {
      const rs = agents.parseTargets(flag('to')).map((t) => agents.install(t));
      return out(rs.map((r) => [`${r.to}: ${r.dir}`, ...r.written.map((n) => `  書いた ${n}`), ...r.unchanged.map((n) => `  同じ ${n}`), ...(r.alsoIn.length ? [`  （${r.alsoIn.join('、')} にも入っている。両方を読む道具では、入口が 2 つ見えうる）`] : [])].join('\n')).join('\n'), rs);
    },
  },
  'skill uninstall': {
    usage: '--to claude|agents',
    about: 'chiken skill install が書いた入口のスキルを消す。印のないスキルは消さない',
    flags: ['to'],
    examples: ['chiken skill uninstall --to claude'],
    run: () => {
      const rs = agents.parseTargets(flag('to')).map((t) => agents.uninstall(t));
      return out(rs.map((r) => (r.removed.length ? [`${r.to}: 消した ${r.dir}`, ...r.removed.map((n) => `  ${n}`)].join('\n') : `${r.to}: 消すものはない ${r.dir}`)).join('\n'), rs);
    },
  },
  'skill ls': {
    usage: '',
    about: '書く先ごとに、入口のスキルが入っているかと、この版の入口と違うものを出す',
    run: () => {
      const ts = agents.list();
      return out(ts.map((t) => `${t.to.padEnd(7)} ${t.installed.length ? t.installed.join(' ') : '入っていない'}${t.stale.length ? `（古い: ${t.stale.join(' ')}）` : ''}  ${t.dir}`).join('\n'), ts);
    },
  },
  init: {
    usage: '[<フォルダ>] [--title …]',
    about: 'データフォルダの雛形を置く（chiken.yaml・areas.md・空のフォルダ・AI 向けの AGENTS.md と CLAUDE.md）。前からあるデータフォルダでは、ないものだけを置く',
    flags: ['title'],
    max: 1,
    run: () => {
      const dir = path.resolve(args[0] ?? '.');
      const r = initRoot(dir, flag('title'));
      const lines = [...r.made.map((f) => `  置いた: ${f}`), ...r.appended.map((f) => `  末尾に chiken への導線を足した: ${f}`)];
      if (!r.created) return out(lines.length ? `前からあるデータフォルダ: ${dir}\n${lines.join('\n')}` : `前からあるデータフォルダ: ${dir}\n雛形はそろっている。置くものはない`, { dir, created: false, files: r.made, appended: r.appended });
      return out(`作った: ${dir}\n${lines.join('\n')}\n次は areas.md のコンテキストと領域を直し、chiken check を流す`, { dir, created: true, files: r.made, appended: r.appended });
    },
  },
};

const NOUNS = ['problem', 'action', 'source', 'insight', 'collection', 'area', 'skill'];

// apply のファイルを読む。JSON の配列か、1 行 1 つ（空行と # で始まる行は飛ばす）。1 つは引数の並びか {cmd, args, flags}
type Entry = string[] | { cmd: string; args?: string[]; flags?: Record<string, string | boolean> };
function readEntries(file: string): string[][] {
  const text = fs.readFileSync(path.resolve(file), 'utf8');
  let raw: Entry[];
  const t = text.trim();
  try {
    // ファイル全体が 1 つの JSON（命令の配列か、1 件だけ）か、1 行 1 つか
    const whole = JSON.parse(t) as unknown;
    raw = Array.isArray(whole) && whole.length && typeof whole[0] === 'string' ? [whole as string[]] : Array.isArray(whole) ? (whole as Entry[]) : [whole as Entry];
  } catch {
    try { raw = t.split('\n').map((l) => l.trim()).filter((l) => l && !l.startsWith('#')).map((l) => JSON.parse(l) as Entry); } catch (e) { return usage(`${file} が読めない（JSON の配列か、1 行 1 つの JSON）: ${(e as Error).message}`); }
  }
  return raw.map((e, i) => {
    if (Array.isArray(e)) return e.map(String);
    if (!e || typeof e !== 'object' || typeof e.cmd !== 'string') return usage(`${file} の ${i + 1} 番目の形が違う（引数の並びか {cmd, args, flags}）`);
    return [...e.cmd.split(/\s+/), ...(e.args ?? []).map(String), ...Object.entries(e.flags ?? {}).flatMap(([k, val]) => (val === true ? [`--${k}`] : val === false ? [] : [`--${k}`, String(val)]))];
  });
}

// 1 件の引数の並びを、命令と位置引数と、その命令のオプションに分ける（apply の中で使う）
function parseEntry(words: string[]): { key: string; args: string[]; flags: Map<string, string | true> } {
  const fl = new Map<string, string | true>();
  const ps: string[] = [];
  for (let i = 0; i < words.length; i++) {
    const a = words[i];
    if (a.startsWith('--')) {
      const eq = a.indexOf('=');
      const k = eq < 0 ? a.slice(2) : a.slice(2, eq);
      if (eq >= 0) fl.set(k, a.slice(eq + 1));
      else if (!BOOL.has(k) && words[i + 1] !== undefined && !words[i + 1].startsWith('--')) fl.set(k, words[++i]);
      else fl.set(k, true);
    } else ps.push(a);
  }
  const r = resolve(ps);
  return { key: r.key, args: r.args, flags: fl };
}

function runApply(file: string) {
  const entries = readEntries(file);
  if (!entries.length) usage(`${file} に命令がない`);
  const real = findRoot();
  const dry = flags.has('dry-run');
  // dry-run は、Markdown と設定だけを写したデータフォルダで本当に流し、もとと比べて変わるものを見せる（前の命令で足したものを、後の命令が指せるように）
  const work = dry ? copyData(real) : real;
  const base = new Map(flags);
  const keys: string[] = [];
  try {
    const r = transact(work, (tx) => {
      applying = { tx, results: [] };
      rootOverride = work;
      entries.forEach((words, i) => {
        const e = parseEntry(words);
        const c = CMDS[e.key];
        try {
          if (!c.write) usage(`${e.key} は書き換える命令ではない`);
          if (e.args.length > (c.max ?? 0)) usage(`引数が多い: ${e.args.slice(c.max ?? 0).join(' ')}`);
          const known = new Set([...GLOBAL, ...(c.flags ?? [])]);
          const unknown = [...e.flags.keys()].filter((k) => !known.has(k));
          if (unknown.length) usage(`知らないオプション: ${unknown.map((k) => `--${k}`).join(' ')}`);
          flags.clear();
          for (const [k, val] of base) if (GLOBAL.includes(k)) flags.set(k, val);
          for (const [k, val] of e.flags) flags.set(k, val);
          args = e.args;
          keys.push(e.key);
          c.run();
        } catch (err) {
          const ce = err instanceof ChikenError ? err : new ChikenError('error', (err as Error).message);
          throw new ChikenError(ce.code, `${i + 1} 番目（${e.key}）: ${ce.message}`, ce.id, ce.file);
        }
      });
      return applying.results;
    }, { force: base.has('force') });
    applying = null;
    flags.clear();
    for (const [k, val] of base) flags.set(k, val);
    if (r.check) {
      const message = r.rolledBack ? 'この書き換えでエラーが増えたので、すべて戻した（残すなら --force）' : `エラーが増えたが --force なので残した。書き換える前のファイルは ${r.history} にある`;
      if (json) emit(false, null, { error: { code: r.rolledBack ? 'rolled_back' : 'check_failed', message }, check: { rolledBack: r.rolledBack, findings: r.introduced.map(finding) } });
      else console.error([...r.introduced.map((x) => `エラー ${x.msg}`), message].join('\n'));
      process.exitCode = EXIT.rolled_back;
      return;
    }
    const results = r.result.map((x, i) => ({ cmd: keys[i], result: x }));
    if (dry) return showPlan(real, diffData(real, work), `${entries.length} 件を流す`, results);
    const made = results.flatMap((x) => (x.result && typeof x.result === 'object' && 'id' in x.result ? [`  ${x.cmd} → ${String((x.result as { id: unknown }).id)}`] : []));
    done([`${entries.length} 件を流した${r.changed ? '' : '（変わったものはない）'}`, ...made].join('\n'), { results, changed: r.changed }, r.warned);
  } finally {
    applying = null;
    rootOverride = null;
    if (dry) fs.rmSync(work, { recursive: true, force: true });
  }
}

// データフォルダの Markdown と設定だけを写す（写真は写さない）
const DATA_FILE = /\.(md|ya?ml)$/;
const dataFiles = (dir: string) => fs.readdirSync(dir, { recursive: true }).map(String).filter((f) => DATA_FILE.test(f) && !f.split(path.sep).includes('.chiken'));
function copyData(from: string): string {
  const to = fs.mkdtempSync(path.join(os.tmpdir(), 'chiken-apply-'));
  for (const f of dataFiles(from)) { fs.mkdirSync(path.dirname(path.join(to, f)), { recursive: true }); fs.copyFileSync(path.join(from, f), path.join(to, f)); }
  return to;
}
function diffData(real: string, work: string): Tx['planned'] {
  const files = [...new Set([...dataFiles(real), ...dataFiles(work)])].sort();
  const read = (d: string, f: string) => (fs.existsSync(path.join(d, f)) ? fs.readFileSync(path.join(d, f), 'utf8') : null);
  return files.map((f) => ({ file: path.join(real, f), before: read(real, f), after: read(work, f) })).filter((p) => p.before !== p.after);
}
const verbsOf = (n: string) => Object.keys(CMDS).filter((k) => k.startsWith(`${n} `));

// 0.1 の書き方（0.x の間の別名）。新しい命令と位置引数に読み替え、使ったら新しい書き方を案内する
function alias(p: string[]): { key: string; args: string[]; was: string } | null {
  const [a, b, ...rest] = p;
  if (a === 'new' && (b === 'problem' || b === 'action')) { aliasNew = true; return { key: `${b} add`, args: rest, was: `new ${b}` }; }
  if (a === 'ls' && ['problems', 'actions', 'insights', 'sources'].includes(b)) return { key: `${b.slice(0, -1)} ls`, args: rest, was: `ls ${b}` };
  if (a === 'merge') return { key: 'insight merge', args: p.slice(1), was: 'merge' };
  if ((a === 'set' || a === 'rename' || a === 'rm') && b) {
    const k = kindOf(v(), b);
    if (!k) throw new ChikenError('not_found', `見つからない: ${b}`, b);
    const key = `${k} ${a}`;
    if (!CMDS[key]) usage(`${b} は ${a} できない`);
    return { key, args: p.slice(1), was: a };
  }
  return null;
}

const HELP = `chiken [--root <データフォルダ>] [--json] [--dry-run] [--force] <名詞> <動詞> …
chiken --version / chiken help / chiken <名詞> <動詞> --help（使い方と例）

データフォルダは --root、環境変数 CHIKEN_ROOT、今いるフォルダから上に chiken.yaml を探す、の順に決める。
書き換える命令は --dry-run で、変わるファイルと行を見せるだけにできる。書き換えるときは、書き換える前のファイルを <データフォルダ>/.chiken/history/ にバックアップし、点検でこの書き換えで増えたエラーがあれば戻す（--force で残す）。

${NOUNS.map((n) => `${n.padEnd(11)} ${verbsOf(n).map((k) => k.split(' ')[1]).join(' | ')}`).join('\n')}
${Object.keys(CMDS).filter((k) => !k.includes(' ')).map((k) => `${k.padEnd(11)} ${CMDS[k].about.split('。')[0]}`).join('\n')}

--json は、すべての命令で {version, ok, data, error: {code, message}, check: {rolledBack, findings}} を返す。
終了コード: 0 成功、1 使い方や値の誤り、2 見つからない、3 点検で止めた（書き換えなら戻した）、4 ほかの書き換えと競合した。
AI と使うときは、まず chiken agents（AI 向けの手順）を読む。
詳しくは docs/data-layout.md の「CLI」。`;

const helpOf = (key: string) => {
  const c = CMDS[key];
  return [`chiken ${key} ${c.usage}`.trim(), '', c.about, ...(c.examples?.length ? ['', '例:', ...c.examples.map((e) => `  ${e}`)] : [])].join('\n');
};

function fatal(e: unknown) {
  const err = e instanceof ChikenError ? e : null;
  const code: ErrorCode = err?.code ?? 'error';
  const message = (e as Error).message;
  if (json) emit(false, null, { error: { code, message, ...(err?.id ? { id: err.id } : {}), ...(err?.file ? { file: err.file } : {}) } });
  else console.error(message);
  process.exitCode = EXIT[code];
}

// 位置引数から命令を決める。名詞と動詞、種類をまたぐ命令、0.1 の別名の順に見る
function resolve(p: string[]): { key: string; args: string[] } {
  if (NOUNS.includes(p[0])) {
    const key = `${p[0]} ${p[1] ?? ''}`;
    if (!CMDS[key]) usage(`知らない命令: ${key.trim()}（${verbsOf(p[0]).join('、')}）`);
    return { key, args: p.slice(2) };
  }
  if (CMDS[p[0]]) return { key: p[0], args: p.slice(1) };
  const al = alias(p) ?? usage(`知らない命令: ${p[0]}（chiken help）`);
  console.error(`（${al.was} は 0.x のうちの別名。今は chiken ${al.key} …）`);
  return { key: al.key, args: al.args };
}

function main() {
  if (flags.has('version')) {
    const pkg = JSON.parse(fs.readFileSync(path.join(REPO, 'package.json'), 'utf8')) as { version: string };
    // clone から動いているときは、コミットと、手元の変更があるかも出す（どの版で動かしたかを記録に残せるように）
    const c = cloneCommit();
    return out(c ? `${pkg.version}（clone ${c.commit}${c.dirty ? '、手元に変更あり' : ''}）` : pkg.version, { version: pkg.version, ...(c ?? {}) });
  }
  if (!pos.length || pos[0] === 'help') return console.log(HELP);
  if (NOUNS.includes(pos[0]) && !pos[1]) return console.log(verbsOf(pos[0]).map(helpOf).join('\n\n'));
  const r = resolve(pos);
  const key = r.key;
  args = r.args;
  const c = CMDS[key];
  if (flags.has('help')) return console.log(helpOf(key));
  if (args.length > (c.max ?? 0)) usage(`${key} の引数が多い: ${args.slice(c.max ?? 0).join(' ')}（1 回に 1 件。chiken ${key} --help）`);
  const known = new Set([...GLOBAL, ...(c.flags ?? [])]);
  const unknown = [...flags.keys()].filter((k) => !known.has(k));
  if (unknown.length) usage(`知らないオプション: ${unknown.map((k) => `--${k}`).join(' ')}${unknown.some((k) => ['date', 'day', 'time'].includes(k)) ? '（--date・--day・--time は --at にまとめた。例: --at 2026-11-26T10:40+09:00）' : ''}（chiken ${key} --help）`);
  c.run();
}

try {
  main();
} catch (e) {
  fatal(e);
}
