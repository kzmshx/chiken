// chiken の CLI。データフォルダを、一覧・検索・追加・つながりの付け外し・点検する。
// 人はエディタで文章を、編集モードでつながりを、AI はこの CLI で ID とつながりを扱う（docs/data-layout.md「編集の入口」）。
//
//   pnpm chiken [--root <データフォルダ>] [--json] [--force] <命令> …
//
// データフォルダは --root、環境変数 CHIKEN_ROOT、今いるフォルダから上に chiken.yaml を探す、の順に決める。
// 書き換える命令は node/root/tx.ts のトランザクションで流す。書き換える前のファイルを <データフォルダ>/.chiken/history/<日時>/ にバックアップし、書き換えた後に点検し、エラーがあれば戻す。
// 書き換えるのは frontmatter だけで、本文には触らない（新しく作るファイルを除く）。

import fs from 'node:fs';
import path from 'node:path';
import { buildExports } from './export/build';
import { releaseZip } from './export/release';
import { serve } from './serve';
import { runCheck, type CheckResult } from './root/check';
import { ops } from './root/ops';
import { LAYOUT, readRoot, type Root } from './root/read';
import { transact, type Tx } from './root/tx';
import { initRoot } from './root/init';
import { migrate } from './root/migrate';
import { REPO } from './lib/paths';


// ---- 引数 ----

const argv = process.argv.slice(2);
// 値を取らないフラグ。後ろの引数を値として扱わない
const BOOL = new Set(['json', 'force', 'edit', 'help', 'version', 'dry-run']);
// 受け付けるオプション。知らないオプションは黙って捨てずに止める
const KNOWN = new Set([...BOOL, 'root', 'port', 'export', 'name', 'area', 'now', 'why', 'origin', 'problem', 'kind', 'also', 'basis', 'check', 'done', 'title', 'id', 'collection', 'type', 'taken', 'at', 'taken-at', 'offset', 'action', 'file', 'url', 'org', 'who', 'text', 'problems', 'verify', 'reason', 'source', 'author']);
const flags = new Map<string, string | true>();
const pos: string[] = [];
for (let i = 0; i < argv.length; i++) {
  const a = argv[i];
  if (a.startsWith('--')) {
    const eq = a.indexOf('=');
    const k = eq < 0 ? a.slice(2) : a.slice(2, eq);
    const v = eq < 0 ? undefined : a.slice(eq + 1);
    if (v !== undefined) flags.set(k, v);
    else if (!BOOL.has(k) && argv[i + 1] && !argv[i + 1].startsWith('--')) flags.set(k, argv[++i]);
    else flags.set(k, true);
  } else pos.push(a);
}
const flag = (k: string) => { const v = flags.get(k); return typeof v === 'string' ? v : undefined; };
const json = flags.has('json');
const list = (v?: string) => (v ? v.split(',').map((x) => x.trim()).filter(Boolean) : []);

function findRoot(): string {
  const given = flag('root') ?? process.env.CHIKEN_ROOT;
  if (given) {
    const dir = path.resolve(given);
    if (!fs.existsSync(dir)) throw new Error(`データフォルダがない: ${dir}`);
    if (!fs.existsSync(path.join(dir, LAYOUT.config))) throw new Error(`${LAYOUT.config} がない。chiken のデータフォルダか確かめる（新しく作るなら chiken init）: ${dir}`);
    return dir;
  }
  let dir = process.cwd();
  while (true) {
    if (fs.existsSync(path.join(dir, LAYOUT.config))) return dir;
    if (fs.existsSync(path.join(dir, 'chiken', LAYOUT.config))) return path.join(dir, 'chiken');
    const up = path.dirname(dir);
    if (up === dir) throw new Error('chiken のデータフォルダが見つからない。--root か CHIKEN_ROOT で渡す');
    dir = up;
  }
}

const out = (human: string, data: unknown) => console.log(json ? JSON.stringify(data, null, 2) : human);
const fail = (msg: string): never => { throw new Error(msg); };

