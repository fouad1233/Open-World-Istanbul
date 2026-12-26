/** Checks a vehicle the way a strict reviewer would. For the tests of vehicle packs. */
import type { Lod, ModelData, ModelNode, Vec3, VehicleDef } from '@contracts';
import { checkModel } from '../model/check-model.ts';
import { compose, identity, multiply, point, type Mat } from '../model/matrix.ts';
import { buildModel } from '../model/model-builder.ts';

/** Most triangles at LOD 0, 1 and 2. */
export const VEHICLE_TRIANGLES: readonly [number, number, number] = [25_000, 4_000, 500];
/** Fewest triangles close by: below it a vehicle looks like a toy. */
const FEWEST: Partial<Record<VehicleDef['kind'], number>> = { car: 12_000 };

export interface VehicleReport {
  triangles: [number, number, number];
  /** Draw calls close by with closed doors: body classes + wheels. */
  draws: number;
  /** Empty = good. */
  problems: string[];
}

/** Builds all levels and compares them with the data. `liveries` are built too. */
export function checkVehicle(def: VehicleDef, opts: { triangles?: readonly [number, number, number]; liveries?: readonly string[] } = {}): VehicleReport {
  const problems: string[] = [], limits = opts.triangles ?? VEHICLE_TRIANGLES;
  const models = ([0, 1, 2] as const).map((lod) => build(def, lod)), near = models[0]!;
  const triangles = models.map((m) => m.triangles) as [number, number, number];
  triangles.forEach((n, lod) => {
    if (n > limits[lod]!) problems.push(`LOD ${lod} has ${n} triangles, at most ${limits[lod]}`);
  });
  const least = FEWEST[def.kind];
  if (least && !opts.triangles && triangles[0] < least) problems.push(`LOD 0 has only ${triangles[0]} triangles, at least ${least}`);

  const { length, width, height } = def.dimensions, size: Vec3 = [width, height, length];
  models.forEach((m, lod) => {
    size.forEach((want, k) => {
      const have = m.bounds.max[k]! - m.bounds.min[k]!;
      // Mirrors stick out sideways, signs and aerials upwards.
      const [less, more] = k === 0 ? [0.03, width > 2.2 ? 0.65 : 0.45] : k === 1 ? [0.06, 0.4] : [0.12, 0.2];
      if (have < want - less - lod * 0.1 || have > want + more) problems.push(`LOD ${lod}: ${['width', 'height', 'length'][k]} is ${have.toFixed(2)} m, dimensions say ${want}`);
    });
    if (m.bounds.min[1]! < -0.02) problems.push(`LOD ${lod} reaches ${(-m.bounds.min[1]!).toFixed(2)} m into the ground`);
  });
  for (const warning of near.warnings ?? []) problems.push(warning);
  // The edges of panel gaps are lit like the panel on purpose, and the lining of a lid is smooth around its folds: together up to 0.6 %.
  const report = checkModel(near, { kind: 'vehicle', triangles: Infinity, loose: Infinity, against: 0.007 });
  problems.push(...report.problems);

  const frames = nodeFrames(near.nodes);
  checkWheels(def, near, frames, problems);
  checkSeats(def, frames, problems);
  for (const livery of opts.liveries ?? []) {
    try {
      build(def, 0, livery);
    } catch (e) {
      problems.push(`livery "${livery}": ${String(e)}`);
    }
  }
  const wheelNodes = new Set(def.wheels.map((w) => w.node));
  // Doors, bonnet, boot and steering wheel only cost a call of their own while they are apart from the body.
  const classes = new Set(near.nodes.filter((n) => !wheelNodes.has(n.name)).flatMap((n) => Object.keys(n.meshes)));
  const draws = classes.size + near.nodes.filter((n) => wheelNodes.has(n.name)).reduce((s, n) => s + Object.keys(n.meshes).length, 0) + near.instances.length;
  if (classes.size > 4) problems.push(`the body uses ${classes.size} render classes (${[...classes].join(', ')})`);
  return { triangles, draws, problems };
}

const build = (def: VehicleDef, lod: Lod, livery?: string): ModelData => buildModel((b) => def.build(b, { lod, seed: 1, ...(livery ? { livery } : {}) }), { lod, seed: def.id });

function nodeFrames(nodes: readonly ModelNode[]): Map<string, Mat> {
  const out = new Map<string, Mat>();
  for (const n of nodes) out.set(n.name, multiply(n.parent === null ? identity() : out.get(n.parent)!, compose(n.position, n.rotation, [1, 1, 1])));
  return out;
}

function checkWheels(def: VehicleDef, model: ModelData, frames: Map<string, Mat>, problems: string[]): void {
  for (const w of def.wheels) {
    const at = frames.get(w.node), node = model.nodes.find((n) => n.name === w.node);
    if (!at || !node) {
      problems.push(`wheel "${w.node}" is no node of the model`);
      continue;
    }
    const p = point(at, 0, 0, 0), off = Math.hypot(p[0] - w.position[0], p[1] - w.position[1], p[2] - w.position[2]);
    if (off > 0.03) problems.push(`"${w.node}" is ${off.toFixed(2)} m away from its position in wheels[]`);
    let low = Infinity, far = 0;
    for (const mesh of Object.values(node.meshes)) for (let i = 0; i < mesh.positions.length; i += 3) {
      const [x, y, z] = [mesh.positions[i]!, mesh.positions[i + 1]!, mesh.positions[i + 2]!];
      low = Math.min(low, point(at, x, y, z)[1]);
      far = Math.max(far, Math.hypot(y, z));
    }
    if (def.kind === 'tracked') continue;
    if (Math.abs(low) > 0.02) problems.push(`"${w.node}" ends ${low.toFixed(3)} m above the ground`);
    if (Math.abs(far - w.radius) > 0.02) problems.push(`"${w.node}" has a radius of ${far.toFixed(3)} m, wheels[] says ${w.radius}`);
  }
  if (def.wheels.length && !def.wheels.some((w) => w.steer) && def.kind !== 'tracked') problems.push('no wheel steers');
  if (def.wheels.length && !def.wheels.some((w) => w.drive)) problems.push('no wheel drives');
}

function checkSeats(def: VehicleDef, frames: Map<string, Mat>, problems: string[]): void {
  const { length, width, height } = def.dimensions, ids = new Set<string>();
  if (def.seats.filter((s) => s.role === 'driver').length !== 1) problems.push('there must be exactly one driver');
  for (const s of def.seats) {
    if (ids.has(s.id)) problems.push(`seat "${s.id}" exists twice`);
    ids.add(s.id);
    const [x, y, z] = s.position;
    if (Math.abs(x) > width / 2 || Math.abs(z) > length / 2 || y < 0.1 || y > height) problems.push(`seat "${s.id}" lies outside the vehicle`);
    const [ex, , ez] = s.entry;
    if (Math.abs(ex) < width / 2 + 0.15 && Math.abs(ez) < length / 2 + 0.15) problems.push(`entry of seat "${s.id}" lies inside the body`);
    if (s.door && !frames.has(s.door)) problems.push(`door "${s.door}" of seat "${s.id}" is no node of the model`);
  }
}
