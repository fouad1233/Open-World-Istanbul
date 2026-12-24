import type { ModelBuilderApi, Vec2, Vec3 } from '@contracts';
import { drawProp } from '@kit/props/index.ts';
import { boulder, mooringBollard } from '@kit/waterfront/index.ts';
import { QUAY } from './maiden-tower.ts';

/** Edge of the quay, sea on the right of the way: south-east corner, landing arm, north side, beacon corner, west, south-west. */
const EDGE: Vec2[] = [[24, 20.5], [23, -2.6], [19, -8.5], [12.8, -22.6], [-19.4, -21.6], [-24, 11.8], [-19.5, 20.5]];
/** Ring of white seats: from the gap at the landing round the north and back. */
const NORTH_RING: Vec2[] = [[15.9, -8.4], [11.6, -20], [-14.8, -18.6], [-17.6, -16], [-21.4, 11.2], [-17, 15.6], [18.2, 15.2], [16.8, -2.8]];

export function islet(b: ModelBuilderApi): void {
  quay(b);
  breakwater(b);
  beacon(b);
  if (b.lod < 2) seats(b);
}

function quay(b: ModelBuilderApi): void {
  b.mat('concrete', '#b9b4a8').extrude(EDGE, QUAY + 5, { y: -5, caps: 'none' });
  b.mat('paving-slab', '#d8d2c4').polygon(EDGE.map(([x, z]): Vec3 => [x, QUAY, z]));
  b.collide({ shape: 'hull', points: Float32Array.from(EDGE.flatMap(([x, z]) => [x, -5, z, x, QUAY, z])) });
  // Landing arm towards Salacak.
  b.mat('concrete', '#bdb8ac').box(14, QUAY + 4.98, 5.2, { x: 27, y: -5, z: -5.4 }).collideBox(14, QUAY + 5, 5.2, { x: 27, y: -5, z: -5.4 });
  if (b.lod === 2) return;
  b.mat('concrete', '#d3cdbf').sweep([[-0.6, 0], [0.06, 0], [0.06, 0.14], [-0.6, 0.14]], [[-19.5, QUAY - 0.1, 20.5], [24, QUAY - 0.1, 20.5], [23, QUAY - 0.1, -2.7]], {});
  if (!b.detail) return;
  for (const [x, z, ry] of [[-13, 19.9, Math.PI], [-2, 19.9, Math.PI], [9, 19.9, Math.PI], [19, 19.9, Math.PI], [23.3, 12, -Math.PI / 2], [23.2, 4, -Math.PI / 2], [32, -3.3, Math.PI], [32, -7.5, 0]] as const) b.at({ x, y: QUAY, z, ry }, () => mooringBollard(b, { kind: 'tee' }));
  b.mat('rubber');
  for (let x = -17; x < 24; x += 2.6) b.box(0.3, 1, 0.22, { x, y: 0.1, z: 20.6 });
  for (let z = -7; z < -3; z += 1.6) b.box(0.22, 1, 0.3, { x: 34.1, y: 0.1, z });
  b.anchor('pier.1', [34, QUAY, -5.4], -Math.PI / 2).anchor('pier.2', [4, QUAY, 20], Math.PI);
  for (const [i, x, z, yaw] of [[1, 33, -4.2, -Math.PI / 2], [2, 8, 19.6, Math.PI], [3, -10, 19.6, Math.PI]] as const) b.anchor(`fishing.${i}`, [x, QUAY, z], yaw);
}

/** Armour of dark boulders on the open sides, stones set in mortar behind them. */
function breakwater(b: ModelBuilderApi): void {
  const line = EDGE.slice(2), apron = 6.5;
  b.mat('rubble-wall', '#a49d90').uvScale(0.7);
  const outer = line.map((p, i): Vec2 => {
    const c: Vec2 = [0, -1], [dx, dz] = [p[0] - c[0], p[1] - c[1]], l = Math.hypot(dx, dz), k = i === 0 || i === line.length - 1 ? 0.25 : 1;
    return [p[0] + (dx / l) * apron * k, p[1] + (dz / l) * apron * k];
  });
  for (let i = 0; i + 1 < line.length; i++) {
    const [p, q, r, s] = [line[i]!, line[i + 1]!, outer[i + 1]!, outer[i]!];
    b.quad([p[0], QUAY - 0.06, p[1]], [s[0], -0.9, s[1]], [r[0], -0.9, r[1]], [q[0], QUAY - 0.06, q[1]]);
  }
  b.uvScale(1);
  if (b.lod === 2) return;
  for (let shape = 0; shape < (b.detail ? 3 : 1); shape++) {
    const stones = [];
    for (let i = 0; i + 1 < line.length; i++) {
      const [p, q, r, s] = [line[i]!, line[i + 1]!, outer[i + 1]!, outer[i]!], n = Math.round(Math.hypot(q[0] - p[0], q[1] - p[1]) / (b.detail ? 2.7 : 2.6));
      for (let k = 0; k < n; k++) for (const [row, y] of b.detail ? [[0.5, 0.1], [0.82, -0.35], [1.1, -0.95]] as const : [[0.85, -0.4]] as const) {
        const f = (k + b.random(0, 1)) / n, o = row + b.random(-0.12, 0.12);
        const x = (p[0] + (q[0] - p[0]) * f) * (1 - o) + (s[0] + (r[0] - s[0]) * f) * o, z = (p[1] + (q[1] - p[1]) * f) * (1 - o) + (s[1] + (r[1] - s[1]) * f) * o;
        stones.push({ x, y, z, ry: b.random(0, 6.2), s: b.random(1, 1.9) });
      }
    }
    b.instances(stones, (c) => boulder(c, { shape, color: '#6f6b63' }));
  }
}

