/** Everything about a `district.json` that can be checked without a picture: fields and words against the contract, ids against the repository and the map. */
import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { ROOT } from '../../../../../tools/lib/dev-server.mjs';
import { toLocal } from './map.mjs';

const DISTRICTS = join(ROOT, 'src/content/districts');
const folders = (dir) => new Set(existsSync(join(ROOT, dir)) ? readdirSync(join(ROOT, dir), { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name) : []);
const read = (file) => JSON.parse(readFileSync(file, 'utf8'));
const metres = (a, b) => {
  const p = toLocal(a), q = toLocal(b);
  return Math.hypot(p.x - q.x, p.z - q.z);
};

/** The compiler knows every field and every allowed word of the contract, so it reads the JSON as TypeScript. */
function shapeErrors(json) {
  const dir = mkdtempSync(join(tmpdir(), 'owi-lint-')), config = { extends: join(ROOT, 'tsconfig.json'), compilerOptions: { types: [] }, include: [], files: ['manifest.ts'] };
  try {
    writeFileSync(join(dir, 'tsconfig.json'), JSON.stringify(config));
    writeFileSync(join(dir, 'manifest.ts'), `import type { DistrictManifest } from '@contracts'; import type {} from '@contracts/ext/landmarks.ts'; export const manifest: DistrictManifest = ${json};`);
    const { stdout } = spawnSync(join(ROOT, 'node_modules/.bin/tsc'), ['-p', dir, '--pretty', 'false'], { encoding: 'utf8', cwd: dir });
    return stdout.split('\n').filter((l) => l.startsWith('manifest.ts')).map((l) => l.replace(/^manifest\.ts\((\d+),\d+\): error TS\d+/, 'line $1'));
  } finally {
    rmSync(dir, { recursive: true });
  }
}

/** Problems of one district: `errors` must be fixed, `notes` deserve a look. */
export async function lint(id, map, vite) {
  const file = join(DISTRICTS, id, 'district.json'), text = readFileSync(file, 'utf8'), m = JSON.parse(text), errors = shapeErrors(text), notes = [];
  const piece = read(join(ROOT, 'worlds/istanbul/pieces.json')).find((p) => p.id === id);
  if (m.id !== id) errors.push(`"id" is "${m.id}", the folder is "${id}"`);
  if (!piece) notes.push(`"${id}" is not in pieces.json`);

  // Neighbourhoods: on the map, all of the piece, and nobody else's.
  const onMap = new Set(map.neighbourhoods), mine = m.neighbourhoods ?? [];
  for (const n of mine) if (!onMap.has(n)) errors.push(`neighbourhood "${n}" is not on the map`);
  for (const n of piece?.neighbourhoods ?? []) if (!mine.includes(n)) notes.push(`neighbourhood "${n}" of pieces.json is missing`);
  for (const other of readdirSync(DISTRICTS)) {
    if (other === id || !existsSync(join(DISTRICTS, other, 'district.json'))) continue;
    const theirs = read(join(DISTRICTS, other, 'district.json')), twice = theirs.neighbourhoods.filter((n) => mine.includes(n));
    for (const l of m.landmarks) if (theirs.landmarks.some((q) => q.id === l.id)) (other.startsWith('example-') ? notes : errors).push(`landmark "${l.id}" is also in "${other}": ids are unique in the whole city, only one of them is shown`);
    if (twice.length) (other.startsWith('example-') ? notes : errors).push(`${twice.join(', ')} also belong to "${other}"`);
  }

  // Ids of the repository.
  const { PROPS } = await vite.ssrLoadModule('/src/kit/props/index.ts'), props = new Set(Object.keys(PROPS));
  const { CLIPS } = await vite.ssrLoadModule('/src/kit/person/motion/clips/index.ts'), clips = new Set(Object.keys(CLIPS));
  const shops = folders('src/content/shops'), interiors = folders('src/content/interiors'), vehicles = folders('src/content/vehicles'), people = folders('src/content/characters');
  const unknown = (what, value, set) => value !== undefined && set.size && !set.has(value) && notes.push(`${what} "${value}" does not exist (yet): it is skipped`);
  for (const p of m.props ?? []) unknown('prop', p.prop, props);
  for (const p of m.places ?? []) unknown('shop', p.shop, shops), unknown('interior', p.interior, interiors);
  for (const p of m.places ?? []) if (['shop', 'food', 'cafe'].includes(p.type) && !p.shop) errors.push(`place "${p.id}" is a ${p.type} and needs "shop"`);
  for (const v of m.vehicles ?? []) unknown('vehicle', v.vehicle, vehicles);
  for (const p of m.people ?? []) unknown('archetype', p.archetype, people), unknown('activity', p.activity, clips);

  // Places: inside the piece, and every landmark has its file.
  const spots = [...m.landmarks, ...(m.places ?? []), ...(m.props ?? []), ...(m.people ?? []), ...(m.vehicles ?? []), ...(m.beads ?? [])];
  const reach = piece ? !piece.bounds ? 20_000 : Math.max(...[[0, 1], [2, 3]].map(([a, b]) => metres(piece.focus, [piece.bounds[a], piece.bounds[b]]))) + 600 : 4000, middle = piece?.focus ?? m.center;
  for (const s of spots) {
    const far = metres(middle, s.at);
    if (far > reach) (far > 50_000 ? errors : notes).push(`"${s.id ?? s.prop ?? s.archetype ?? s.vehicle ?? 'bead'}" is ${(far / 1000).toFixed(1)} km from the middle of the piece${far > 50_000 ? ': latitude and longitude swapped?' : ''}`);
  }
  const { clears } = await map.edits(m);
  for (const s of [...(m.props ?? []), ...(m.people ?? []), ...(m.vehicles ?? []), ...(m.beads ?? [])]) {
    const { x, z } = toLocal(s.at), house = (await map.buildings(x, z, 0)).find((b) => !map.cleared(clears, b) && !b.above);
    if (house) notes.push(`${s.prop ?? s.archetype ?? s.vehicle ?? 'bead'} at [${s.at}] is inside building ${house.id}`);
  }
  for (const list of [m.landmarks, m.places ?? []]) for (const [i, l] of list.entries()) if (list.findIndex((q) => q.id === l.id) !== i) errors.push(`id "${l.id}" is used twice`);
  for (const l of m.landmarks) if (!existsSync(join(DISTRICTS, id, `${l.file}.ts`))) errors.push(`landmark "${l.id}": no file ${l.file}.ts`);

  // Map ids.
  const ids = [...m.landmarks.flatMap((l) => (l.clear?.osm ?? []).map((o) => [o, `landmark "${l.id}"`])), ...(m.clear ?? []).flatMap((c) => (c.osm ?? []).map((o) => [o, 'clear'])), ...Object.keys(m.buildings ?? {}).map((o) => [o, 'buildings'])];
  for (const [o, where] of ids) if (!(await map.find(o))) errors.push(`${where}: ${o} is not a building of the map`);
  return { errors, notes };
}
