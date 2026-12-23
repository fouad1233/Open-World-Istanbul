import { describe, expect, it } from 'vitest';
import type { ModelData, Vec3 } from '@contracts';
import { buildModel, type ModelBuilder } from './index.ts';

/** Enclosed volume from the triangles: positive only when every face looks outwards. */
function volume(m: ModelData): number {
  let v = 0;
  for (const n of m.nodes) for (const mesh of Object.values(n.meshes)) {
    const p = mesh.positions;
    for (let i = 0; i < mesh.indices.length; i += 3) {
      const [a, b, c] = [0, 1, 2].map((k) => { const j = mesh.indices[i + k]! * 3; return [p[j]!, p[j + 1]!, p[j + 2]!] as Vec3; }) as [Vec3, Vec3, Vec3];
      v += (a[0] * (b[1] * c[2] - b[2] * c[1]) - a[1] * (b[0] * c[2] - b[2] * c[0]) + a[2] * (b[0] * c[1] - b[1] * c[0])) / 6;
    }
  }
  return v;
}

/** Share of triangles whose winding agrees with their vertex normals. */
function agreement(m: ModelData): number {
  let good = 0, all = 0;
  for (const n of m.nodes) for (const mesh of Object.values(n.meshes)) {
    const p = mesh.positions, q = mesh.normals;
    for (let i = 0; i < mesh.indices.length; i += 3) {
      const [a, b, c] = [mesh.indices[i]! * 3, mesh.indices[i + 1]! * 3, mesh.indices[i + 2]! * 3];
      const u = [p[b]! - p[a]!, p[b + 1]! - p[a + 1]!, p[b + 2]! - p[a + 2]!], v = [p[c]! - p[a]!, p[c + 1]! - p[a + 1]!, p[c + 2]! - p[a + 2]!];
      const nx = u[1]! * v[2]! - u[2]! * v[1]!, ny = u[2]! * v[0]! - u[0]! * v[2]!, nz = u[0]! * v[1]! - u[1]! * v[0]!;
      all++;
      if (nx * (q[a]! + q[b]! + q[c]!) + ny * (q[a + 1]! + q[b + 1]! + q[c + 1]!) + nz * (q[a + 2]! + q[b + 2]! + q[c + 2]!) > 0) good++;
    }
  }
  return good / all;
}

const solids: Array<[string, (b: ModelBuilder) => void, number, number]> = [
  ['box', (b) => b.box(2, 3, 4), 24, 1e-6],
  ['box with bevel', (b) => b.box(2, 3, 4, { bevel: 0.1 }), 23.8, 0.2],
  ['tapered box', (b) => b.box(2, 3, 2, { taper: 0 }), 4, 1e-6],
  ['cylinder', (b) => b.cylinder(1, 2, { segments: 96 }), Math.PI * 2, 0.02],
  ['flat hexagonal prism', (b) => b.cylinder(1, 1, { segments: 6, flat: true }), 2.598, 0.01],
  ['cone', (b) => b.cone(1, 3, { segments: 96 }), Math.PI, 0.02],
  ['sphere', (b) => b.sphere(1, { segments: 96 }), 4.18879, 0.03],
  ['torus', (b) => b.torus(3, 0.5, { segments: 96 }), 2 * Math.PI ** 2 * 3 * 0.25, 0.1],
  ['L-shaped prism', (b) => b.extrude([[0, 0], [2, 0], [2, 1], [1, 1], [1, 2], [0, 2]], 2), 6, 1e-6],
  ['prism, outline given the other way round', (b) => b.extrude([[0, 2], [1, 2], [1, 1], [2, 1], [2, 0], [0, 0]], 2), 6, 1e-6],
  ['prism with a courtyard', (b) => b.extrude([[-2, -2], [2, -2], [2, 2], [-2, 2]], 1, { holes: [[[-1, -1], [1, -1], [1, 1], [-1, 1]]] }), 12, 1e-6],
  ['loft', (b) => b.loft([{ z: 0, outline: [[-1, 0], [1, 0], [1, 1], [-1, 1]] }, { z: 3, outline: [[-1, 0], [1, 0], [1, 1], [-1, 1]] }]), 6, 1e-6],
  ['loft given backwards', (b) => b.loft([{ z: 3, outline: [[-1, 1], [1, 1], [1, 0], [-1, 0]] }, { z: 0, outline: [[-1, 1], [1, 1], [1, 0], [-1, 0]] }]), 6, 1e-6],
  ['swept bar', (b) => b.sweep([[0, 0], [0.5, 0], [0.5, 1], [0, 1], [0, 0]], [[0, 0, 0], [4, 0, 0]], { capEnds: true }), 2, 1e-6],
  ['gable roof', (b) => b.roof('gable', 6, 4, 2, { overhang: 0, thickness: 0.1 }), 24 + 2.4, 0.01],
  ['hip roof', (b) => b.roof('hip', 6, 4, 2, { overhang: 0, thickness: 0.1 }), 24 - 16 / 3 + 2.4, 0.01],
  ['arch block', (b) => b.arch(2, 3, 1, { shape: 'round', pier: 0.5, top: 0.5 }), 3 * 3.5 - (4 + Math.PI / 2), 0.02],
  ['stairs', (b) => b.stairs(2, 0.2, 0.3, 5), 2 * 0.2 * 0.3 * 15, 1e-6],
];