/** White block seats with wooden lids round the terrace. */
function seats(b: ModelBuilderApi): void {
  const path = NORTH_RING.map(([x, z]): Vec3 => [x, QUAY, z]);
  b.mat('limestone-smooth', '#efebe2').sweep([[-0.45, 0], [0.45, 0], [0.45, 0.5], [-0.45, 0.5]], path, { capEnds: true });
  for (let i = 0; i + 1 < path.length; i++) {
    const [p, q] = [path[i]!, path[i + 1]!], [dx, dz] = [q[0] - p[0], q[2] - p[2]], l = Math.hypot(dx, dz), ry = Math.atan2(-dz, dx);
    b.at({ x: (p[0] + q[0]) / 2, y: QUAY, z: (p[2] + q[2]) / 2, ry }, () => {
      b.collideBox(l, 0.5, 0.9);
      if (!b.detail) return;
      // Raised blocks and boards take turns.
      const n = Math.floor(l / 1.5);
      for (let k = 0; k < n; k++) {
        const x = (k - (n - 1) / 2) * 1.5;
        if (k % 2) b.mat('limestone-smooth', '#f3f0e8').box(1.45, 0.4, 0.9, { x, y: 0.5, bevel: 0.03 });
        else b.mat('wood-light', '#b07a4c').box(1.4, 0.05, 0.86, { x, y: 0.5 });
      }
    });
  }
  if (!b.detail) return;
  let n = 0;
  for (const [x, z, yaw] of [[-19.5, -3, Math.PI / 2], [-19.8, 2, Math.PI / 2], [-6, 15.4, Math.PI], [2, 15.3, Math.PI], [9, 15.3, Math.PI], [17.4, 5, -Math.PI / 2], [-4, -19.2, 0], [4, -19.6, 0]] as const) b.anchor(`sit.${++n}`, [x, QUAY + 0.55, z], yaw);
  for (const [x, z] of [[-12, 8], [11, 8]] as const) b.light([x, QUAY + 0.6, z], { color: '#ffcf96', intensity: 60, range: 13, when: 'night' });
  drawProp(b, 'bin-litter', { x: 15.4, y: QUAY, z: 0 });
}

/** White sheet-metal beacon with a red band and a lattice cage for the lamp. */
function beacon(b: ModelBuilderApi): void {
  b.at({ x: -19.2, y: QUAY - 0.2, z: -20.6, ry: Math.PI / 4 + 0.15 }, () => {
    const half = (y: number): number => 1.95 - y * 0.145, tier = (y0: number, y1: number): void => void b.box(half(y0) * 2, y1 - y0, half(y0) * 2, { y: y0, taper: half(y1) / half(y0) });
    b.mat('concrete', '#c9c3b6').box(5, 0.35, 5);
    b.mat('metal-painted', '#f4f4f0'); tier(0.35, 3.9);
    b.mat('metal-painted', '#cf2b2b'); tier(3.9, 4.9);
    b.mat('metal-painted', '#f4f4f0'); tier(4.9, 6.4);
    b.collideBox(3.4, 6.4, 3.4);
    if (b.lod === 2) return;
    b.mat('metal-painted', '#5b2f2b').at({ z: -half(1.4) - 0.03, rx: 0.145 }, () => void b.box(0.8, 1.9, 0.06, { y: 0.4 }));
    b.mat('white').box(2.3, 0.1, 2.3, { y: 6.4 });
    const rail: Vec3[] = [[1.1, 6.5, 1.1], [1.1, 6.5, -1.1], [-1.1, 6.5, -1.1], [-1.1, 6.5, 1.1]];
    b.balustrade(rail, { style: 'bars', h: 1.3, step: 0.55, post: 1.1, closed: true });
    b.mat('iron-black').cylinder(0.12, 0.9, { y: 6.5, segments: 8 }).mat('lamp', '#ff4a38').cylinder(0.2, 0.4, { y: 7.4, segments: 10 }).mat('white').cone(0.26, 0.2, { y: 7.8, segments: 10 });
    b.light([0, 7.6, 0], { color: '#ff3b2a', intensity: 50, range: 16, when: 'night' });
  });
}
