import type { ModelBuilderApi, Vec2, Vec3 } from '@contracts';
import { MASONRY, PlanLine, drawWall, type Masonry, type WallOpening } from '@kit/fortress/index.ts';
import { drawProp } from '@kit/props/index.ts';
import { turkishFlag } from '@kit/props/street/flags.ts';
import { hallWall } from '@kit/waterfront/index.ts';

/** Top of the quay above the sea. */
export const QUAY = 1.2;
/** Half the side of the square tower. */
export const HALF = 3.85;

/** Small cream limestone, repaired and washed clean. */
export const CREAM: Masonry = {
  ...MASONRY.restored,
  courses: [{ h: 1.6, mat: 'rubble-wall', tints: ['#dccfb5', '#d9cbb0', '#dfd3bb', '#d6c8ac'], uv: 1.7 }],
  far: { h: 1, mat: 'limestone', tints: ['#cfc3aa'] }, arch: { h: 1, mat: 'limestone-pale', tints: ['#d8ccb2'] },
  blocks: ['#e2d8c4', '#cbbda2', '#c4b69b'], bump: 0.03, density: 0.1,
};

const DECK = QUAY + 17.5, INNER = HALF - 1.15, VOID = INNER - 1.15, FLIGHTS = 10, RISE = 1.75, CABIN = 4.25, CABIN_H = 3.8;
const octagon = (r: number): Vec2[] => Array.from({ length: 8 }, (_, i) => [Math.cos((-i * Math.PI) / 4) * r, Math.sin((-i * Math.PI) / 4) * r]);
const at = (outline: readonly Vec2[], y: number): Vec3[] => outline.map(([x, z]) => [x, y, z]);

/** Square shaft with stairs to walk up, white corbels, balcony, cabin of eight sides, lead dome with a second balcony, flagpole. */
export function tower(b: ModelBuilderApi): void {
  shaft(b);
  if (b.lod < 2) stairs(b);
  balcony(b);
  cabin(b);
  dome(b);
}

function shaft(b: ModelBuilderApi): void {
  const w = HALF * 2, line = new PlanLine([[HALF, QUAY, HALF], [HALF, QUAY, -HALF], [-HALF, QUAY, -HALF], [-HALF, QUAY, HALF]], true);
  const slit = (side: number, y: number, x = 0): WallOpening => ({ s: (side + 0.5) * w + x, y: QUAY + y, w: 0.28, h: 0.8, shape: 'rect', depth: 0.5, ring: 0 });
  const small = (side: number): WallOpening => ({ s: (side + 0.5) * w, y: QUAY + 13.1, w: 0.75, h: 1.25, depth: 0.6, ring: 0.16 });
  const openings: WallOpening[] = [
    { s: 1.5 * w, y: QUAY, w: 1.25, h: 2.35, kind: 'through', ring: 0.3 },
    ...[0, 1, 2, 3].flatMap((side) => [small(side), slit(side, 10.4, 0.7), slit(side, 6.2, -0.5)]), slit(3, 3.4, 1), slit(0, 9, -1.6),
  ];
  drawWall(b, { line, top: () => DECK - 0.3, style: CREAM, thickness: 1.15, batter: 0.004, datum: QUAY, openings, worn: 0.02, seed: 1763, hollow: !b.detail, cell: 1.3 });
  const t = 1.15, h = DECK - QUAY - 0.4, y = QUAY, side = HALF - 0.63;
  for (const s of [1, -1]) b.collideBox(t, h, w, { x: s * (HALF - t / 2), y }).collideBox(side, h, t, { x: s * (0.63 + side / 2), y, z: -HALF + t / 2 });
  b.collideBox(w, h, t, { y, z: HALF - t / 2 }).collideBox(1.26, h - 2.35, t, { y: y + 2.35, z: -HALF + t / 2 });
}

/** Ten flights round an open well, from the court up to the cabin. */
function stairs(b: ModelBuilderApi): void {
  const steps = 10, run = (2 * VOID) / steps, w = INNER - VOID, mid = (INNER + VOID) / 2;
  const corner = (k: number): Vec2 => { const [x, z] = ([[1, -1], [1, 1], [-1, 1], [-1, -1]] as const)[(k % 4) as 0 | 1 | 2 | 3]; return [x * VOID, z * VOID]; };
  if (b.detail) {
    b.solid(() => {
      for (let k = 0; k < FLIGHTS; k++) {
        const y = QUAY + k * RISE, [x, z] = corner(k), s = mid / VOID;
        b.at({ ry: (-k * Math.PI) / 2 }, () => void b.mat('wood-deck', '#a98a63').at(mid, y, -VOID, () => b.stairs(w, RISE / steps, run, steps)));
        if (k > 0) b.mat('wood-deck', '#a98a63').box(w, 0.12, w, { x: x * s, y: y - 0.12, z: z * s });
      }
    });
    b.mat('paving-slab', '#c9bea8').box(2 * INNER, 0.03, 2 * INNER, { y: QUAY });
    const rail = Array.from({ length: FLIGHTS + 1 }, (_, k): Vec3 => { const [x, z] = corner(k); return [x, QUAY + k * RISE, z]; });
    b.mat('iron-black').balustrade(rail, { style: 'bars', h: 0.95, step: 0.22, post: 3.1 });
    b.light([0, QUAY + 6, 0], { color: '#ffd29a', intensity: 80, range: 13 });
  }
}

