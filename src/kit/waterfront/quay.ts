import type { ModelBuilderApi, Vec2 } from '@contracts';
import { tyreFender } from '../boat/fittings.ts';
import { FREEBOARD, many, shoreBoxes, shoreLine, shorePlaces, type Shore } from './shore.ts';

export type QuayStyle = 'stone' | 'concrete' | 'rubble' | 'piles';

export interface QuayOptions {
  style?: QuayStyle;
  /** Height above the water and depth below it. */
  sea?: number;
  depth?: number;
  /** Width of the coping. */
  width?: number;
  /** Distances of the equipment; 0 = none. */
  bollards?: number;
  ladders?: number;
  tyres?: number;
  rings?: number;
  bollard?: BollardKind;
  coping?: string;
}

const FACE: Record<QuayStyle, [mat: string, tint: string]> = {
  stone: ['ashlar-rough', '#a59a85'], concrete: ['concrete', '#a5a29a'], rubble: ['rubble-wall', '#98907f'], piles: ['concrete', '#a9a69e'],
};

/** Quay wall with stone coping, a belt of weed at the waterline, bollards, ladders and tyres; the edge is y = 0. */
export function quayWall(b: ModelBuilderApi, line: Shore = 24, o: QuayOptions = {}): void {
  const { style = 'stone', sea = FREEBOARD, depth = 3, width = 0.9, bollards = 12, ladders = 36, tyres = 0, rings = 0 } = o;
  const edge = shoreLine(line), low = -sea - depth, [mat, tint] = FACE[style], lip = style === 'concrete' ? 0.03 : 0.09, c = style === 'piles' ? 0.75 : 0.36;
  shoreBoxes(b, edge, [-width, 0.05], [low, 0]);
  if (style === 'piles') {
    b.mat('black', '#16191a'); edge.sweep(b, [[-1.6, low], [-1.6, -c]], { open: true });
    b.mat(mat, tint); edge.sweep(b, [[-1.6, -c], [0, -c], [0, -c + 0.02]], { open: true });
    if (b.lod < 2) many(b, shorePlaces(edge, 3, { out: -0.5, up: low, ends: false }), (p) => { p.mat('concrete', '#8f8c84').cylinder(0.32, sea + depth - c, { segments: 12, caps: false }).mat('dirt', '#4a5234').cylinder(0.34, 0.9, { y: depth - 0.45, segments: 12, caps: false }); });
  } else {
    b.mat(mat, tint); edge.sweep(b, [[-width, low], [0.22, low], [0, -c], [-width, -c]]);
    if (b.lod < 2) {
      // Weed below, a dark wet belt above it.
      const x = (y: number): number => 0.22 * ((y + c) / (low + c)) + 0.012;
      b.mat('dirt', '#46512f'); edge.sweep(b, [[x(-sea - 0.8), -sea - 0.8], [x(-sea + 0.16), -sea + 0.16]], { open: true });
      b.mat(mat, '#6f6a58'); edge.sweep(b, [[x(-sea + 0.16) - 0.004, -sea + 0.16], [x(-sea + 0.42) - 0.004, -sea + 0.42]], { open: true });
    }
  }
  const stone = style === 'concrete' || style === 'piles' ? ['kerb', '#b5b2a9'] : ['limestone-smooth', '#cdc6b6'];
  b.mat(o.coping ?? stone[0]!, o.coping ? undefined : stone[1]);
  const top: Vec2[] = b.detail ? [[-width, -c], [lip, -c], [lip, -0.05], [lip - 0.05, 0], [-width, 0]] : [[-width, -c], [lip, -c], [lip, 0], [-width, 0]];
  edge.sweep(b, top);
  if (b.lod === 2) return;
  if (b.detail) many(b, shorePlaces(edge, 1.7, { ends: false }), (p) => p.mat('black', '#5d594f').box(0.014, c + 0.004, width + lip + 0.002, { z: (width - lip) / 2, y: -c, skip: 'bk' }), 1);
  if (bollards) many(b, shorePlaces(edge, bollards, { out: -0.55, ends: false }), (p) => mooringBollard(p, { kind: o.bollard }), 4);
  if (ladders && edge.length >= ladders / 2) for (const p of shorePlaces(edge, ladders, { out: lip, ends: false })) b.at(p, (q) => q.at(1.6, 0, 0, (r) => quayLadder(r, { h: sea + 0.9 })));
  if (tyres) many(b, shorePlaces(edge, tyres, { out: lip, up: -sea * 0.5, ends: false }), (p) => tyreFender(p, { r: 0.42, rope: sea * 0.5 - 0.42 }), 4);
  if (rings) many(b, shorePlaces(edge, rings, { out: 0.06, up: -c - 0.25, ends: false }), mooringRing, 4);
}

