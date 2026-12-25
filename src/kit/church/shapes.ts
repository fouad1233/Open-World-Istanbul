import type { ModelBuilderApi, Vec2, Vec3 } from '@contracts';
import { archCurve } from '../ottoman/index.ts';

/** Material id and optional tint. */
export type Surface = readonly [id: string, tint?: string];

/** Colours shared by the kit. */
export const SURF = {
  brick: ['brick-byzantine', '#b9765c'],
  brickDark: ['brick-old', '#8a4a39'],
  redBrick: ['brick', '#a24a38'],
  stone: ['limestone', '#cdbfa2'],
  pale: ['limestone-pale', '#e4ddcb'],
  marble: ['marble'],
  lead: ['lead'],
  tile: ['roof-tile-old', '#a4573c'],
  iron: ['iron-black'],
  wood: ['wood-dark'],
  gold: ['gold'],
} as const satisfies Record<string, Surface>;

export const use = (b: ModelBuilderApi, s: Surface): ModelBuilderApi => b.mat(s[0], s[1]);

/** Shape of the head of an opening. */
export type Head = 'round' | 'pointed' | 'flat' | 'segmental';

/** Height of the head above the springing line. */
export function headRise(w: number, head: Head): number {
  return head === 'round' ? w / 2 : head === 'pointed' ? w * 0.8 : head === 'segmental' ? w * 0.18 : 0;
}

/** Head of an opening from the left foot to the right foot; feet at y = 0. */
export function headCurve(w: number, head: Head, n: number): Vec2[] {
  if (head === 'flat') return [[-w / 2, 0], [w / 2, 0]];
  return archCurve(w, headRise(w, head), n).reverse();
}

/** Outline of an opening of total height `h`: up the left jamb, over the head, down the right one. */
export function openingPoints(w: number, h: number, head: Head, n: number): Vec2[] {
  const spring = Math.max(0, h - headRise(w, head));
  return [[-w / 2, 0], ...headCurve(w, head, n).map(([x, y]): Vec2 => [x, y + spring]), [w / 2, 0]];
}

/** Flat shape on a wall face, looking to -Z. Points run clockwise in x, y. */
export function face(b: ModelBuilderApi, pts: readonly Vec2[], x = 0, y = 0, z = 0): void {
  b.polygon(pts.map(([px, py]): Vec3 => [x + px, y + py, z]));
}

/** Raised frame round an opening (jambs and head, no sill): voussoirs of brick arches, surrounds of windows. */
export function archFrame(b: ModelBuilderApi, w: number, h: number, head: Head, band: number, depth: number, x = 0, y = 0, z = 0): void {
  if (b.lod === 2) return;
  const n = b.lod ? 4 : 8;
  const spring = Math.max(0, h - headRise(w, head));
  const inner = openingPoints(w, h, head, n);
  const k = (w + 2 * band) / w;
  const outer: Vec2[] = [[-w / 2 - band, 0], ...headCurve(w, head, n).map(([px, py]): Vec2 => [px * k, spring + (head === 'flat' ? band : py * k)]), [w / 2 + band, 0]];
  const at = (p: Vec2, dz: number): Vec3 => [x + p[0], y + p[1], z - dz];
  for (let i = 0; i < inner.length - 1; i++) {
    const [a, c, d, e] = [inner[i]!, outer[i]!, outer[i + 1]!, inner[i + 1]!];
    b.quad(at(a, depth), at(c, depth), at(d, depth), at(e, depth));
    if (b.lod) continue;
    b.quad(at(c, depth), at(c, 0), at(d, 0), at(d, depth));
    b.quad(at(a, 0), at(a, depth), at(e, depth), at(e, 0));
  }
}

/** Runs `fn` on the faces of a w x d block centred on the origin: 0 front, 1 right (+X), 2 back, 3 left (-X). The face lies on z = 0 of its frame. */
export function faces(b: ModelBuilderApi, w: number, d: number, fn: (b: ModelBuilderApi, length: number, face: number) => void, which: readonly number[] = [0, 1, 2, 3]): void {
  for (const i of which) {
    const side = i % 2 === 1;
    const t = [{ z: -d / 2 }, { x: w / 2, ry: -Math.PI / 2 }, { z: d / 2, ry: Math.PI }, { x: -w / 2, ry: Math.PI / 2 }][i]!;
    b.at(t, (c) => fn(c, side ? d : w, i));
  }
}

/** Centres of `n` equal bays along a length. */
export function bays(length: number, n: number): number[] {
  return Array.from({ length: n }, (_, i) => -length / 2 + (length * (i + 0.5)) / n);
}

/** Barrel roof whose ridge runs along z, springing at y = 0, with a flat arched gable at both ends. */
export function barrelRoof(b: ModelBuilderApi, span: number, len: number, rise: number, roof: Surface, gable?: Surface): void {
  const n = b.lod === 0 ? 14 : b.lod === 1 ? 8 : 4;
  const pts = Array.from({ length: n + 1 }, (_, i): Vec2 => [-(span / 2) * Math.cos((Math.PI * i) / n), rise * Math.sin((Math.PI * i) / n)]);
  const e = 0.25;
  use(b, roof);
  for (let i = 0; i < n; i++) {
    const [p, q] = [pts[i]!, pts[i + 1]!];
    b.quad([p[0], p[1] + e, -len / 2 - e], [p[0], p[1] + e, len / 2 + e], [q[0], q[1] + e, len / 2 + e], [q[0], q[1] + e, -len / 2 - e]);
    for (const s of [-1, 1]) {
      const z = s * (len / 2 + e);
      const lip: Vec3[] = [[p[0], p[1], z], [p[0], p[1] + e, z], [q[0], q[1] + e, z], [q[0], q[1], z]];
      b.polygon(s < 0 ? lip : lip.reverse());
    }
  }
  if (!gable) return;
  use(b, gable);
  face(b, pts, 0, 0, -len / 2);
  b.at({ ry: Math.PI }, (c) => face(c, pts, 0, 0, -len / 2));
}

/** Gable triangle on a wall face looking to -Z, foot at y. */
export function pediment(b: ModelBuilderApi, w: number, h: number, x = 0, y = 0, z = 0): void {
  face(b, [[-w / 2, 0], [0, h], [w / 2, 0]], x, y, z);
}