/** Floor with the hole for the last flight, corbels that carry the points of the octagon, iron railing. */
function balcony(b: ModelBuilderApi): void {
  const r = 5.5, y = DECK - 0.32, c = r * Math.SQRT1_2;
  const hole: Vec2[] = [[INNER, 0.1], [INNER, INNER], [-VOID, INNER], [-VOID, VOID], [VOID, VOID], [VOID, 0.1]];
  const slab = (): void => void b.mat('stucco-white', '#f1ede3').extrude(octagon(r), 0.32, { y, holes: b.detail ? [hole] : [] });
  if (b.detail) b.solid(slab);
  else slab();
  b.mat('stucco-white', '#ece7dc');
  for (let k = 0; k < 4; k++) b.at({ ry: (k * Math.PI) / 2 }, () => {
    const a: Vec3 = [-c, y, -c], v: Vec3 = [0, y, -r], e: Vec3 = [c, y, -c], foot: Vec3 = [0, y - 2.5, -HALF - 0.02];
    b.mesh([...a, ...v, ...foot, ...v, ...e, ...foot], [0, 1, 2, 3, 4, 5]);
  });
  if (b.lod === 2) return;
  b.mat('stucco-white', '#f4f0e7').sweep([[-0.1, 0], [0.1, 0], [0.16, 0.12], [0.16, 0.22], [-0.1, 0.22]], at(octagon(r), DECK - 0.22), { closed: true });
  b.mat('metal-painted', '#5d5f5e').balustrade(at(octagon(r - 0.12), DECK), { style: b.detail ? 'lattice' : 'bars', h: 1.1, post: 2.1, closed: true, lattice: { pattern: 'diamond', step: 0.24 } });
  // The railing stops people: one box per side.
  b.ring(8, 0, () => void b.collideBox(4.2, 1.15, 0.12, { z: -(r - 0.12) * Math.cos(Math.PI / 8), y: DECK }), { start: Math.PI / 8 });
  if (b.detail) for (const a of [0.4, 2.2, 3.7, 5.4]) b.anchor(`photo.${Math.ceil(a)}`, [-Math.sin(a) * 4.7, DECK, -Math.cos(a) * 4.7], a);
}

function cabin(b: ModelBuilderApi): void {
  const apothem = CABIN * Math.cos(Math.PI / 8), side = 2 * CABIN * Math.sin(Math.PI / 8), walls = '#f3efe6';
  b.at(0, DECK, 0, () => {
    if (b.lod === 2) b.mat('stucco-white', walls).ring(1, 0, () => void b.extrude(octagon(CABIN), CABIN_H));
    else b.ring(8, apothem, (_, i) => {
      // Sides 1, 3, 5, 7 have doors to the balcony, one of them stands open.
      hallWall(b, side + 0.02, CABIN_H, [i === 3 ? { x: side / 2, y: 0, w: 1.15, h: 2.75 } : { x: side / 2, y: 0.45, w: 1.35, h: 2.3, window: { panes: [2, 3], frame: 'wood-light', surround: b.detail ? 0.1 : 0 } }], { mat: 'stucco-white', color: walls, insideColor: '#e9dfca', t: 0.28 });
    }, { start: Math.PI / 8 });
    if (b.lod === 2) return;
    // Pilasters on the corners, cornice.
    b.mat('stucco-white', '#fbf8f0').ring(8, CABIN - 0.02, () => void b.box(0.5, CABIN_H - 0.3, 0.22).box(0.62, 0.22, 0.32).box(0.62, 0.22, 0.32, { y: CABIN_H - 0.62 }));
    b.sweep([[-0.3, 0], [0.12, 0], [0.16, 0.16], [0.34, 0.3], [0.38, 0.42], [-0.3, 0.42]], at(octagon(CABIN), CABIN_H - 0.4), { closed: true });
    if (!b.detail) return;
    b.mat('wood-light', '#b98f5e').polygon([...octagon(CABIN - 0.1)].reverse().map(([x, z]): Vec3 => [x, CABIN_H - 0.02, z]));
    b.mat('brass').cylinder(0.03, 0.8, { y: CABIN_H - 0.8 }).torus(0.55, 0.03, { y: CABIN_H - 0.8 }).mat('lamp', '#ffe2ae').ring(8, 0.55, () => void b.sphere(0.07, { y: CABIN_H - 0.72, segments: 8 }));
    b.light([0, CABIN_H - 1, 0], { color: '#ffd8a0', intensity: 130, range: 14, when: 'night' });
    drawProp(b, 'tea-house-set', { x: -1.3, z: -1.6 });
    b.mat('iron-black').balustrade([[INNER, 0, 0.05], [VOID, 0, 0.05], [VOID, 0, VOID], [-VOID, 0, VOID]], { style: 'bars', h: 0.95, step: 0.15 });
  });
}

