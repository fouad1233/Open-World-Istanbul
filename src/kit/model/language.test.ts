/** The calls beyond the basic shapes, the messages, and the checker. */
import { describe, expect, it } from 'vitest';
import type { Lod, ModelData, Vec2, Vec3 } from '@contracts';
import * as gallery from './gallery.ts';
import { buildModel, checkModel, textWidth, type ModelBuilder } from './index.ts';

type Draw = (b: ModelBuilder) => void;
const LODS = [0, 1, 2] as const satisfies readonly Lod[];

const size = (m: ModelData): Vec3 => [m.bounds.max[0] - m.bounds.min[0], m.bounds.max[1] - m.bounds.min[1], m.bounds.max[2] - m.bounds.min[2]];

/** Enclosed volume; exact for closed bodies only. */
function volume(m: ModelData): number {
  let v = 0;
  for (const n of m.nodes) for (const { positions: p, indices } of Object.values(n.meshes)) {
    for (let i = 0; i < indices.length; i += 3) {
      const [a, b, c] = [indices[i]! * 3, indices[i + 1]! * 3, indices[i + 2]! * 3];
      v += (p[a]! * (p[b + 1]! * p[c + 2]! - p[b + 2]! * p[c + 1]!) - p[a + 1]! * (p[b]! * p[c + 2]! - p[b + 2]! * p[c]!) + p[a + 2]! * (p[b]! * p[c + 1]! - p[b + 1]! * p[c]!)) / 6;
    }
  }
  return v;
}

const ring = (r: number, n: number): Vec2[] => Array.from({ length: n }, (_, i) => [r * Math.cos((i / n) * Math.PI * 2), r * Math.sin((i / n) * Math.PI * 2)]);

describe('gallery', () => {
  it.each(Object.entries(gallery).flatMap(([name, draw]) => LODS.map((lod) => [name, lod, draw] as const)))('%s at LOD %i has no defects', (_name, lod, draw) => {
    const m = buildModel(draw, { lod, budget: 100_000 });
    const report = checkModel(m, { lod, triangles: 100_000, ...(lod === 0 && { loose: 6 }) });
    expect(report.problems).toEqual([]);
    expect(m.warnings).toBeUndefined();
    expect(report.inverted).toBeLessThan(0.0005);
  });

  it('gets cheaper with distance', () => {
    const [near, mid, far] = LODS.map((lod) => buildModel(gallery.default, { lod, budget: 100_000 }).triangles) as [number, number, number];
    expect(mid).toBeLessThan(near / 5);
    expect(far).toBeLessThan(mid / 2);
  });

  it('is the same every time', () => {
    const [a, b] = [buildModel(gallery.equipment), buildModel(gallery.equipment)];
    expect(a.nodes[0]!.meshes.solid!.positions).toEqual(b.nodes[0]!.meshes.solid!.positions);
  });
});

describe('solids and changes', () => {
  it('a rounded box keeps its size and loses its corners', () => {
    const m = buildModel((b) => b.box(2, 1, 1, { round: 0.2 }));
    size(m).forEach((v, k) => expect(v).toBeCloseTo([2, 1, 1][k]!, 5));
    const r = 0.2, exact = 1.6 * 0.6 * 0.6 + 2 * r * (1.6 * 0.6 * 2 + 0.36) + Math.PI * r * r * (1.6 + 0.6 + 0.6) + (4 / 3) * Math.PI * r ** 3;
    expect(Math.abs(volume(m) - exact)).toBeLessThan(0.02);
    expect(buildModel((b) => b.box(2, 1, 1, { round: 0.2 }), { lod: 1 }).triangles).toBe(12);
  });

  it('clip with a lid leaves a closed body', () => {
    const half: Draw = (b) => b.clip({ at: [0, 1, 0], normal: [0, 1, 0] }, (c) => c.box(2, 3, 2), { cap: true });
    expect(volume(buildModel(half))).toBeCloseTo(4, 5);
    const pipe = buildModel((b) => b.clip({ at: [0, 2, 0], normal: [1, 1, 0] }, (c) => c.extrude(ring(1, 48), 5, { holes: [ring(0.5, 48)] }), { cap: 'brick' }));
    // A slanted cut through the axis at y = 2 takes away as much on one side as it leaves on the other.
    expect(volume(pipe)).toBeCloseTo(0.75 * 24 * Math.sin((Math.PI * 2) / 48) * 2, 3);
    expect(checkModel(pipe).problems).toEqual([]);
  });

  it('warp bends, twists and tapers without tearing', () => {
    // The middle of the wall keeps its length: volume = length x height x thickness x (r - t / 2) / r.
    const bent = buildModel((b) => b.warp({ bend: 4 }, (c) => c.box(6, 2, 0.4, { z: 0.2 })));
    expect(volume(bent)).toBeCloseTo(6 * 2 * 0.4 * (3.8 / 4), 1);
    expect(Math.abs(volume(buildModel((b) => b.warp({ twist: 1 }, (c) => c.box(1, 4, 1)))) - 4)).toBeLessThan(0.1);
    expect(volume(buildModel((b) => b.warp({ taper: 0 }, (c) => c.box(1, 3, 1))))).toBeCloseTo(1, 5);
    expect(checkModel(bent).problems).toEqual([]);
  });

  it('warp takes collision, anchors and lights along', () => {
    // A quarter turn round (0, 2): what stood at x = pi ends at (2, 2) and looks to +x.
    const m = buildModel((b) => b.warp({ bend: 2 }, (c) => c.collideBox(Math.PI * 2, 1, 0.2).anchor('end', [Math.PI, 0, 0]).light([-Math.PI, 1, 0], {})));
    const { position: at, yaw } = m.anchors[0]!;
    expect([at[0], at[2], -Math.sin(yaw), -Math.cos(yaw)].map((v) => +v.toFixed(3) + 0)).toEqual([2, 2, 1, 0]);
    expect(m.lights[0]!.position[0]).toBeCloseTo(-2);
    expect(m.colliders.length).toBeGreaterThan(4);
    for (const c of m.colliders) if (c.shape === 'box') expect(Math.hypot(c.center[0], c.center[2] - 2)).toBeCloseTo(2, 5);
  });
});