describe('ModelBuilder primitives', () => {
  it.each(solids)('%s is closed and faces outwards', (_name, fn, expected, tolerance) => {
    const m = buildModel(fn);
    expect(Math.abs(volume(m) - expected)).toBeLessThanOrEqual(tolerance);
    expect(agreement(m)).toBe(1);
  });

  it.each(solids)('%s survives mirroring', (_name, fn) => {
    const m = buildModel((b) => b.at({ s: [-1, 1, 1] }, fn as (b: ModelBuilder) => void));
    expect(volume(m)).toBeGreaterThan(0);
    expect(agreement(m)).toBe(1);
  });

  it('domes, tubes, cables and walls have consistent normals', () => {
    const m = buildModel((b) => b.mat('lead').dome(5, { ribs: 24 }).tube([[0, 0, 0], [0, 4, 0], [3, 6, 0]], 0.2).cable([0, 5, 0], [20, 5, 0], 2, 0.1)
      .mat('limestone').wall(8, 4, 0.5, [{ x: 2, y: 1, w: 1, h: 2, shape: 'pointed' }, { x: 6, y: 1, w: 1, h: 2, shape: 'ogee' }, { x: 4, y: 1, w: 1, h: 2 }]));
    expect(agreement(m)).toBeGreaterThan(0.995);
  });

  it('a wall opening is a real hole', () => {
    const m = buildModel((b) => b.mat('limestone').wall(4, 3, 0.3, [{ x: 1, y: 1, w: 1, h: 1 }], { glass: 'none', frame: 'none' }));
    const mesh = m.nodes[0]!.meshes.solid!;
    let front = 0;
    for (let i = 0; i < mesh.indices.length; i += 3) {
      const t = [0, 1, 2].map((k) => mesh.indices[i + k]! * 3);
      if (!t.every((j) => mesh.positions[j + 2] === 0 && mesh.normals[j + 2]! < -0.9)) continue;
      const [a, b, c] = t as [number, number, number], p = mesh.positions;
      front += Math.abs((p[b]! - p[a]!) * (p[c + 1]! - p[a + 1]!) - (p[c]! - p[a]!) * (p[b + 1]! - p[a + 1]!)) / 2;
    }
    expect(front).toBeCloseTo(11, 5);
    // Openings are measured from the left as seen from outside, which is +x for a wall that looks to -Z.
    expect([...mesh.positions].filter((_, i) => i % 3 === 0 && Math.abs(mesh.positions[i + 1]! - 1) < 1e-6).some((x) => Math.abs(x - 1.5) < 1e-6)).toBe(true);
  });
});

describe('wall reveals', () => {
  it('look into the opening, not into the masonry', () => {
    const m = buildModel((b) => b.wall(4, 3, 0.3, [{ x: 2, y: 1, w: 1, h: 1 }], { glass: 'none', frame: 'none' }));
    const { positions: p, normals: n } = m.nodes[0]!.meshes.solid!;
    let sill = 0;
    for (let i = 0; i < p.length; i += 3) if (Math.abs(p[i + 1]! - 1) < 1e-6 && Math.abs(n[i + 1]!) > 0.9) sill += Math.sign(n[i + 1]!);
    expect(sill).toBeGreaterThan(0);
  });
});

describe('ModelBuilder structure', () => {
  it('ring starts at the front and looks outwards', () => {
    const m = buildModel((b) => b.ring(4, 10, (r, i) => r.anchor(`a${i}`, [0, 0, 0])));
    expect(m.anchors[0]!.position[2]).toBeCloseTo(-10);
    expect(m.anchors[0]!.yaw).toBeCloseTo(0);
    const second = m.anchors[1]!;
    expect(-Math.sin(second.yaw) * 10).toBeCloseTo(second.position[0]);
    expect(-Math.cos(second.yaw) * 10).toBeCloseTo(second.position[2]);
  });

  it('nodes keep their own pivot and nest', () => {
    const m = buildModel((b) => b.at(1, 0, 0, (c) => c.node('arm', [0, 2, 0], (d) => d.box(1, 1, 1).node('hand', [0, 1, 0], (e) => e.box(0.2, 0.2, 0.2)))));
    expect(m.nodes.map((n) => [n.name, n.parent])).toEqual([['root', null], ['arm', 'root'], ['hand', 'arm']]);
    expect(m.nodes[1]!.position).toEqual([1, 2, 0]);
    expect(m.bounds.max[1]).toBeCloseTo(3.2);
  });

  it('instances share geometry and repeat colliders', () => {
    const m = buildModel((b) => b.instances([0, 1, 2, 3, 4].map((x) => ({ x: x * 3, z: 0 })), (c) => c.box(1, 2, 1).collideBox(1, 2, 1)));
    expect(m.instances).toHaveLength(1);
    expect(m.instances[0]!.matrices).toHaveLength(80);
    expect(m.colliders).toHaveLength(5);
    expect(m.colliders[4]).toMatchObject({ shape: 'box', center: [12, 1, 0] });
    expect(m.bounds.max[0]).toBeCloseTo(12.5);
  });

  it('state changes stay inside their frame', () => {
    const m = buildModel((b) => b.mat('brick').at(0, 0, 0, (c) => c.mat('lead').box(1, 1, 1)).box(1, 1, 1));
    const mats = m.nodes[0]!.meshes.solid!.materials;
    expect(mats[0]).not.toBe(mats[mats.length - 1]);
  });

  it('lower detail costs fewer triangles', () => {
    const tris = ([0, 1, 2] as const).map((lod) => buildModel((b) => b.dome(5, { segments: 48, ribs: 20 }).cylinder(2, 5), { lod }).triangles);
    expect(tris[0]!).toBeGreaterThan(tris[1]!);
    expect(tris[1]!).toBeGreaterThan(tris[2]!);
  });

  it('names the closest material when one does not exist', () => {
    expect(() => buildModel((b) => b.mat('marbel'))).toThrow(/marble/);
  });
});
