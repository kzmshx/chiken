// Helpers shared by the tests. Every test copies an example data folder (test/fixtures/<name>) to a temporary folder and changes only that copy.
// No test relies on what another test wrote. A test that needs an earlier state makes it by running the CLI inside the test.
// The CLI is normally called in the same process as the test (inproc). A process is started only by cli.test.ts, which checks the contract of the process (exit code, stdout),
// and by tests that need a separate process (the edit mode server, two CLIs writing at once) (runner). Starting processes is slow on Windows and used to dominate the total time
//
//   pnpm test                                   run all files
//   node --import tsx --test test/write.test.ts  run one file only
//
// pnpm test passes test/*.test.ts in quotes to node --test and node expands it (not the shell, so it works the same in cmd on Windows).

import { execFileSync, spawnSync } from 'node:child_process';
import { format } from 'node:util';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { TestContext } from 'node:test';
import { fileURLToPath } from 'node:url';
import { main } from '../src/cli/main';
import { readDataFolder } from '../src/store/markdown-folder/read';
import { check } from '../src/store/markdown-folder/file-check';

export const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
// The CLI runs on node with tsx loaded (npx cannot start on Windows without a shell)
export const TSX = ['--import', 'tsx'];
export const CLI = path.join(REPO, 'src', 'cli', 'bin.ts');

// Make a temporary folder and remove it when the test ends
export const tempDir = (t: TestContext, prefix: string) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), `chiken-${prefix}-`));
  // On Windows a process that just stopped may still hold files, so retry the removal a few times
  t.after(() => fs.rmSync(dir, { recursive: true, force: true, maxRetries: 5 }));
  return dir;
};

// Copy an example data folder. Even if git checks it out with CRLF on Windows, the tests check LF contents (keeping CRLF is checked in write.test.ts)
export const copyFixture = (name: string, to: string) => {
  fs.cpSync(path.join(REPO, 'test', 'fixtures', name), to, { recursive: true });
  for (const f of fs.readdirSync(to, { recursive: true }).map(String)) {
    const abs = path.join(to, f);
    if (/\.(md|ya?ml|json)$/.test(f) && fs.statSync(abs).isFile()) fs.writeFileSync(abs, fs.readFileSync(abs, 'utf8').replace(/\r\n/g, '\n'));
  }
  return to;
};

// A copy of an example data folder used by this test only
export const fixture = (t: TestContext, name = 'root') => copyFixture(name, tempDir(t, name));

// Ways to call the CLI bound to a data folder. Without root (null), no --folder is passed. env is laid over the environment of the process
export const runner = <R extends string | null>(root: R, env?: NodeJS.ProcessEnv) => {
  const argv = (args: string[]) => [...TSX, CLI, ...(root === null ? [] : ['--folder', root]), ...args];
  const opts = { cwd: REPO, encoding: 'utf8' as const, env: env && { ...process.env, ...env } };
  // Return whether it succeeded and stdout (stdout and stderr when it failed)
  const cli = (...args: string[]) => {
    try {
      return { ok: true, out: execFileSync(process.execPath, argv(args), { ...opts, stdio: 'pipe' }) };
    } catch (e) {
      const er = e as { stdout?: string; stderr?: string };
      return { ok: false, out: `${er.stdout ?? ''}${er.stderr ?? ''}` };
    }
  };
  // Return data of the --json envelope
  const json = (...args: string[]) => JSON.parse(cli('--json', ...args).out).data;
  // Return the exit code, stdout and stderr
  const exec = (...args: string[]) => {
    const r = spawnSync(process.execPath, argv(args), opts);
    return { status: r.status, out: r.stdout, err: r.stderr };
  };
  // Throw on failure (for calls expected to succeed)
  const run = (...args: string[]) => execFileSync(process.execPath, argv(args), { ...opts, stdio: 'pipe' });
  return { root, argv, cli, json, exec, run };
};

// Call the CLI in the same process. Capture what goes to stdout and stderr (console.log, console.error) and the exit code (process.exitCode), and restore them after the call.
// env is laid over the environment only during the call. Tests in one file run one at a time, so calls never overlap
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

// The same calls as runner, in the same process, returning Promises
export const inproc = <R extends string | null>(root: R, env?: NodeJS.ProcessEnv) => {
  const args = (a: string[]) => [...(root === null ? [] : ['--folder', root]), ...a];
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

// The findings of the check of a data folder, as "<code> <ID>" (the code alone when a finding has no ID)
export const checkCodes = (d: string) => check(readDataFolder(d)).map((f) => `${f.code} ${f.id ?? ''}`.trim());
// The file of the note with an ID in a folder of the data folder (goals, problems, actions, …)
export const fileOf = (d: string, dir: string, id: string) => path.join(d, dir, fs.readdirSync(path.join(d, dir)).find((f) => f.startsWith(`${id} `))!);