describe('walls', () => {
  it('a wall with a radius goes round, its openings with it', () => {
    const m = buildModel((b) => b.wall(Math.PI * 3, 3, 0.3, [{ x: Math.PI * 1.5, y: 1, w: 1, h: 1 }], { radius: 3, glass: 'none', frame: 'none' }));
    const [w, h, d] = size(m);
    expect([w, h, d].map((v) => +v.toFixed(1))).toEqual([6, 3, 3]);
    const { positions: p } = m.nodes[0]!.meshes.solid!;
    // Every point of the outer and inner face keeps its distance from the axis at (0, 3).
    for (let i = 0; i < p.length; i += 3) expect(Math.hypot(p[i]!, p[i + 2]! - 3)).toBeLessThan(3.001);
  });

  it.each([['window', { window: { panes: [2, 3] as Vec2, surround: 0.1 } }], ['door', { door: { style: 'panel' as const } }]])('a %s in a wall is one quad at LOD 1 and nothing at LOD 2', (_name, part) => {
    const count = (lod: Lod, extra: object): number => buildModel((b) => b.wall(4, 3, 0.3, [{ x: 2, y: 0.2, w: 1, h: 2, ...extra }], { glass: 'none', frame: 'none' }), { lod }).triangles;
    expect(count(0, part)).toBeGreaterThan(count(0, {}) + 40);
    expect(count(1, part)).toBe(count(1, {}) + 2);
    expect(count(2, part)).toBe(count(2, {}));
  });
});

describe('lofts', () => {
  const outline: Vec2[] = [[0, 0.3], [0.8, 0.3], [0.9, 0.8], [0.6, 1.3], [0, 1.3]];
  const body = (opts: Parameters<ModelBuilder['loft']>[1]): Draw => (b) => b.loft([-2, -1, 0, 1, 2].map((z) => ({ z, outline: outline.map(([x, y]): Vec2 => [x * (1 - z * z * 0.05), y]) })), { mirror: true, ...opts });

  it('mirrors half sections into a symmetrical closed body', () => {
    const m = buildModel(body({ between: 3, around: 2 }));
    expect(m.bounds.min[0]).toBeCloseTo(-m.bounds.max[0], 5);
    expect(volume(m)).toBeGreaterThan(4);
    expect(checkModel(m).problems).toEqual([]);
  });

  it('cuts wheel arches out of the sides only', () => {
    const plain = buildModel(body({})), cut = buildModel(body({ arches: [{ z: -1.2, y: 0.35, r: 0.36 }] }));
    expect(volume(cut)).toBeLessThan(volume(plain) - 0.05);
    expect(cut.bounds).toEqual(plain.bounds);
    expect(checkModel(cut).problems).toEqual([]);
  });
});

describe('text', () => {
  it('has the whole Turkish alphabet and measures itself', () => {
    const text = 'ABCÇDEFGĞHIİJKLMNOÖPRSŞTUÜVYZ abcçdefgğhıijklmnoöprsştuüvyz 0123456789';
    const m = buildModel((b) => b.text(text, 1));
    expect(m.warnings).toBeUndefined();
    expect(size(m)[0]).toBeCloseTo(textWidth(text, 1), 1);
    expect(m.bounds.min[2]).toBeCloseTo(-0.12);
  });

  it('is read from the front and can start at the left', () => {
    // "L" has its foot at the reader's right, which is -x.
    const m = buildModel((b) => b.text('L', 1, { align: 'left' }));
    expect(m.bounds.max[0]).toBeCloseTo(0);
    expect(m.bounds.min[0]).toBeLessThan(-0.4);
  });

  it('names letters it does not know', () => {
    expect(buildModel((b) => b.text('A漢', 1)).warnings![0]).toContain('no letter for "漢"');
  });
});

