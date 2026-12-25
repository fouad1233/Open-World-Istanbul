import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = resolve(fileURLToPath(new URL('../..', import.meta.url)));
export const WORLD = 'public/worlds/istanbul';
export const DB_FILE = join(ROOT, 'build/atlas.db');
export const LOCK_FILE = join(ROOT, 'build/atlas.lock');

export const read = (path) => readFileSync(join(ROOT, path));
export const readJson = (path) => JSON.parse(readFileSync(join(ROOT, path), 'utf8'));
/** Decoders take an ArrayBuffer that belongs to them alone. */
export const readBytes = (path) => {
  const b = read(path);
  return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength);
};
