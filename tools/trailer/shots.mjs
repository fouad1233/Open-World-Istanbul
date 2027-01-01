/**
 * Every shot of the trailer, from all files in shots/. See README.md for the fields.
 * Places of the camera are [east, up, north] in metres from `at`, `up` above the sea; with `follow` they are [right, up, ahead] from that thing.
 */
import { readdirSync } from 'node:fs';

export const SHOTS = {};
const folder = new URL('./shots/', import.meta.url);
for (const file of readdirSync(folder).filter((f) => f.endsWith('.mjs')).sort()) {
  // A file somebody is still writing does not stop the others.
  const part = await import(new URL(file, folder).href).catch((error) => (console.error(`${file}: ${error.message}`), {}));
  Object.assign(SHOTS, part.SHOTS);
}
