#!/usr/bin/env node
/**
 * Starts a finished program and lets it play its first minute (first-minute.js), or takes one picture in the picture mode of the game:
 *
 *   node native/try.mjs --window                          in a window, with sound
 *   node native/try.mjs                                   without a window: on a machine with no screen
 *   node native/try.mjs --view "at=41.0256,28.9744&heading=200&height=2&time=11" -o shots/galata.png
 *
 * `--program <folder>` tries another copy than native/.game. Without a graphics card on Linux: VK_DRIVER_FILES=/usr/share/vulkan/icd.d/lvp_icd.json
 */
import { spawn } from 'node:child_process';
import { existsSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { parseArgs } from 'node:util';

const here = import.meta.dirname;
const { values: o } = parseArgs({
  options: {
    program: { type: 'string', default: join(here, '.game') }, window: { type: 'boolean' }, view: { type: 'string' }, out: { type: 'string', short: 'o', default: 'view.png' },
    size: { type: 'string', default: '1280x720' }, seconds: { type: 'string', default: '900' }, log: { type: 'string' },
  },
});
const { program, script } = find(resolve(o.program)), test = script.replace(/sample\.js$/, 'try.js'), picture = resolve(o.out);
const VIEW = `;(async () => {
  while (!globalThis.__shot) await new Promise((done) => setTimeout(done, 100));
  const { error, done } = globalThis.__shot, host = globalThis.__native.sys;
  console.log('[view] ' + (error ?? JSON.stringify(done)));
  if (error) return host.exit(1);
  host.shot(${JSON.stringify(picture)});
  requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(() => host.exit(0))));
})();`;
writeFileSync(test, `${readFileSync(script, 'utf8')}\n${o.view === undefined ? readFileSync(join(here, 'first-minute.js'), 'utf8') : VIEW}`);
// Without a window the host wants to know which picture to keep; ours is taken by the script.
const spare = join(dirname(test), 'try-spare.png');
const args = ['--script', test, '--size', o.size, ...(o.view === undefined ? [] : ['--query', `shot&${o.view}`]), ...(o.window ? ['--window'] : ['--shot', spare, '--frames', '1000000', '--timeout', o.seconds])];
const child = spawn(program, args, { stdio: ['ignore', 'pipe', 'pipe'] }), lines = [];
for (const stream of [child.stdout, child.stderr]) stream.on('data', (part) => (lines.push(String(part)), process.stdout.write(part)));
const late = setTimeout(() => child.kill('SIGKILL'), Number(o.seconds) * 1000);
child.on('close', (code) => {
  clearTimeout(late);
  for (const file of [test, spare]) rmSync(file, { force: true });
  if (o.log) writeFileSync(o.log, lines.join(''));
  process.exitCode = code ?? 1;
});

/** The program and its script, in a plain folder or in a Mac's app. */
function find(folder) {
  const app = readdirSync(folder).find((name) => name.endsWith('.app')), inside = app ? join(folder, app) : folder;
  const code = join(inside, 'Contents/MacOS');
  if (existsSync(code)) return { program: join(code, readdirSync(code)[0]), script: join(inside, 'Contents/Resources/game/sample.js') };
  const place = existsSync(join(folder, 'game')) ? join(folder, 'game') : folder;
  return { program: join(place, readdirSync(place).find((name) => /^(threert-hybrid|open-world-istanbul)$|\.exe$/.test(name))), script: join(place, 'sample.js') };
}