describe('messages', () => {
  const message = (draw: Draw): string => {
    try {
      buildModel(draw);
    } catch (e) {
      return (e as Error).message;
    }
    return '';
  };

  it.each<[string, Draw, RegExp]>([
    ['NaN size', (b) => b.box(2, NaN, 4), /^box\(2, NaN, 4\) at .*language\.test\.ts:\d+: h is NaN/],
    ['NaN point', (b) => b.tube([[0, 0, 0], [0, NaN, 0]], 0.1), /^tube\(.*NaN.*not a finite number/],
    ['material', (b) => b.at(0, 1, 0, (c) => c.mat('marbel')), /^mat\('marbel'\).*marble/],
    ['colour', (b) => b.tint('red'), /^tint\('red'\).*#rrggbb/],
    ['sections', (b) => b.loft([{ z: 0, outline: ring(1, 8) }, { z: 1, outline: ring(1, 7) }]), /^loft\(/],
    ['equipment', (b) => b.greeble('robot' as 'ac'), /^greeble\('robot'\).*choose from ac/],
    ['node twice', (b) => b.node('door', [0, 0, 0], () => {}).node('door', [0, 0, 0], () => {}), /^node\('door'.*exists already/],
  ])('%s names the innermost call', (_name, draw, expected) => {
    expect(message(draw)).toMatch(expected);
  });

  it.each<[string, Draw, RegExp]>([
    ['zero size', (b) => b.box(1, 0, 1), /^box\(1, 0, 1\) at .*: h is 0/],
    ['self-crossing outline', (b) => b.extrude([[0, 0], [1, 1], [1, 0], [0, 1]], 1), /^extrude\(.*crosses itself/],
    ['opening outside', (b) => b.wall(3, 3, 0.2, [{ x: 0.2, y: 0, w: 1, h: 2 }]), /^wall\(.*openings\[0\] sticks out/],
  ])('%s only warns', (_name, draw, expected) => {
    expect(buildModel(draw).warnings![0]).toMatch(expected);
  });

  it('too many triangles: tells where they went', () => {
    const m = buildModel((b) => b.repeat(3, [2, 0, 0], (c) => c.box(1, 1, 1)).sphere(1, { segments: 96 }), { budget: 1000 });
    expect(m.warnings![0]).toMatch(/budget is 1000\. Most went to sphere \d+%, box \d+%.*sphere\(1, \{ segments: 96 \}\) at .*language\.test/);
  });
});

describe('checkModel', () => {
  const problems = (draw: Draw, limits?: Parameters<typeof checkModel>[1]): string => checkModel(buildModel(draw, { budget: 1e6 }), limits).problems.join('\n');

  it('accepts a sound model', () => {
    expect(problems((b) => b.box(4, 3, 4).at(0, 3, 0, (c) => c.dome(1.8)), { size: [4, 4.8, 4] })).toBe('');
  });

  it('finds parts that float', () => {
    const report = checkModel(buildModel((b) => b.box(4, 3, 4).box(1, 1, 1, { y: 3.2 }).box(0.2, 0.2, 0.2, { y: 3.02, x: 1 })));
    expect(report.loose).toHaveLength(1);
    expect(report.loose[0]!.at[1]).toBeCloseTo(3.7);
    // Moving parts and copies count at their real place.
    expect(problems((b) => b.box(1, 1, 1).node('arm', [0, 2, 0], (c) => c.box(0.5, 0.5, 0.5)))).toContain('1 loose part');
    expect(problems((b) => b.box(9, 1, 1).instances([-4, -2, 0, 2, 4].map((x) => ({ x, z: 0, y: 1 })), (c) => c.box(0.5, 0.5, 0.5)))).toBe('');
  });

  it('does not judge two sheets back to back as a body', () => {
    const opening = { x: 2, y: 1, w: 1, h: 1.7, window: { shutters: 2.9 } };
    for (const radius of [6, 3, -6]) expect(problems((b) => b.wall(8, 3.2, 0.25, [opening], { radius }))).toBe('');
  });

  it('finds bodies that are inside out, wrong normals, NaN, size and budget', () => {
    const cube = buildModel((b) => b.box(1, 1, 1)).nodes[0]!.meshes.solid!;
    const flipped = [...cube.indices].map((_, i, all) => all[i % 3 === 0 ? i : i % 3 === 1 ? i + 1 : i - 1]!);
    expect(problems((b) => b.mesh(cube.positions, flipped))).toContain('inside out');
    expect(problems((b) => b.mesh(cube.positions, flipped, { normals: cube.normals }))).toContain('100.0 % of the triangles look against their normals');
    const broken = buildModel((b) => b.box(1, 1, 1));
    broken.nodes[0]!.meshes.solid!.normals[4] = NaN;
    expect(checkModel(broken).problems[0]).toContain('normals of "root" (solid) hold NaN at vertex 1');
    expect(problems((b) => b.box(1, 1, 1), { size: [1, 2, 1] })).toContain('height is 1.00 m, expected about 2 m');
    expect(problems((b) => b.sphere(1, { segments: 200 }), { kind: 'prop' })).toContain('budget of a prop at LOD 0 is 6000');
    expect(problems(() => {})).toContain('empty');
  });
});
