import type { LandmarkBuilder, ModelBuilderApi, Vec3 } from '@contracts';
import { drawProp } from '@kit/props/index.ts';
import { strip } from './parts/along.ts';
import { glaze } from './parts/dress.ts';
import { Front, type Skin } from './parts/front.ts';
import { hedgeRow } from './parts/green.ts';
import { acUnit, NAVY, thinRail } from './parts/outside.ts';
import { WHITE } from './parts/skins.ts';

/**
 * The stationer beside the plane avenue: two pavilions under wide white eaves and low dark roofs, a lower part between them, brown brick in a white
 * frame, a railed walk to the door on the west side. Origin: middle of the roofs of the map; -Z looks west to the stream, +X north. Sizes measured in
 * a film of the owner of the game (December 2026): soffit 3.9 m, eaves 1.06 m, windows up to 3.45 m.
 */
type B = ModelBuilderApi;
const BRICK: Skin = ['brick', '#8a7a6e'], TILES: Skin = ['roof-tile', '#5f5650'], SETTS: Skin = ['cobble', '#6d6e70'], KERB: Skin = ['concrete', '#8f8f8a'], SLABS: Skin = ['concrete', '#c6c4bd'];
const POSTER = '#eceae4', INK = '#b02a2c';
/** Half depth of walls and roofs, eaves, heights: head of windows, soffit. */
const [WALL, ROOF, EAVES, HEAD, SOFFIT] = [3.6, 4.65, 1.06, 3.45, 3.92];
/** Pavilions between these x, measured at the roof. */
const SOUTH = [-10.1, -1.5] as const, NORTH = [0.9, 10.1] as const;
/** Top of the walk before the west door over the grass. */
const DECK = 0.36;

interface Glass { from: number; sill: number; doors?: boolean; posters?: 'low' | 'full' | 'none' }

/** White posts and beam round brown brick; one field of glass in the middle, in it two leaves of a door when asked. */
function shopFront(b: B, w: number, o: Glass): void {
  const f = new Front(b, w, SOFFIT, [0, SOFFIT]), post = 0.44, [u0, u1] = [o.from, w - o.from];
  f.skin(WHITE).block(0, -0.8, post, SOFFIT, 0.08, 0, false).block(w - post, -0.8, w, SOFFIT, 0.08, 0, false).block(post, HEAD, w - post, SOFFIT, 0.08, 0);
  f.skin(BRICK).rect(post, -0.8, u0, HEAD).rect(u1, -0.8, w - post, HEAD).rect(u0, -0.8, u1, o.sill);
  if (b.lod === 2) return void f.b.mat('window'), void f.rect(u0, o.sill, u1, HEAD, 0.02);
  f.reveal(u0, o.sill, u1, HEAD, 0.1);
  const leaf = o.doors ? 0.95 : 0, m = (u0 + u1) / 2, cuts = o.doors ? [u0, m - leaf, m + leaf, u1] : [u0, m, u1];
  for (let i = 1; i < cuts.length; i++) {
    const door = o.doors && i === 2;
    glaze(f, cuts[i - 1]!, o.sill, cuts[i]!, door ? o.sill + 2.35 : HEAD, 0.1, { grid: door ? [2, 1] : [1, 1], frame: NAVY, bar: 0.1, tint: '#4a5358' });
    if (door) glaze(f, cuts[1]!, o.sill + 2.35, cuts[2]!, HEAD, 0.1, { grid: [1, 1], frame: NAVY, bar: 0.1, tint: '#4a5358' });
    if (door && b.detail) for (const s of [-1, 1]) f.skin(NAVY).block(m + s * 0.1 - 0.018, o.sill + 0.95, m + s * 0.1 + 0.018, o.sill + 1.45, 0.05, -0.04);
  }
  if (!b.detail || o.posters === 'none') return;
  const low = o.posters === 'low', y0 = o.sill + 0.12, y1 = low ? o.sill + 1.12 : HEAD - 0.12, words = ['KIRTASİYE', 'KOPYA', 'DEFTER', 'ÇIKTI'];
  const sheets = o.doors ? [[u0, cuts[1]!], [cuts[1]!, m], [m, cuts[2]!], [cuts[2]!, u1]] : [[u0, m], [m, u1]];
  sheets.forEach(([a, c], i) => {
    const [l, r] = [a! + 0.12, c! - 0.12];
    f.skin(['paper', POSTER]).rect(l, y0, r, i === 1 || i === 2 ? Math.min(y1, o.sill + 2.2) : y1, -0.05);
    f.stand((l + r) / 2, low ? y0 + 0.1 : y1 - 0.45, () => b.sign(words[i % 4]!, Math.min(1.3, r - l) - 0.04, 0.26, { z: -0.01, background: POSTER, color: INK }), -0.045);
  });
}