// 点検の結果を出す
function printCheck(c: CheckResult) {
  const errors = c.findings.filter((x) => x.level === 'error').length;
  out([...c.findings.map((x) => `${x.level === 'error' ? 'エラー' : '警告  '} ${x.msg}`), `エラー ${errors}、警告 ${c.findings.length - errors}`].join('\n'), c);
}

// 書き換えの命令を 1 回のトランザクションとして流し、点検でエラーがあれば戻す（--force なら残す）
// dry-run のときに、変わるファイルと変わる行を見せる
function showPlan(root: string, planned: Tx['planned']) {
  if (!planned.length) return out('変わるファイルはない', { planned: [] });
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
  out([...lines, `（dry-run。${planned.length} ファイル。書いていない）`].join('\n'), { planned: planned.map((p) => ({ file: path.relative(root, p.file), before: p.before, after: p.after })) });
}

function write<R>(root: string, fn: (tx: Tx, v: Root) => R, human: (r: R) => string) {
  if (flags.has('dry-run')) {
    const d = transact(root, fn, { dryRun: true });
    if (!json) console.log(`dry-run: ${human(d.result)}`);
    return showPlan(root, d.planned);
  }
  const r = transact(root, fn, { force: flags.has('force') });
  if (r.check) {
    // この書き換えで増えたエラーだけを出す（もとからあるエラーと警告は chiken check で見る）
    const lines = r.introduced.map((x) => `エラー ${x.msg}`);
    if (json) console.log(JSON.stringify({ ok: false, rolledBack: r.rolledBack, errors: r.introduced }, null, 2));
    else console.error(lines.join('\n'));
    console.error(r.rolledBack ? 'この書き換えでエラーが増えたので、書き換えを戻した（残すなら --force）' : `エラーが増えたが --force なので残した。書き換える前のファイルは ${r.history} にある`);
    process.exitCode = r.rolledBack ? 3 : 1;
    return;
  }
  out(human(r.result), r.result);
}

const HELP = `chiken [--root <データフォルダ>] [--json] [--force] <命令> …
chiken --version / chiken help（-h）

データフォルダは --root、環境変数 CHIKEN_ROOT、今いるフォルダから上に chiken.yaml を探す、の順に決める。
書き換える命令は --dry-run で、変わるファイルと行を見せるだけにできる。書き換えるときは、書き換える前のファイルを <データフォルダ>/.chiken/history/ にバックアップし、点検でこの書き換えで増えたエラーがあれば戻す（--force で残す）。

始める
  init [<フォルダ>] [--title …]   新しいデータフォルダの雛形を作る
  migrate [--dry-run] [--offset +09:00]
                                データフォルダの形式を、この chiken の版に移す
                                （--offset は時刻に付ける時差。省くと手元の時計の時差）

見る
  ls problems [--area <領域>]
  ls actions [--problem <課題>] [--kind study|try|change]
  ls insights [--problem <課題>] [--source <インプット>]
  ls sources
  show <ID>                     1 件の中身と、逆向きを含むつながり
  search <語>                   名前と文章から探す
  check                         点検

足す・直す（--origin を省くと AI の提案（ai）になる。自分で出したものは --origin self）
  new problem --name … --area <領域> --now …（カンマ区切りで複数） [--why …]
  new action --name … --problem <課題> --kind study|try|change [--basis <知見>,…] [--also <課題>,…]
             [--check …] [--done …] [--why …]   本文の「確かめること」「終わりの条件」「効きそうな理由」
  source add <媒体> --id <短い名前> --title … --taken live|watched|read|skimmed
             [--collection <まとまり>] [--at <日時>] [--taken-at <受け取った日>] [--url …] [--org …] [--who …]
             [--type <メモの種別>] [--action <アクション>] [--file <ファイル名>]
             （日時は 2026-11-26 か、時差つきの 2026-11-26T10:40+09:00。媒体が note なら --taken は要らない。
               イベントの中で時刻のある日時を付けると、セッションになる。
               試した結果は note --type record --action <アクション> で残し、分かったことを知見にする）
  insight add <インプット> --text … --kind fact|impression --author self|external|ai [--problems P01,P02] [--verify …]
  insight set <インプット>#<n> kind|author|text|who|verify|groups <値>
  link <後の ID> <前の ID> --kind … --reason …   課題どうしは pre|ease|same、アクションどうしは pre|alt
  unlink <後の ID> <前の ID>
  tag <インプット>#<n> <課題…> / untag <インプット>#<n> <課題…>   知見を手がかりになる課題に結ぶ・外す
  set <ID> <項目> <値>   項目: kind・area・origin・status・problem・also・basis・groups・found
                         （also・basis・groups はカンマ区切り。値を空にすると外す。
                           status はアクションが idea|doing|done|dropped、課題が open|resolved|parked）
  rename <ID> <新しい名前>   origin: self の名前は --force が要る
  merge <残す知見> <消す知見>   同じインプットの中だけ
  rm <ID>   課題・アクション・知見を消し、指しているところも外す

書き出す
  build [<エクスポートの名前>]      chiken.yaml の exports の HTML
  release [<エクスポートの名前>]    release を持つエクスポートの zip
  serve [--edit] [--port 5178] [--export <エクスポートの名前>]
                                画面を手元で開く（--edit で編集モード）

--json は、一覧・中身・点検・書き換えの結果を JSON で出す。詳しくは docs/data-layout.md の「CLI」。`;

