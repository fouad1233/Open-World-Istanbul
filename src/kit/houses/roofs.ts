import type { ModelBuilderApi, Vec2, Vec3 } from '@contracts';
import { bar, face, rod, slab } from './shapes.ts';
import { shade } from './palette.ts';

export interface TiledRoofOptions {
  /** Building below, without the eaves. */
  w: number;
  d: number;
  /** Ridge above the eaves; default from a 27 degree pitch. */
  h?: number;
  eave?: number;
  /** Overhang at the gable ends; default as wide as the eaves. */
  verge?: number;
  kind?: 'hip' | 'gable';
  /** Direction of the ridge; default along the longer side. `z` turns the gable to the street. */
  ridge?: 'x' | 'z';
  old?: boolean;
  /** Boards under the eaves and along their edge. */
  soffit?: string;
  /** Wall material of the gable ends. */
  gableMat?: string;
  gableColor?: string;
  /** Sawn verge boards and a finial at the gable, as on Büyükada. */
  carved?: boolean;
  /** The back end runs into a larger roof: no gable, no boards there. Only with `ridge: 'z'`. */
  dies?: boolean;
}

/** Roof of round tiles with boarded eaves. y = 0 is the top of the walls. */
export function tiledRoof(b: ModelBuilderApi, o: TiledRoofOptions): void {
  const eave = o.eave ?? 0.7;
  const alongZ = (o.ridge ?? (o.d > o.w ? 'z' : 'x')) === 'z';
  if (alongZ) return void b.at({ ry: Math.PI / 2 }, () => roofX(b, o, o.d, o.w, eave));
  roofX(b, o, o.w, o.d, eave);
}

function roofX(b: ModelBuilderApi, o: TiledRoofOptions, w: number, d: number, eave: number): void {
  const [x, z] = [w / 2 + (o.kind === 'gable' ? (o.verge ?? eave) : eave), d / 2 + eave];
  const h = o.h ?? z * 0.52;
  const board = b.lod === 2 ? 0 : 0.16;
  const tile = o.old ? 'roof-tile-old' : 'roof-tile';
  const soffit = o.soffit ?? '#f3efe6';
  if (board) {
    b.mat('white', shade(soffit, 0.96)).box(x * 2, board, z * 2, { skip: 't' });
    if (b.detail) {
      b.mat('white', shade(soffit, 0.8));
      // Shadow gaps between the boards of the soffit.
      for (const s of [1, -1]) {
        for (let k = 1; k * 0.2 < eave - 0.05; k++) {
          b.quad([x, -0.004, s * (z - k * 0.2) - 0.008], [x, -0.004, s * (z - k * 0.2) + 0.008], [-x, -0.004, s * (z - k * 0.2) + 0.008], [-x, -0.004, s * (z - k * 0.2) - 0.008]);
          b.quad([s * (x - k * 0.2) + 0.008, -0.004, -z], [s * (x - k * 0.2) + 0.008, -0.004, z], [s * (x - k * 0.2) - 0.008, -0.004, z], [s * (x - k * 0.2) - 0.008, -0.004, -z]);
        }
      }
      b.mat('metal-painted', '#8d8f8e');
      for (const s of [1, -1]) rod(b, [[x + 0.02, board - 0.02, s * (z + 0.05)], [-x - 0.02, board - 0.02, s * (z + 0.05)]], 0.055, 6);
    }
  }
  b.mat(tile);
  const y = board, top = board + h;
  const gable = o.kind === 'gable';
  const r = gable ? x : Math.max(0, x - z);
  const [fl, fr, br, bl]: Vec3[] = [[x, y, -z], [-x, y, -z], [-x, y, z], [x, y, z]] as Vec3[];
  const [ra, rb]: Vec3[] = [[r, top, 0], [-r, top, 0]] as Vec3[];
  if (r > 0.01) b.polygon([fl!, fr!, rb!, ra!]).polygon([br!, bl!, ra!, rb!]);
  else b.polygon([fl!, fr!, ra!]).polygon([br!, bl!, ra!]);
  if (!gable) b.polygon([bl!, fl!, ra!]).polygon([fr!, br!, rb!]);
  if (b.detail) {
    b.mat(tile, o.old ? '#7c4a3a' : '#a34c33');
    const cap = 0.11;
    if (r > 0.01) rod(b, [[r, top, 0], [-r, top, 0]], cap, 6);
    if (!gable) for (const [sx, a] of [[1, ra!], [-1, rb!]] as const) for (const sz of [1, -1]) rod(b, [[sx * x, y, sz * z], a], cap, 6);
  }
  if (!gable) return;
  for (const s of o.dies ? [1] : [1, -1]) b.at({ ry: (-s * Math.PI) / 2 }, () => {
    // Frame of the gable wall: -Z looks outwards, x runs along the depth.
    b.mat(o.gableMat ?? 'wood-painted', o.gableColor);
    const k = d / 2;
    b.polygon([[k, y, -w / 2], [-k, y, -w / 2], [0, y + (h * k) / z, -w / 2]]);
    if (b.lod === 2) return;
    const f = -x;
    b.mat('white', soffit);
    slab(b, [[-z, y - 0.12], [0, top - 0.12], [z, y - 0.12], [z, y + 0.06], [0, top + 0.08], [-z, y + 0.06]], f, 0.06);
    b.polygon([[0, top - 0.02, -w / 2], [-z, y - 0.02, -w / 2], [-z, y - 0.02, f], [0, top - 0.02, f]]).polygon([[z, y - 0.02, -w / 2], [0, top - 0.02, -w / 2], [0, top - 0.02, f], [z, y - 0.02, f]]);
    if (!b.detail || !o.carved) return;
    const n = Math.round(Math.hypot(z, h) / 0.22);
    for (const q of [1, -1]) for (let i = 1; i < n; i++) {
      const t = i / n;
      b.at(q * z * (1 - t), y - 0.12 + h * t, f + 0.03, () => b.box(0.11, 0.13, 0.03, { y: -0.12, taper: [0.4, 1] }));
    }
    // King post with a pendant, collar beam and a pierced fan.
    bar(b, 0, top - h * 0.52, f + 0.03, 0.1, h * 0.52 + 0.7, 0.08, '');
    b.sphere(0.09, { y: top + 0.62, z: f + 0.03, segments: 8 }).cone(0.09, 0.22, { y: top - h * 0.52 - 0.1, z: f + 0.03, segments: 6 });
    const reach = z * 0.44;
    bar(b, 0, top - h * 0.44, f + 0.03, reach * 2, 0.09, 0.06, '');
    for (let i = 1; i < 6; i++) for (const q of [1, -1]) rod(b, [[0, top - h * 0.44, f + 0.02], [q * reach * (i / 6), top - h * 0.44 * (i / 6) - 0.1, f + 0.02]], 0.018, 4);
  });
}

