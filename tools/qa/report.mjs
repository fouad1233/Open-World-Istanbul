#!/usr/bin/env node
/**
 * Runs the checks that are due for this branch and writes the report for its pull request.
 *
 *   npm run -s report                              compared with origin/develop; result in shots/report.md, exit code 1 when something fails
 *   npm run -s report -- --base upstream/develop   compared with another branch (a fork)
 *   npm run -s report -- --text pr.md              also judges the text of the pull request, as GitHub does
 *   npm run -s report -- --only limits,text        only these, in seconds
 *
 * The rules in words: CONTRIBUTING.md. The rules in code: report/limits.mjs, report/text.mjs, report/due.mjs.
 */
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { ROOT } from '../lib/dev-server.mjs';
import { dueTests, districtsOf } from './report/due.mjs';
import { limits } from './report/limits.mjs';
import { judgeText } from './report/text.mjs';

const { values: o } = parseArgs({ options: { base: { type: 'string', default: 'origin/develop' }, text: { type: 'string' }, only: { type: 'string' }, out: { type: 'string', default: 'shots/report.md' } } });
const git = (...args) => execFileSync('git', args, { cwd: ROOT, encoding: 'utf8', maxBuffer: 1 << 28 }).trim();
const wanted = (name) => !o.only || o.only.split(',').includes(name);

/** Runs a command; its last line that says something is the result. */
function run(command, args, line = /\S/) {
  const r = spawnSync(command, args, { cwd: ROOT, encoding: 'utf8', maxBuffer: 1 << 28, shell: process.platform === 'win32' });
  // eslint-disable-next-line no-control-regex
  const lines = `${r.stdout ?? ''}\n${r.stderr ?? ''}`.replace(/\x1b\[[0-9;]*m/g, '').split('\n').filter((l) => l.trim());
  const said = lines.filter((l) => line.test(l)).at(-1)?.trim() ?? r.error?.message ?? 'said nothing';
  if (r.status !== 0) console.error(lines.slice(-60).join('\n'));
  return { ok: r.status === 0, said };
}

let base;
try {
  base = git('merge-base', o.base, 'HEAD');
} catch {
  console.error(`There is no branch ${o.base} here. Fetch it: git fetch origin develop   (in a fork: git remote add upstream https://github.com/fouad1233/Open-World-Istanbul.git && git fetch upstream develop, then --base upstream/develop)`);
  process.exit(2);
}
const head = git('rev-parse', 'HEAD'), rows = [];
const add = (name, ok, said) => {
  rows.push({ name, ok, said });
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}: ${said}`);
};
const changes = git('diff', '--name-status', '-M', base, 'HEAD').split('\n').filter(Boolean).map((l) => {
  const [state, ...names] = l.split('\t');
  return { state: state[0], file: names.at(-1), old: names[0] };
});
const files = changes.filter((c) => c.state !== 'D').map((c) => c.file);
if (!changes.length) {
  console.error(`Nothing is different from ${o.base}: commit first.`);
  process.exit(2);
}

if (wanted('limits')) {
  const open = git('status', '--porcelain', '--untracked-files=no');
  if (open) add('Everything committed', false, `${open.split('\n').length} files are changed but not committed`);
  const found = limits(changes, { diff: (path) => git('diff', '-U0', base, 'HEAD', '--', path), size: (path) => Number(git('cat-file', '-s', `HEAD:${path}`)) });
  add('Limits', !found.some((f) => f.stop), found.length ? found.map((f) => `${f.stop ? '**refused**' : 'to be judged'}: ${f.text}`).join('<br>') : 'nothing that is refused');
}
if (wanted('types')) {
  const r = run('node', ['tools/qa/typecheck.mjs'], /type error/);
  add('Types', r.ok, r.said);
}
if (wanted('rules')) {
  const r = run('node', ['tools/qa/check.mjs'], /errors/);
  add('Architecture', r.ok, r.said);
}
if (wanted('districts')) for (const id of districtsOf(files)) {
  const r = run('node', ['--no-warnings', 'src/modules/engine/landmarks/tools/landmark.mjs', 'lint', id]);
  add(`District ${id}`, r.ok, r.said);
}
if (wanted('tests')) {
  const due = dueTests(files);
  if (!due) add('Tests', true, 'none are due: only documents changed');
  else {
    const r = run('npx', ['vitest', 'run', ...due.paths], /^\s*Tests\s/);
    add('Tests', r.ok, `${r.said.replace(/^Tests\s+/, '')} — ${due.why}`);
  }
}
if (o.text) for (const t of judgeText(readFileSync(o.text, 'utf8').replaceAll('\r\n', '\n'), { files, isPart: (sha) => spawnSync('git', ['merge-base', '--is-ancestor', sha, 'HEAD'], { cwd: ROOT }).status === 0, since: (sha) => git('diff', '--name-only', sha, 'HEAD').split('\n').filter(Boolean) })) add(t.name, t.ok, t.said);

const good = rows.every((r) => r.ok);
const report = [
  '| Check | | Result |', '| --- | --- | --- |', ...rows.map((r) => `| ${r.name} | ${r.ok ? '✅' : '❌'} | ${r.said.replaceAll('|', '\\|')} |`), '',
  `Commit \`${head.slice(0, 7)}\` compared with \`${base.slice(0, 7)}\`, ${changes.length} files, Node ${process.version}. Written by \`npm run report\`.`, `<!-- report ${head} ${good && !o.only ? 'complete' : 'not complete'} -->`, '',
].join('\n');
const out = join(ROOT, o.out);
mkdirSync(join(out, '..'), { recursive: true });
writeFileSync(out, report);
if (process.env.GITHUB_STEP_SUMMARY) writeFileSync(process.env.GITHUB_STEP_SUMMARY, report, { flag: 'a' });
console.log(good ? `\nAll good. Paste ${o.out} under "Report" in the pull request.` : `\nNot yet. Repair what says FAIL, commit, run it again. (${o.out})`);
process.exit(good ? 0 : 1);