/** One pavilion between two x: four fronts, soffit, white edge, tiles. */
function pavilion(b: B, [x0, x1]: readonly [number, number], south: boolean): void {
  const [a, c] = [x0 + EAVES, x1 - EAVES], w = c - a, x = (a + c) / 2;
  b.at({ x, z: WALL, ry: Math.PI }, () => {
    shopFront(b, w, { from: 1.05, sill: 0.42, doors: true, posters: south ? 'low' : 'full' });
    b.solid(() => b.mat(...KERB).box(w - 2.6, 0.2, 0.5, { z: -0.25 }));
  });
  b.at({ x, y: south ? DECK : 0, z: -WALL }, () => shopFront(b, w, { from: 0.95, sill: 0.04, doors: true, posters: 'none' }));
  // The two narrow sides have a pair of tall windows; the inner ones are half hidden behind the lower part.
  for (const s of [-1, 1]) b.at({ x: s < 0 ? a : c, ry: s < 0 ? Math.PI / 2 : -Math.PI / 2 }, () => {
    if ((s < 0) !== south) return void b.mat(...WHITE).at({ y: -0.8 }, () => b.box(WALL * 2, SOFFIT + 0.8, 0.02, { skip: 'tblrk' }));
    for (const k of [-1, 1]) b.at({ x: k * WALL / 2 }, () => shopFront(b, WALL, { from: 0.86, sill: 0.5, posters: 'full' }));
  });
  b.at({ x: (x0 + x1) / 2, y: SOFFIT }, () => {
    b.mat(...WHITE).box(x1 - x0, 0.26, ROOF * 2, { taper: 1.008 });
    b.mat(...TILES).roof('hip', x1 - x0 + 0.1, ROOF * 2 + 0.1, 1.75, { y: 0.34, overhang: 0, thickness: 0.09 });
  });
  b.collideBox(w, SOFFIT + 1, WALL * 2, { x });
  b.collideBox(x1 - x0, 0.3, ROOF * 2, { x: (x0 + x1) / 2, y: SOFFIT });
}

/** The lower part between them: brick with one window to the garden, an awning before its door on the other side. */
function link(b: B): void {
  const [x0, x1] = [SOUTH[1] - EAVES, NORTH[0] + EAVES], w = x1 - x0, x = (x0 + x1) / 2, d = WALL - 0.5, h = 3.1;
  for (const [z, ry] of [[d, Math.PI], [-d, 0]] as const) b.at({ x, z, ry }, () => {
    const f = new Front(b, w, h, [0, h]);
    f.skin(BRICK).rect(0, -0.8, w, h);
    if (b.lod === 2) return;
    glaze(f, w / 2 - 0.9, z > 0 ? 0.9 : 0.1, w / 2 + 0.9, 2.5, -0.02, { grid: [2, 1], frame: NAVY, bar: 0.1, tint: z > 0 ? '#c9c9c2' : '#4a5358' });
    if (z < 0 && b.detail) b.at({ y: 2.95, z: -0.05, rx: -0.32 }, () => b.mat('canvas-awning', '#b8ab86').box(w - 0.3, 0.03, 1.5, { z: -0.75 }).box(w - 0.3, 0.2, 0.02, { z: -1.5, y: -0.17 }));
  });
  b.mat('roof-felt', '#4b4a49').box(w, 0.16, d * 2 + 0.5, { x, y: h });
  b.collideBox(w, h, d * 2, { x });
}

