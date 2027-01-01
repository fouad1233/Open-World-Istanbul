#!/usr/bin/env node
/** order.json as the matrix of the workflow: one job per group. A group is a list of ids, or `{ ids, ... }` with settings of its own. */
import { readFileSync } from 'node:fs';

const { groups, ...all } = JSON.parse(readFileSync(new URL('./order.json', import.meta.url), 'utf8'));
const jobs = groups.map((group, n) => {
  const { ids, size = '1920x1080', fps = 30, quality = 'ultra', scale = 1, stills = 0, samples = 0 } = { ...all, ...(Array.isArray(group) ? { ids: group } : group) };
  const args = [...ids, '--size', size, '--fps', String(fps), '--quality', quality, '--scale', String(scale), ...(stills ? ['--stills', String(stills)] : []), ...(samples ? ['--samples', String(samples)] : [])];
  // It goes into a shell line.
  if (args.some((a) => !/^[\w.-]+$/.test(a))) throw new Error(`order.json, group ${n + 1}: ${args.join(' ')}`);
  return { n: n + 1, args: args.join(' ') };
});
console.log(`matrix=${JSON.stringify({ include: jobs })}`);
