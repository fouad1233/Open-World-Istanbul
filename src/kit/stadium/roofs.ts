/** Stadium roofs: white cable ring, radial trusses, two giant girders, tensioned membrane. All stand on the outer wall. */
import type { ModelBuilderApi, Vec3 } from '@contracts';
import { face } from './bowl.ts';
import { beam } from './draw.ts';
import { at, type Ring, type Segment } from './plan.ts';

export type RoofKind = 'ring' | 'truss' | 'girder' | 'membrane' | 'none';

export interface RoofSpec {
  kind: RoofKind;
  /** Inner edge (over the stands) and outer edge, as offsets from the innermost ring, and their heights. */
  dIn: number;
  dOut: number;
  yIn: number;
  yOut: number;
  /** Height of the outer wall the roof stands on. */
  wall: number;
}

const WHITE = '#e9ebec';

/** Corner of the roof between two stations, a fraction `u` of the way from the inner to the outer edge. */
function point(ring: Ring, s: Segment['a'], roof: RoofSpec, u: number, lift = 0): Vec3 {
  return at(ring.r, s, roof.dIn + (roof.dOut - roof.dIn) * u, roof.yIn + (roof.yOut - roof.yIn) * u + lift);
}

/** A sheet over one segment from `u0` to `u1`, visible from above and below. */
function sheet(b: ModelBuilderApi, ring: Ring, s: Segment, roof: RoofSpec, u0: number, u1: number, top: string, under: string): void {
  const y = (u: number): number => roof.yIn + (roof.yOut - roof.yIn) * u;
  const d = (u: number): number => roof.dIn + (roof.dOut - roof.dIn) * u;
  b.mat(top.startsWith('#') ? 'stucco-white' : top, top.startsWith('#') ? top : undefined);
  face(b, ring.r, s, d(u0), y(u0), d(u1), y(u1));
  if (b.lod === 2) return;
  b.mat('metal-painted', under);
  face(b, ring.r, s, d(u1), y(u1) - 0.25, d(u0), y(u0) - 0.25);
}

/** The lamps along the inner edge and a few real spot lights under them. */
function rimLights(b: ModelBuilderApi, ring: Ring, roof: RoofSpec): void {
  if (b.lod === 2) return;
  b.mat('concrete-dark');
  for (const s of ring.segments) face(b, ring.r, s, roof.dIn, roof.yIn - 0.9, roof.dIn, roof.yIn);
  b.mat('lamp');
  for (const s of ring.segments) if (s.kind === 'seats') face(b, ring.r, s, roof.dIn - 0.05, roof.yIn - 0.75, roof.dIn - 0.05, roof.yIn - 0.25);
  for (const [sx, sz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]] as const) {
    const p: Vec3 = [sx * (ring.hx + roof.dIn) * 0.65, roof.yIn - 1.5, sz * (ring.hz + roof.dIn) * 0.9];
    b.light(p, { color: '#eef4ff', intensity: 900, range: 95, when: 'night', direction: [-sx * 0.45, -0.75, -sz * 0.5], angle: 1.2 });
  }
}

function ringRoof(b: ModelBuilderApi, ring: Ring, roof: RoofSpec): void {
  for (const s of ring.segments) {
    sheet(b, ring, s, roof, 0.3, 1, WHITE, '#8d949a');
    b.mat('glass', '#cfdfe6');
    face(b, ring.r, s, roof.dIn, roof.yIn, roof.dIn + (roof.dOut - roof.dIn) * 0.3, roof.yIn + (roof.yOut - roof.yIn) * 0.3);
  }
  if (b.lod > 0) return;
  b.mat('steel', '#d5d9dc');
  for (const s of ring.segments) {
    if (s.kind !== 'seats') continue;
    // Radial rib with a short strut down to the outer wall.
    beam(b, point(ring, s.a, roof, 0, 0.35), point(ring, s.a, roof, 0.55, 1.5), 0.16);
    beam(b, point(ring, s.a, roof, 0.55, 1.5), point(ring, s.a, roof, 1, 0.35), 0.16);
    beam(b, point(ring, s.a, roof, 0.55, 0), point(ring, s.a, roof, 0.55, 1.5), 0.1);
    beam(b, at(ring.r, s.a, roof.dOut - 6, roof.wall - 4), point(ring, s.a, roof, 0.72, -0.3), 0.14);
  }
  b.tube(ring.segments.map((s) => point(ring, s.a, roof, 0, 0.2)), 0.45, { closed: true, segments: 6 });
}