export type BollardKind = 'mushroom' | 'tee' | 'horn' | 'cleat';

/** Mooring bollard of cast iron, foot at y = 0; `rope` lays two turns of hawser round it. */
export function mooringBollard(b: ModelBuilderApi, o: { kind?: BollardKind; h?: number; color?: string; rope?: boolean } = {}): void {
  const { kind = 'mushroom', h = 0.55, color = '#26292c' } = o, n = b.detail ? 14 : 6;
  if (b.lod === 2) return;
  b.collideCylinder(h * 0.4, h);
  b.mat('iron-black', color);
  if (kind === 'cleat') {
    b.box(0.5, 0.05, 0.16, { bevel: 0.01 }).box(0.08, 0.12, 0.08, { x: -0.1, y: 0.05 }).box(0.08, 0.12, 0.08, { x: 0.1, y: 0.05 });
    b.at({ y: 0.2, x: -0.35, rz: -Math.PI / 2 }, (c) => c.lathe([[0, 0], [0.03, 0.02], [0.045, 0.35], [0.03, 0.68], [0, 0.7]], { segments: 8 }));
    return;
  }
  b.cylinder(h * 0.52, 0.05, { segments: n });
  if (b.detail) b.mat('steel').ring(6, h * 0.42, (c) => c.cylinder(0.018, 0.03, { y: 0.05, segments: 6 })).mat('iron-black', color);
  if (kind === 'mushroom') b.lathe([[h * 0.34, 0.05], [h * 0.25, h * 0.25], [h * 0.23, h * 0.6], [h * 0.42, h * 0.78], [h * 0.42, h * 0.88], [h * 0.25, h], [0, h * 1.03]], { segments: n });
  else if (kind === 'tee') { b.cylinder(h * 0.27, h * 0.86, { segments: n, top: h * 0.2 }); b.at({ x: -h * 0.6, y: h * 0.84, rz: -Math.PI / 2 }, (c) => c.lathe([[0, 0], [h * 0.18, 0.02], [h * 0.15, h * 0.5], [h * 0.15, h * 0.7], [h * 0.18, h * 1.18], [0, h * 1.2]], { segments: n })); }
  else b.mirrorX((c) => c.at({ x: h * 0.02, rz: -0.35 }, (d) => d.lathe([[h * 0.26, 0.05], [h * 0.17, h * 0.4], [h * 0.17, h * 0.75], [h * 0.26, h * 0.95], [0, h * 1.05]], { segments: n })));
  if (o.rope && b.detail) for (const y of [0.24, 0.42]) b.mat('fabric', '#c9b98f').torus(h * 0.3, 0.028, { y: h * y, segments: 14 });
}

/** Iron ring in the quay wall for small boats; looks to -Z, the eye is the origin. */
export function mooringRing(b: ModelBuilderApi): void {
  if (!b.detail) return;
  b.mat('rust', '#6b4a38').at({ rx: Math.PI / 2 }, (c) => c.cylinder(0.05, 0.08, { segments: 8, y: -0.04 })).at({ y: -0.13, z: -0.05, rx: Math.PI / 2 - 0.15 }, (c) => c.torus(0.11, 0.014, { segments: 14 }));
}