export interface FlatRoofOptions {
  w: number;
  d: number;
  parapet?: number;
  mat?: string;
  color?: string;
}

/** Flat roof with a parapet and coping. y = 0 is the top of the walls. */
export function flatRoof(b: ModelBuilderApi, o: FlatRoofOptions): void {
  const p = o.parapet ?? 0.7;
  b.mat('roof-felt').box(o.w, 0.05, o.d, { skip: 'b' });
  if (p < 0.05) return;
  b.mat(o.mat ?? 'plaster', o.color);
  const t = 0.18;
  for (const [w, x, z, ry] of [[o.w, 0, -o.d / 2, 0], [o.w, 0, o.d / 2, Math.PI], [o.d, -o.w / 2, 0, Math.PI / 2], [o.d, o.w / 2, 0, -Math.PI / 2]] as const) {
    b.at({ x, z, ry }, () => {
      if (b.lod === 2) return face(b, 0, 0, 0, w, p);
      b.box(w, p, t, { z: t / 2, skip: 'blr' });
      if (b.detail) b.at(0, p, 0, () => b.mat('limestone-pale').box(w + 0.08, 0.07, t + 0.1, { z: t / 2 }).mat(o.mat ?? 'plaster', o.color));
    });
  }
}

/** Small dome with drum, ribs and finial, for corner bays and turrets. */
export function cornerDome(b: ModelBuilderApi, o: { r: number; rise?: number; mat?: string; color?: string; drum?: number; shape?: 'dome' | 'onion' | 'spire' }): void {
  const { r } = o;
  const drum = o.drum ?? 0.5, rise = o.rise ?? r * 1.15;
  b.mat('limestone-pale').cylinder(r * 0.94, drum, { segments: 16, caps: false });
  if (b.detail) b.lathe([[r * 0.94, drum - 0.16], [r * 1.06, drum - 0.1], [r * 1.08, drum], [r, drum + 0.03]], { segments: 24, caps: false });
  b.mat(o.mat ?? 'lead', o.color);
  b.at(0, drum, 0, () => {
    const curve: Vec2[] = o.shape === 'spire'
      ? [[r * 1.18, -0.08], [r * 0.98, rise * 0.1], [r * 0.62, rise * 0.4], [r * 0.3, rise * 0.72], [0.05, rise]]
      : o.shape === 'onion'
        ? [[r * 0.92, 0], [r * 1.12, rise * 0.16], [r * 1.12, rise * 0.32], [r * 0.86, rise * 0.54], [r * 0.4, rise * 0.76], [r * 0.12, rise * 0.92], [0.05, rise]]
        : [[r, 0], [r * 0.985, rise * 0.2], [r * 0.9, rise * 0.45], [r * 0.72, rise * 0.7], [r * 0.42, rise * 0.9], [0.05, rise]];
    b.lathe(curve, { segments: 24, caps: false });
    if (b.detail) {
      b.mat(o.mat ?? 'lead', '#6f7b82');
      for (let i = 0; i < 8; i++) b.at({ ry: (i * Math.PI) / 4 }, () => rod(b, curve.map(([x, y]): Vec3 => [0, y, -x]), 0.03, 4));
    }
    b.mat('lead-dark').lathe([[0.12, rise - 0.04], [0.06, rise + 0.15], [0.14, rise + 0.3], [0.05, rise + 0.45], [0.015, rise + 1.1]], { segments: 8, caps: false });
  });
}