// ---- 命令 ----

// 命令ごとの位置引数の数の上限（余分な引数を黙って捨てない）。Infinity は文として後ろを全部使う
const MAX_ARGS: Record<string, number> = { migrate: 0, ls: 1, show: 1, search: Infinity, new: 1, source: 2, insight: Infinity, link: 2, unlink: 2, tag: Infinity, untag: Infinity, set: Infinity, rename: Infinity, merge: 2, rm: 1, check: 0, serve: 0, build: 1, release: 1, init: 1 };

function main() {
  if (pos.includes('-h')) return console.log(HELP);
  if (pos.includes('-V') || flags.has('version')) return console.log(JSON.parse(fs.readFileSync(path.join(REPO, 'package.json'), 'utf8')).version);
  const [cmd, ...rest] = pos;
  if (cmd && cmd !== 'help' && !(cmd in MAX_ARGS)) { console.error(`知らない命令: ${cmd}（chiken help）`); process.exitCode = 1; return; }
  if (cmd && rest.length > (MAX_ARGS[cmd] ?? 0)) fail(`${cmd} の引数が多い: ${rest.slice(MAX_ARGS[cmd]).join(' ')}（1 回に 1 件。chiken help）`);
  const unknown = [...flags.keys()].filter((k) => !KNOWN.has(k));
  if (unknown.length) fail(`知らないオプション: ${unknown.map((k) => `--${k}`).join(' ')}${unknown.some((k) => ['date', 'day', 'time'].includes(k)) ? '（--date・--day・--time は --at にまとめた。例: --at 2026-11-26T10:40+09:00）' : ''}（chiken help）`);
  if (!cmd || cmd === 'help' || flags.has('help')) return console.log(HELP);
  if (cmd === 'init') {
    const dir = path.resolve(rest[0] ?? '.');
    const made = initRoot(dir, flag('title'));
    return out(`作った: ${dir}\n${made.map((f) => `  ${f}`).join('\n')}\n次は areas.md のコンテキストと領域を直し、chiken check を流す`, { dir, files: made });
  }
  const root = findRoot();
  const v = () => readRoot(root);
  switch (cmd) {
    case 'ls': {
      const what = rest[0];
      const m = v().map;
      if (what === 'problems') {
        const xs = m.problems.filter((p) => !flag('area') || p.area === flag('area'));
        return out(['# ID  領域  出どころ（AI は AI の提案）  名前', ...xs.map((p) => `${p.id}  ${p.area.padEnd(8)} ${p.origin === 'ai' ? 'AI  ' : '    '}${p.name}`)].join('\n'), xs.map(({ id, area, origin, name }) => ({ id, area, origin, name })));
      }
      if (what === 'actions') {
        const xs = m.actions.filter((a) => (!flag('problem') || a.problem === flag('problem')) && (!flag('kind') || a.kind === flag('kind')));
        return out(['# ID  主な課題  種類  詳細の有無  名前', ...xs.map((a) => `${a.id}  ${a.problem}  ${a.kind.padEnd(6)} ${a.doc ? '詳細 ' : '     '}${a.name}`)].join('\n'), xs.map(({ id, problem, kind, origin, name, also, basis }) => ({ id, problem, kind, origin, name, also, basis, detailed: !!m.actions.find((x) => x.id === id)?.doc })));
      }
      if (what === 'insights') {
        const xs = m.insights.filter((i) => (!flag('problem') || i.problems.includes(flag('problem')!)) && (!flag('source') || i.source === flag('source')));
        return out(['# 知見  [手がかりになる課題]  文', ...xs.map((i) => `${i.id}  [${i.problems.join(',')}]  ${i.text.slice(0, 60)}`)].join('\n'), xs);
      }
      if (what === 'sources') {
        const vv = v();
        const xs = [...vv.sourceOf.entries()].map(([id, collection]) => ({ id, collection, medium: vv.map.insightSources.find((s) => s.id === id)?.medium ?? null, insights: vv.map.insights.filter((i) => i.source === id).length, file: path.relative(root, vv.files.get(id)!) }));
        return out(['# インプット  知見の数  ファイル', ...xs.map((s) => `${s.id.padEnd(32)} ${String(s.insights).padStart(3)}  ${s.file}`)].join('\n'), xs);
      }
      return fail('ls <problems|actions|insights|sources>');
    }
    case 'show': {
      const id = rest[0] ?? fail('show <ID>');
      const vv = v();
      const m = vv.map;
      const p = m.problems.find((x) => x.id === id);
      if (p) {
        const data = { ...p, before: m.problemLinks.filter((l) => l.down === id), after: m.problemLinks.filter((l) => l.up === id), actions: m.actions.filter((a) => a.problem === id || a.also?.includes(id)).map((a) => a.id), insights: m.insights.filter((i) => i.problems.includes(id)).map((i) => i.id), file: path.relative(root, vv.files.get(id)!) };
        return out(`${p.id} ${p.name}\n領域 ${p.area}  出どころ ${p.origin}\n前にある課題 ${data.before.map((l) => `${l.up}(${l.kind})`).join(' ') || '-'}\n後に続く課題 ${data.after.map((l) => `${l.down}(${l.kind})`).join(' ') || '-'}\nアクション ${data.actions.join(' ') || '-'}\n知見 ${data.insights.length} 件\n${data.file}`, data);
      }
      const a = m.actions.find((x) => x.id === id);
      if (a) {
        const { doc: _d, ...rest2 } = a;
        const data = { ...rest2, needs: m.actionLinks.filter((l) => l.to === id), enables: m.actionLinks.filter((l) => l.from === id), detailed: !!a.doc, file: path.relative(root, vv.files.get(id)!) };
        return out(`${a.id} ${a.name}\n種類 ${a.kind}  主な課題 ${a.problem}  あわせて ${a.also?.join(' ') || '-'}\n前に要る ${data.needs.map((l) => `${l.from}(${l.kind})`).join(' ') || '-'}\n後に続く ${data.enables.map((l) => `${l.to}(${l.kind})`).join(' ') || '-'}\n根拠 ${a.basis?.join(' ') || '-'}\n${data.file}`, data);
      }
      const i = m.insights.find((x) => x.id === id);
      if (i) return out(`${i.id}  ${i.kind}/${i.author}  [${i.problems.join(',')}]\n${i.text}${i.verify ? `\n確かめられること: ${i.verify}` : ''}\n根拠にしているアクション ${m.actions.filter((x) => x.basis?.includes(id)).map((x) => x.id).join(' ') || '-'}`, { ...i, usedBy: m.actions.filter((x) => x.basis?.includes(id)).map((x) => x.id) });
      if (vv.files.has(id)) {
        const ins = m.insights.filter((x) => x.source === id);
        return out(`${id}  ${path.relative(root, vv.files.get(id)!)}\n知見 ${ins.length} 件`, { id, file: path.relative(root, vv.files.get(id)!), insights: ins });
      }
      return fail(`見つからない: ${id}${!id.includes('/') && [...vv.sourceOf.keys()].some((k) => k.endsWith(`/${id}`)) ? `（まとまりの中のインプットは ${[...vv.sourceOf.keys()].filter((k) => k.endsWith(`/${id}`)).join(', ')}）` : ''}`);
    }
    case 'search': {
      const q = (rest.join(' ') || fail('search <語>')).toLowerCase();
      const m = v().map;
      const hit = (t?: string) => !!t && t.toLowerCase().includes(q);
      const res = [
        ...m.problems.filter((p) => hit(p.name) || p.now.some(hit) || hit(p.why)).map((p) => ({ type: 'problem', id: p.id, text: p.name })),
        ...m.actions.filter((a) => hit(a.name) || hit(a.check) || hit(a.why)).map((a) => ({ type: 'action', id: a.id, text: a.name })),
        ...m.insights.filter((i) => hit(i.text)).map((i) => ({ type: 'insight', id: i.id, text: i.text })),
      ];
      return out(res.map((r) => `${r.type.padEnd(8)} ${r.id.padEnd(24)} ${r.text.slice(0, 70)}`).join('\n') || '見つからない', res);
    }
    case 'new': {
      const what = rest[0];
      const name = flag('name') ?? fail('--name が要る');
      const origin = flag('origin');
      if (what === 'problem') return write(root, (tx, vv) => ops.newProblem(tx, vv, { name, area: flag('area') ?? fail('--area が要る'), now: list(flag('now') ?? fail('--now（今の状態。カンマ区切りで複数）が要る')), why: flag('why'), origin }), (r) => `作った: ${r.id} ${r.file}`);
      if (what === 'action') return write(root, (tx, vv) => ops.newAction(tx, vv, { name, problem: flag('problem') ?? fail('--problem が要る'), kind: flag('kind') ?? fail('--kind（study|try|change）が要る'), also: list(flag('also')), basis: list(flag('basis')), check: flag('check'), done: flag('done'), why: flag('why'), origin }), (r) => `作った: ${r.id} ${r.file}`);
      return fail('new <problem|action>');
    }
    case 'source': {
      if (rest[0] !== 'add') return fail('source add <媒体> --id <短い名前> --title … --taken live|watched|read|skimmed [--collection <まとまり>] [--at <日時>] [--taken-at <日>] [--type …] [--url …] [--org …] [--who …] [--file …]（chiken help）');
      const medium = rest[1] ?? fail('媒体が要る（talk・article・video・podcast・book・paper・doc・note・interview・meeting か、vocab で足した値）');
      return write(root, (tx, vv) => ops.addSource(tx, vv, { medium, title: flag('title') ?? fail('--title が要る'), id: flag('id') ?? fail('--id（英小文字と数字とハイフンの短い名前）が要る'), collection: flag('collection'), type: flag('type'), taken: flag('taken'), at: flag('at'), takenAt: flag('taken-at'), file: flag('file'), url: flag('url'), org: flag('org'), who: flag('who'), action: flag('action') }), (r) => `作った: ${r.id} ${r.file}`);
    }
    case 'insight': {
      if (rest[0] === 'set') {
        const [, ref, field, ...val] = rest;
        if (!ref || !field) return fail('insight set <インプットの ID>#<n> <項目> <値>');
        return write(root, (tx, vv) => ops.setInsight(tx, vv, ref, field, val.join(' ') || undefined), (r) => `${r.id}.${r.field} = ${r.value ?? '（外した）'}`);
      }
      if (rest[0] !== 'add') return fail('insight add <インプットの ID> --text … --kind fact|impression --author self|external|ai [--problems P01,P02] [--who …] [--verify …]\ninsight set <インプットの ID>#<n> <項目> <値>');
      const sid = rest[1] ?? fail('インプットの ID が要る');
      return write(root, (tx, vv) => ops.addInsight(tx, vv, sid, { text: flag('text') ?? fail('--text が要る'), kind: flag('kind') ?? fail('--kind が要る'), author: flag('author') ?? fail('--author が要る'), who: flag('who'), problems: list(flag('problems')), verify: flag('verify') }), (r) => `足した: ${r.id}`);
    }
    case 'link':
    case 'unlink': {
      const [later, earlier] = rest;
      if (!later || !earlier) return fail(`${cmd} <後の ID> <前の ID> [--kind …] [--reason …]`);
      return write(root, (tx, vv) => ops.link(tx, vv, later, earlier, cmd === 'link' ? { kind: flag('kind'), reason: flag('reason') ?? fail('--reason が要る') } : null), () => `${cmd === 'link' ? 'つないだ' : '外した'}: ${earlier} → ${later}`);
    }
    case 'tag':
    case 'untag': {
      const [ref, ...probs] = rest;
      if (!ref || !probs.length) return fail(`${cmd} <インプットの ID>#<n> <課題…>`);
      return write(root, (tx, vv) => ops.tag(tx, vv, ref, cmd === 'tag' ? probs : [], cmd === 'untag' ? probs : []), (r) => `${r.id}: [${r.problems.join(',')}]`);
    }
    case 'set': {
      const [id, field, ...val] = rest;
      if (!id || !field) return fail('set <ID> <項目> <値>（also・basis・groups はカンマ区切り）');
      const value = val.join(' ');
      return write(root, (tx, vv) => ops.set(tx, vv, id, field, ['also', 'basis', 'groups'].includes(field) ? list(value) : value), () => `${id}.${field} = ${value}`);
    }
    case 'rename': {
      const [id, ...words] = rest;
      if (!id || !words.length) return fail('rename <ID> <新しい名前>（origin: self は --force が要る）');
      return write(root, (tx, vv) => ops.rename(tx, vv, id, words.join(' '), flags.has('force')), (r) => `${r.id} → ${r.file}${r.relinked.length ? `（リンクを張り替えた: ${r.relinked.join('、')}）` : ''}`);
    }
    case 'merge': {
      const [keep, drop] = rest;
      if (!keep || !drop) return fail('merge <残す知見> <消す知見>（同じインプットの中だけ）');
      return write(root, (tx, vv) => ops.merge(tx, vv, keep, drop), (r) => `まとめた: ${r.drop} → ${r.keep} [${r.problems.join(',')}]`);
    }
    case 'rm': {
      const id = rest[0] ?? fail('rm <ID>（課題・アクション・知見）');
      return write(root, (tx, vv) => ops.rm(tx, vv, id), (r) => `消した: ${r.id}${r.touched.length ? `（指していたところを外した: ${r.touched.join(' ')}）` : ''}`);
    }
    case 'migrate':
      return write(root, (tx) => migrate(tx, root, { offset: flag('offset') }), (r) => (r.from === r.to ? `形式は最新（${r.to}）。移すものはない` : [`形式を ${r.from} から ${r.to} に移${flags.has('dry-run') ? 'す' : 'した'}`, ...r.changes].join('\n')));
    case 'check': {
      const c = runCheck(root);
      printCheck(c);
      process.exitCode = c.ok ? 0 : 1;
      return;
    }
    case 'serve':
      if (flag('port') && !/^\d+$/.test(flag('port')!)) fail(`--port は数: ${flag('port')}`);
      void serve(root, { port: Number(flag('port') ?? 5178), edit: flags.has('edit'), exportName: flag('export') });
      return;
    case 'build':
      buildExports(root, rest[0]).catch((e) => { console.error((e as Error).message); process.exitCode = 1; });
      return;
    case 'release':
      releaseZip(root, rest[0]);
      return;
    default:
      console.log(HELP);
      process.exitCode = 1;
  }
}

try {
  main();
} catch (e) {
  console.error((e as Error).message);
  process.exitCode = 1;
}