/** Ribbed lead bell that narrows to a neck, carrying the upper balcony, the mast and its gilded finial. */
function dome(b: ModelBuilderApi): void {
  const y0 = DECK + CABIN_H, seg = 8, neck = y0 + 4.75;
  const profile: Vec2[] = b.lod === 2 ? [[4.7, 0], [4.2, 1.4], [2.7, 3], [2.05, 4.75]] : [[4.35, -0.02], [4.75, 0.02], [4.72, 0.14], [4.42, 0.34], [4.3, 0.7], [4.12, 1.3], [3.78, 1.95], [3.3, 2.55], [2.75, 3.05], [2.36, 3.5], [2.14, 4.05], [2.05, 4.75]];
  b.mat('lead', '#7d8790');
  shell(b, profile, y0, seg);
  if (b.lod < 2) {
    b.mat('lead', '#69737c');
    for (let i = 0; i < 24; i++) {
      const f = (i % 3) / 3, a = Math.floor(i / 3), p = (r: number): Vec2 => { const o = octagon(r), [q, e] = [o[a]!, o[(a + 1) % 8]!]; return [q[0] + (e[0] - q[0]) * f, q[1] + (e[1] - q[1]) * f]; };
      if (b.detail || f === 0) b.tube(profile.slice(3).map(([r, y]): Vec3 => { const [x, z] = p(r); return [x, y0 + y, z]; }), f === 0 ? 0.055 : 0.028, { segments: b.detail ? 5 : 3 });
    }
    // Round dormers in the neck.
    b.ring(4, 2.45, () => void b.at({ y: y0 + 3.45 }, () => b.mat('lead', '#6c767f').box(0.95, 0.75, 0.9, { z: 0.35 }).at({ y: 0.72, z: 0.35, rx: Math.PI / 2 }, () => void b.cylinder(0.47, 0.9, { y: -0.45, segments: 14 })).mat('glass-dark').at({ y: 0.66, z: -0.08, rx: -Math.PI / 2 }, () => void b.cylinder(0.3, 0.05, { segments: 14 }))), { start: Math.PI / 8 });
  }
  b.mat('lead', '#68727b').at({ y: neck }, () => void shell(b, [[2.05, -0.3], [2.55, 0.1], [2.72, 0.16], [2.72, 0.34], [0, 0.36]], 0, seg));
  const top = neck + 0.35;
  if (b.lod < 2) b.mat('metal-painted', '#5d5f5e').balustrade(at(octagon(2.6), top), { style: b.detail ? 'lattice' : 'bars', h: 1, post: 2, closed: true, lattice: { pattern: 'diamond', step: 0.24 } });
  // Mast 14 m high, gilded finial at 43 m above the sea.
  b.mat('white').lathe([[0.75, 0], [0.75, 0.35], [0.42, 0.55], [0.34, 1.1], [0.2, 1.3], [0.16, 1.4], [0.1, 9.4], [0, 9.4]], { y: top, segments: 12 });
  b.mat('gold').lathe([[0.1, 9.3], [0.36, 9.45], [0.42, 9.75], [0.3, 10.1], [0.14, 10.3], [0.26, 10.6], [0.24, 10.8], [0.1, 11], [0.17, 11.4], [0.13, 12.1], [0.04, 13.2], [0, 13.3]], { y: top, segments: b.lod === 2 ? 5 : 14, caps: false });
  b.at({ x: 0.13, y: top + 8.6, ry: 0.5 }, () => turkishFlag(b, 1.9));
  if (b.lod === 2) return;
  // Night: turquoise light on the lead, violet white under the eaves, as the real one has been lit since 2023.
  for (const [x, z] of [[1, 1], [-1, -1]] as const) {
    b.light([x * 4.6, y0 + 0.6, z * 4.6], { color: '#35d6e8', intensity: 160, range: 9, direction: [-x * 0.5, 0.7, -z * 0.5], angle: 1, when: 'night' });
    b.light([x * 3.7, DECK + 0.3, z * 3.7], { color: '#d8ccff', intensity: 110, range: 9, when: 'night' });
  }
}

/** Skin over an octagon that changes its size from bottom to top; flat faces, sharp corners. */
function shell(b: ModelBuilderApi, profile: readonly Vec2[], y: number, n: number): void {
  for (let i = 0; i < n; i++) {
    const [a, e] = [(-i * Math.PI * 2) / n, (-(i + 1) * Math.PI * 2) / n], positions: number[] = [], indices: number[] = [];
    for (const [r, h] of profile) positions.push(Math.cos(a) * r, y + h, Math.sin(a) * r, Math.cos(e) * r, y + h, Math.sin(e) * r);
    for (let k = 0; k + 1 < profile.length; k++) indices.push(2 * k, 2 * k + 1, 2 * k + 3, 2 * k, 2 * k + 3, 2 * k + 2);
    b.mesh(positions, indices, { smooth: true });
  }
}
