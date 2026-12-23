#!/usr/bin/env node
/** Type errors of the whole project, or only of the given paths: `npm run -s typecheck -- src/modules/engine/sky`. */
import { spawnSync } from 'node:child_process';
import { join } from 'node:path';
import { ROOT } from '../lib/dev-server.mjs';

const prefixes = process.argv.slice(2).map((p) => p.replace(/^\.\//, '').replace(/\/$/, ''));
const r = spawnSync(process.execPath, [join(ROOT, 'node_modules/typescript/bin/tsc'), '--noEmit', '--pretty', 'false'], { cwd: ROOT, encoding: 'utf8', maxBuffer: 1 << 28 });
const blocks = [];
for (const line of `${r.stdout}${r.stderr}`.split('\n')) {
  if (/^\S.*error TS\d+/.test(line)) blocks.push([line]);
  else if (blocks.length && line.trim() && blocks.at(-1).length < 4) blocks.at(-1).push(line.slice(0, 300));
}
const mine = prefixes.length ? blocks.filter((b) => prefixes.some((p) => b[0].startsWith(p))) : blocks;
console.log(mine.slice(0, 40).map((b) => b.join('\n').slice(0, 900)).join('\n'));
console.log(`${mine.length} type errors${prefixes.length ? ` in ${prefixes.join(', ')}; ${blocks.length} in the whole project` : ''}`);
process.exit(mine.length ? 1 : 0);
