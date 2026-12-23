/** Every vehicle of the game as this module sees it. A failure here is named after the vehicle: look at its model first. */
import { afterAll, describe, expect, it } from 'vitest';
import type { MeshData, VehicleDef, VehicleManifest } from '@contracts';
import type { VehicleModel } from '@contracts/ext/vehicles.ts';
import { Catalogue, type CodeLoader } from './catalogue.ts';
import { buildVehicle } from './model-parts.ts';

const manifests = import.meta.glob<VehicleManifest>('/src/content/vehicles/*/vehicle.json', { eager: true, import: 'default' });
const code = import.meta.glob('/src/content/vehicles/*/index.ts') as Record<string, CodeLoader>;
const faults: string[] = [], catalogue = new Catalogue(manifests, code, (text) => faults.push(text));
const rows: Array<Record<string, string | number>> = [];
afterAll(() => console.table(rows));

const meshes = (m: VehicleModel): MeshData[] => [...m.data.nodes.flatMap((n) => Object.values(n.meshes)), ...(m.lampMesh ? [m.lampMesh] : [])];
const triangles = (m: VehicleModel): number => meshes(m).reduce((n, x) => n + x.indices.length / 3, 0);

describe('fleet', () => {
  it('has definitions the catalogue accepts', () => expect(faults).toEqual([]));

  it.each(Object.values(manifests).map((m) => ({ id: m.id })))('$id', async ({ id }) => {
    const def: VehicleDef = await catalogue.load(id), near = buildVehicle(def, 0), nodes = new Set(near.data.nodes.map((n) => n.name));
    const levels = [near, buildVehicle(def, 1), buildVehicle(def, 2)];
    rows.push({ id, near: triangles(near), simple: triangles(levels[1]!), far: triangles(levels[2]!), nodes: nodes.size, lamps: near.lamps.map((l) => `${l.kind}${l.position[2] < 0 ? '^' : 'v'}`).join(' ') });
    for (const m of levels) for (const mesh of meshes(m)) expect(mesh.positions.every(Number.isFinite)).toBe(true);
    expect(def.wheels.map((w) => w.node).filter((n) => !nodes.has(n)), 'wheels without a node').toEqual([]);
    expect(def.seats.flatMap((s) => (s.door ? [s.door] : [])).filter((n) => !nodes.has(n)), 'doors without a node').toEqual([]);
    expect(def.seats.filter((s) => s.role === 'driver'), 'one driver').toHaveLength(1);
    if (def.kind === 'car') for (const kind of ['head', 'tail', 'left', 'right']) expect(near.lamps.map((l) => l.kind), 'lamps').toContain(kind);
  }, 30000);
});