/** Path of dark setts from the road, the landing before the door, railings and hedges. */
function walk(b: B): void {
  const x0 = SOUTH[0] + EAVES - 0.15, x1 = SOUTH[1] - EAVES, wide = 1.5, z = -WALL - wide / 2 - 0.05;
  b.solid(() => b.mat(...SLABS).box(x1 - x0, DECK + 0.6, wide + 0.12, { x: (x0 + x1) / 2, y: -0.6, z, skip: 'b' }));
  if (b.detail) {
    b.mat('concrete', '#9d9b95');
    for (let x = x0 + 0.45; x < x1; x += 0.45) b.box(0.01, 0.004, wide, { x, y: DECK, z, skip: 'blrfk' });
    for (const k of [-0.25, 0.25]) b.box(x1 - x0, 0.004, 0.01, { x: (x0 + x1) / 2, y: DECK, z: z + k, skip: 'blrfk' });
  }
  // Down to the paving in the north.
  b.solid(() => b.mat('asphalt', '#5d5d5e').quad([x1, DECK, z + wide / 2], [x1 + 3.4, 0.02, z + wide / 2], [x1 + 3.4, 0.02, z - wide / 2], [x1, DECK, z - wide / 2]));
  // From the kerb of the road first north-west, then along the house; the points are the middle of the path.
  const way: Vec3[] = [[-17.8, 0.05, -0.5], [-15.6, 0.1, -1.9], [-13.4, 0.17, -3.1], [-11.2, 0.27, -4.05], [x0, DECK, z]];
  b.solid(() => { b.mat(...SETTS); strip(b, way, -0.68, 0.68); });
  if (b.lod < 2) for (const s of [-1, 1]) {
    b.mat(...KERB);
    b.sweep([[0.06, -0.3], [0.06, 0.05], [-0.06, 0.05], [-0.06, -0.3]], way.map((p) => [p[0], p[1], p[2] + s * 0.74]), { capEnds: true });
  }
  const beside = (k: number, from: number, to: number): Vec3[] => way.slice(from, to).map((p) => [p[0], p[1] - 0.05, p[2] + k]);
  hedgeRow(b, [...beside(1.24, 0, 4), [x0 + 0.05, 0.1, z + 1.3]], 0.8, 0.85, { seed: 11 });
  hedgeRow(b, beside(-1.24, 0, 3), 0.8, 0.82, { seed: 12 });
  hedgeRow(b, [[-17.8, 0, -2.4], [-18.1, 0, -8.6]], 0.75, 0.75, { seed: 13 });
  hedgeRow(b, [[-17.6, 0, 1.4], [-17.1, 0, 5.2]], 0.75, 0.75, { seed: 14 });
  const edge = z - wide / 2;
  thinRail(b, [[-12.6, 0.2, -4.6], [-11, 0.28, -5.05], [x0, DECK, edge], [x1, DECK, edge]]);
  thinRail(b, [[x0 + 0.08, DECK, -WALL - 0.14], [x0 - 0.5, DECK - 0.03, -WALL - 0.12], [x0 - 2, 0.22, -WALL + 0.38]], { bars: 1, h: 0.98 });
  if (b.lod < 2) drawProp(b, 'sign-no-parking', { x: -10.4, z: -6.2, ry: Math.PI / 2 });
}

export default {
  build(b) {
    pavilion(b, SOUTH, true);
    pavilion(b, NORTH, false);
    link(b);
    walk(b);
    // Outdoor units before the south windows, their pipes in white.
    b.at({ x: SOUTH[0] + EAVES - 0.1, z: -1.35, ry: Math.PI / 2 }, () => acUnit(b, { x: 0.52 }, true), );
    b.at({ x: SOUTH[0] + EAVES - 0.1, z: -1.35, ry: Math.PI / 2 }, () => acUnit(b, { x: -0.52 }, true));
    b.at({ x: (SOUTH[0] + SOUTH[1]) / 2 + 0.9, y: 2.98, z: -WALL - 0.28 }, () => {
      if (b.lod < 2) b.mat('metal-painted', '#1f3a86').box(3.4, 0.74, 0.22);
      if (b.detail) b.sign('PERGEL KIRTASİYE', 3.3, 0.66, { y: 0.04, z: -0.12, background: '#1f3a86', color: '#ffffff', glow: 0.6 });
    });
    if (b.detail) drawProp(b, 'junction-cabinet-small', { x: SOUTH[1] - 0.7, y: 1.1, z: -WALL + 0.1 });
    const door = (SOUTH[0] + SOUTH[1]) / 2;
    b.anchor('door.main', [door, DECK, -WALL - 0.7], 0).light([door, 3, -WALL - 1], { color: '#fff0d6', intensity: 90, range: 12, when: 'night' }).light([door, 2.8, WALL + 1], { color: '#fff0d6', intensity: 60, range: 10, when: 'night' });
  },
} satisfies LandmarkBuilder;