/** Steel ladder down the quay wall (wall face z = 0, looks to -Z), hand grips above the edge; `h` = way down from y = 0. */
export function quayLadder(b: ModelBuilderApi, o: { h?: number; w?: number; color?: string; grips?: boolean } = {}): void {
  const { h = 2.3, w = 0.44, color = '#d9a21c', grips = true } = o;
  if (b.lod === 2) return;
  b.mat('metal-painted', color);
  for (const x of [-w / 2, w / 2]) b.tube(grips ? [[x, -h, -0.14], [x, 0.55, -0.14], [x, 0.7, 0.05], [x, 0.7, 0.35], [x, 0, 0.45]] : [[x, -h, -0.14], [x, 0, -0.14], [x, 0, 0.1]], 0.022, { segments: b.detail ? 8 : 3, elbow: b.detail ? 0.1 : 0 });
  if (b.detail) for (let y = -h + 0.2; y < 0; y += 0.3) b.at({ x: -w / 2, y, z: -0.14, rz: -Math.PI / 2 }, (c) => c.cylinder(0.014, w, { segments: 6, caps: false }));
}

export interface QuayStepsOptions {
  w?: number;
  sea?: number;
  /** Steps that go on below the water. */
  below?: number;
  /** `front` broad steps along the edge, `side` narrow stair along the wall with a landing for boats, `seats` high sitting steps with small ones between. */
  style?: 'front' | 'side' | 'seats';
  mat?: string;
  color?: string;
}

/** Stone steps from the quay edge (z = 0, y = 0) down into the water towards -Z. */
export function quaySteps(b: ModelBuilderApi, o: QuayStepsOptions = {}): void {
  const { w = 8, sea = FREEBOARD, below = 3, style = 'front', mat = 'limestone', color = '#c4bba6' } = o;
  const rise = style === 'seats' ? 0.42 : 0.17, run = style === 'seats' ? 0.8 : 0.34;
  const n = style === 'side' ? Math.max(1, Math.floor((sea - 0.15) / rise)) : Math.ceil(sea / rise) + (style === 'seats' ? 1 : below), h = n * rise, d = n * run;
  const flight = (c: ModelBuilderApi, width: number): void => {
    if (b.lod === 2) { c.mat(mat, color).box(width, h, d * 0.5, { y: -h, z: -d / 4 }); return; }
    c.at(0, -h, -d, (e) => e.mat(mat, color).stairs(width, rise, run, n, { solid: true }));
    if (b.detail) for (let i = 0; i < n; i++) {
      const y = -(i + 1) * rise;
      if (y < -sea + 0.35 && y > -sea - 0.2) c.mat('dirt', '#4d5733').box(width + 0.01, rise, run + 0.006, { y: y - rise + 0.004, z: -(i + 0.5) * run, skip: 'bk' });
    }
    for (let i = 0; i < n; i += 2) c.collideBox(width, rise * 2, run * 2, { y: -(i + 2) * rise, z: -(i + 1) * run });
  };
  if (style === 'side') {
    const s = 1.3, landing = 2.2, x = w / 2 - d - landing / 2;
    b.at({ x: w / 2, z: -s / 2, ry: Math.PI / 2 }, (c) => flight(c, s));
    b.mat(mat, color).box(landing, 1.6, s, { x, y: -h - 1.6, z: -s / 2 }).collideBox(landing, 1.6, s, { x, y: -h - 1.6, z: -s / 2 });
    b.mat('ashlar-rough', '#a59a85').box(d, 1.6, s, { x: w / 2 - d / 2, y: -h - 1.6, z: -s / 2 });
    return;
  }
  flight(b, w);
  if (style !== 'seats' || b.lod === 2) return;
  for (const x of w > 9 ? [-w / 2 + 1.2, w / 2 - 1.2] : [0]) for (let i = 0; i < n - 1; i++) b.mat(mat, '#d2cab8').box(1.5, rise / 2, run / 2, { x, y: -(i + 1) * rise, z: -(i + 0.25) * run, skip: 'bk' });
  const k = Math.max(2, Math.floor(w / 3));
  if (b.detail) for (const i of [1, 2]) for (let j = 0; j < k; j++) b.mat('lamp', '#ffe2b0').box(1.1, 0.03, 0.02, { x: (j - (k - 1) / 2) * 3, y: -i * rise - 0.06, z: -i * run - 0.006 });
}
