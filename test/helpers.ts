// テストが共有する道具。どのテストも、例のデータフォルダ（test/fixtures/<名前>）を一時フォルダに写して、その写しだけを書き換える。
// ほかのテストが書いたものには頼らない。前の状態が要るテストは、テストの中で CLI を流して作る。
// CLI は、ふつうはテストと同じプロセスの中で呼ぶ（inproc）。プロセスを立ち上げるのは、プロセスとしての約束（終了コード・標準出力）を確かめる cli.test.ts と、
// 別のプロセスが要るもの（編集モードのサーバー、同時に書く 2 つの CLI）だけにする（runner）。Windows ではプロセスの立ち上げが遅く、全体の時間をほぼ決めていた
//
//   pnpm test                                   すべてのファイルを流す
//   node --import tsx --test test/write.test.ts  1 つのファイルだけ流す
//
// pnpm test は test/*.test.ts を引用符で囲んで node --test に渡し、node が展開する（シェルに任せないので、Windows の cmd でも同じに動く）。

import { execFileSync, spawnSync } from 'node:child_process';
import { format } from 'node:util';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { TestContext } from 'node:test';
import { fileURLToPath } from 'node:url';
import { main } from '../node/cli/main';

export const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
// CLI は node に tsx を読み込ませて動かす（npx は Windows でシェルを通さないと起動できないため）
export const TSX = ['--import', 'tsx'];
export const CLI = path.join(REPO, 'node', 'cli.ts');

// 一時フォルダを作り、テストが終わったら消す
export const tempDir = (t: TestContext, prefix: string) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), `chiken-${prefix}-`));
  // Windows では、止めたばかりのプロセスがまだファイルを掴んでいることがあるので、消すのを何度か試す
  t.after(() => fs.rmSync(dir, { recursive: true, force: true, maxRetries: 5 }));
  return dir;
};

// 例のデータフォルダを写す。Windows で git が改行を CRLF にして取り出しても、テストは LF の中身で確かめる（CRLF のままの扱いは write.test.ts で確かめる）
export const copyFixture = (name: string, to: string) => {
  fs.cpSync(path.join(REPO, 'test', 'fixtures', name), to, { recursive: true });
  for (const f of fs.readdirSync(to, { recursive: true }).map(String)) {
    const abs = path.join(to, f);
    if (/\.(md|ya?ml|json)$/.test(f) && fs.statSync(abs).isFile()) fs.writeFileSync(abs, fs.readFileSync(abs, 'utf8').replace(/\r\n/g, '\n'));
  }
  return to;
};

// このテストだけが使う、例のデータフォルダの写し
export const fixture = (t: TestContext, name = 'root') => copyFixture(name, tempDir(t, name));

// データフォルダに結び付けた CLI の呼び方。root が null なら --root を付けない。env はプロセスの環境変数に重ねる
export const runner = <R extends string | null>(root: R, env?: NodeJS.ProcessEnv) => {
  const argv = (args: string[]) => [...TSX, CLI, ...(root === null ? [] : ['--root', root]), ...args];
  const opts = { cwd: REPO, encoding: 'utf8' as const, env: env && { ...process.env, ...env } };
  // 成功したかと、標準出力（失敗したときは標準出力と標準エラー）を返す
  const cli = (...args: string[]) => {
    try {
      return { ok: true, out: execFileSync(process.execPath, argv(args), { ...opts, stdio: 'pipe' }) };
    } catch (e) {
      const er = e as { stdout?: string; stderr?: string };
      return { ok: false, out: `${er.stdout ?? ''}${er.stderr ?? ''}` };
    }
  };
  // --json の封筒の data を返す
  const json = (...args: string[]) => JSON.parse(cli('--json', ...args).out).data;
  // 終了コードと標準出力・標準エラーを返す
  const exec = (...args: string[]) => {
    const r = spawnSync(process.execPath, argv(args), opts);
    return { status: r.status, out: r.stdout, err: r.stderr };
  };
  // 失敗したら投げる（成功することを前提にした呼び出し）
  const run = (...args: string[]) => execFileSync(process.execPath, argv(args), { ...opts, stdio: 'pipe' });
  return { root, argv, cli, json, exec, run };
};

// 同じプロセスの中で CLI を呼ぶ。標準出力・標準エラーに出すもの（console.log・console.error）と終了コード（process.exitCode）を受け取り、呼んだ後にもとに戻す。
// env は呼んでいる間だけ環境変数に重ねる。同じファイルのテストは 1 つずつ流れるので、呼び出しが重なることはない
async function callMain(argv: string[], env?: NodeJS.ProcessEnv): Promise<{ status: number; out: string; err: string }> {
  const out: string[] = [];
  const err: string[] = [];
  const saved = { log: console.log, error: console.error, exitCode: process.exitCode, env: { ...process.env } };
  console.log = (...a: unknown[]) => { out.push(`${format(...a)}\n`); };
  console.error = (...a: unknown[]) => { err.push(`${format(...a)}\n`); };
  process.exitCode = undefined;
  if (env) Object.assign(process.env, env);
  try {
    await main(argv);
    return { status: Number(process.exitCode ?? 0), out: out.join(''), err: err.join('') };
  } finally {
    console.log = saved.log;
    console.error = saved.error;
    process.exitCode = saved.exitCode;
    if (env) { for (const k of Object.keys(process.env)) if (!(k in saved.env)) delete process.env[k]; Object.assign(process.env, saved.env); }
  }
}

// runner と同じ呼び方を、同じプロセスの中で、Promise で返す
export const inproc = <R extends string | null>(root: R, env?: NodeJS.ProcessEnv) => {
  const args = (a: string[]) => [...(root === null ? [] : ['--root', root]), ...a];
  const exec = async (...a: string[]) => callMain(args(a), env);
  const cli = async (...a: string[]) => { const r = await exec(...a); return { ok: r.status === 0, out: r.status === 0 ? r.out : `${r.out}${r.err}` }; };
  const json = async (...a: string[]) => JSON.parse((await cli('--json', ...a)).out).data;
  const run = async (...a: string[]) => {
    const r = await exec(...a);
    if (r.status !== 0) throw new Error(`chiken ${a.join(' ')} exited with ${r.status}\n${r.out}${r.err}`);
    return r.out;
  };
  return { root, cli, json, exec, run };
};