function trussRoof(b: ModelBuilderApi, ring: Ring, roof: RoofSpec): void {
  for (const s of ring.segments) sheet(b, ring, s, roof, 0, 1, 'corrugated', '#aab0b5');
  if (b.lod === 2) return;
  b.mat('steel', '#f0f1ee');
  for (const s of ring.segments) {
    if (s.kind !== 'aisle' || (!b.detail && s.block % 2)) continue;
    const mast = at(ring.r, s.a, roof.dOut + 0.6, roof.yOut + 7);
    beam(b, at(ring.r, s.a, roof.dOut + 0.6, 0), mast, 0.32);
    beam(b, mast, point(ring, s.a, roof, 0.05, 0.3), 0.18);
    beam(b, mast, at(ring.r, s.a, roof.dOut + 5, 0.2), 0.14);
    let prev = point(ring, s.a, roof, 0.05, 0.3);
    for (let k = 1; k <= 5; k++) {
      const u = 0.05 + (k / 5) * 0.95;
      const up = point(ring, s.a, roof, u, 0.6 + 2.4 * u), low = point(ring, s.a, roof, u, 0.3);
      beam(b, prev, up, 0.11);
      if (b.detail) { beam(b, up, low, 0.08); beam(b, point(ring, s.a, roof, u - 0.19, 0.3), low, 0.14); }
      prev = up;
    }
  }
}

/** Seyrantepe: a flat roof with a rectangular opening between two huge steel girders that rest on concrete pylons. */
function girderRoof(b: ModelBuilderApi, ring: Ring, roof: RoofSpec): void {
  for (const s of ring.segments) sheet(b, ring, s, roof, 0, 1, '#b9bfc4', '#80878d');
  const x = ring.hx + roof.dOut - 6, z = ring.hz + roof.dIn, y = roof.yIn + 0.4, h = 8;
  const truss = (from: Vec3, to: Vec3, bays: number): void => {
    const p = (u: number, lift: number): Vec3 => [from[0] + (to[0] - from[0]) * u, from[1] + lift, from[2] + (to[2] - from[2]) * u];
    b.mat('steel', '#e4e6e8');
    beam(b, p(0, 0), p(1, 0), 0.55);
    beam(b, p(0.08, h), p(0.92, h), 0.55);
    beam(b, p(0, 0), p(0.08, h), 0.5);
    beam(b, p(1, 0), p(0.92, h), 0.5);
    if (b.lod > 0) return;
    for (let i = 0; i < bays; i++) {
      const u0 = 0.08 + (0.84 * i) / bays, u1 = 0.08 + (0.84 * (i + 1)) / bays;
      beam(b, p(u0, h), p((u0 + u1) / 2, 0), 0.24);
      beam(b, p((u0 + u1) / 2, 0), p(u1, h), 0.24);
    }
  };
  for (const sz of [-1, 1]) truss([-x, y, sz * z], [x, y, sz * z], 14);
  for (const sx of [-1, 1]) truss([sx * (ring.hx + roof.dIn), y, -z], [sx * (ring.hx + roof.dIn), y, z], 8);
  b.mat('concrete', '#c4c1b8');
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    b.box(5, y + 1, 5, { x: sx * x, z: sz * z, taper: 0.7, skip: 'b' }).collideBox(4.5, y, 4.5, { x: sx * x, z: sz * z });
  }
}

/** Fabric stretched between masts: every block has its own peak. */
function membraneRoof(b: ModelBuilderApi, ring: Ring, roof: RoofSpec): void {
  for (const s of ring.segments) {
    if (s.kind === 'aisle' || b.lod === 2) { sheet(b, ring, s, roof, 0, 1, WHITE, '#d0d3d5'); continue; }
    const apex = at(ring.r, s.a, roof.dOut - (roof.dOut - roof.dIn) * 0.35, roof.yOut + 4.5);
    const other = at(ring.r, s.b, roof.dOut - (roof.dOut - roof.dIn) * 0.35, roof.yOut + 4.5);
    const mid: Vec3 = [(apex[0] + other[0]) / 2, apex[1], (apex[2] + other[2]) / 2];
    const c = [point(ring, s.a, roof, 0), point(ring, s.a, roof, 1), point(ring, s.b, roof, 1), point(ring, s.b, roof, 0)];
    for (const [mat, tint, flip] of [['stucco-white', WHITE, false], ['stucco-white', '#cfd4d8', true]] as const) {
      b.mat(mat, tint);
      for (let i = 0; i < 4; i++) flip ? b.tri(c[(i + 1) % 4]!, c[i]!, mid) : b.tri(c[i]!, c[(i + 1) % 4]!, mid);
    }
    b.mat('steel', '#dfe2e4');
    beam(b, [mid[0], roof.yOut, mid[2]], [mid[0], mid[1] + 2.5, mid[2]], 0.16);
    if (b.detail) for (const p of c) beam(b, [mid[0], mid[1] + 2.4, mid[2]], p, 0.04);
  }
}

/** Draws the roof of a bowl with its lamps and lights. */
export function stadiumRoof(b: ModelBuilderApi, ring: Ring, roof: RoofSpec): void {
  if (roof.kind === 'none') return;
  if (roof.kind === 'ring') ringRoof(b, ring, roof);
  else if (roof.kind === 'truss') trussRoof(b, ring, roof);
  else if (roof.kind === 'girder') girderRoof(b, ring, roof);
  else membraneRoof(b, ring, roof);
  rimLights(b, ring, roof);
}
