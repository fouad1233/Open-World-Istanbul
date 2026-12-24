import type { LandmarkBuilder, ModelBuilderApi, OpeningSpec } from '@contracts';
import { entablature } from '@kit/palace/index.ts';

/**
 * Esma Sultan Mansion, 1875, Sarkis Balyan: only the brick shell survived the fire of 1975; a box of glass and steel stands inside since 2001.
 * Origin: middle of the footprint, -Z looks to the sea (south-east), +X to the mosque. Plan 16.4 x 48.6 m from the map, height estimated.
 */
const W = 16.2, D = 48.4, STOREYS = [0.9, 5.2, 9.4], TOP = 13.2, T = 0.36, BRICK = '#a8745f', DUSTY = '#c29a80';

/** Piece of the shell with one window per storey, seen from outside and from inside; outer face on z = 0. `open` = door on the ground floor. */
function shellBay(b: ModelBuilderApi, w: number, open: boolean): void {
  if (b.lod === 2) return;
  const holes: OpeningSpec[] = STOREYS.map((y, i) => ({ x: w / 2, y: open && !i ? 0 : y, w: w * 0.47, h: (open && !i ? 0.9 : 0) + [3.1, 3.2, 2.7][i]!, shape: i ? 'round' : 'segmental' }));
  const blank = { glass: b.detail ? 'none' : 'window', frame: 'none', reveal: T } as const;
  b.mat('brick', BRICK).wall(w, TOP, T, holes, blank);
  if (!b.detail) return;
  b.mat('brick-old', DUSTY).at({ z: T * 2, ry: Math.PI }, () => b.wall(w, TOP, T, holes, blank));
  // Rubbed brick arches, sills and pilasters; the plaster is long gone.
  for (const [i, h] of holes.entries()) {
    const r = h.w / 2, crown = h.y + h.h, n = 9;
    b.mat('brick-pink', '#c98a6c');
    for (let k = 0; k < n; k++) {
      const a = Math.PI * ((k + 0.5) / n), R = r + 0.16;
      if (i) b.at({ x: Math.cos(a) * R, y: crown - r + Math.sin(a) * R, z: -0.03, rz: a - Math.PI / 2 }, () => b.box((R * Math.PI) / n - 0.03, 0.3, 0.1, { y: -0.15 }));
    }
    if (!i) b.box(h.w + 0.5, 0.36, 0.1, { y: crown + 0.02, z: -0.03 });
    if (h.y > 0) b.mat('limestone', '#c9b999').box(h.w + 0.36, 0.17, 0.3, { y: h.y - 0.17, z: -0.05 });
  }
  b.mat('brick', '#ab6a52').box(0.62, TOP, 0.16, { x: w / 2, z: -0.08, skip: 'kb' });
}

export default {
  build(b) {
    const n = 14, long = D / n, m = 5, short = W / m, far = b.lod === 2;
    const place = (i: number, count: number, step: number): number => (i - (count - 1) / 2) * step;
    if (far) b.mat('brick', BRICK).box(W, TOP + 0.4, D, { skip: 'b' });
    else {
      b.instances([1, -1].flatMap((s) => Array.from({ length: n }, (_, i) => ({ x: (s * W) / 2, z: place(i, n, long), ry: -s * Math.PI / 2 }))), (c) => shellBay(c, long, false));
      for (const [z, ry] of [[-D / 2, 0], [D / 2, Math.PI]] as const) for (let i = 0; i < m; i++) b.at({ x: place(i, m, short), z, ry }, () => shellBay(b, short, i === 2));
      const plan = [[W / 2, D / 2], [W / 2, -D / 2], [-W / 2, -D / 2], [-W / 2, D / 2]] as const;
      for (const [y, out] of [[4.45, 0.22], [8.75, 0.22], [12.6, 0.5]] as const) b.at(0, y, 0, () => entablature(b, { plan, h: 0.42, out, kind: 'course', dentils: false, stone: { mat: 'brick-pink', tint: '#b87558' } }));
    }
    // Broken top of the walls.
    if (b.detail) for (const s of [1, -1]) {
      b.mat('brick-old', BRICK);
      for (let z = -D / 2 + 0.4; z < D / 2 - 0.6;) { const l = b.random(0.7, 2.6), h = b.random(0, 0.75); if (h > 0.18) b.box(0.62, h, Math.min(l, D / 2 - z), { x: s * (W / 2 - 0.36), y: TOP, z: z + l / 2, skip: 'b' }); z += l + b.random(0, 0.8); }
      for (let x = -W / 2 + 1; x < W / 2 - 1.6; x += 1.5) b.box(b.random(0.6, 1.5), b.random(0.15, 0.6), 0.6, { x, y: TOP, z: s * (D / 2 - 0.36), skip: 'b' });
    }
    glassBox(b);
    for (const s of [1, -1]) b.collideBox(0.8, TOP, D, { x: s * (W / 2 - 0.4) }).collideBox(W / 2 - 1, TOP, 0.8, { x: s * (W / 4 + 0.5), z: D / 2 - 0.4 }).collideBox(W / 2 - 1, TOP, 0.8, { x: s * (W / 4 + 0.5), z: -D / 2 + 0.4 });
    b.collideBox(W - 4, TOP, D - 4);
    b.anchor('door.main', [0, 0, D / 2 + 1], Math.PI).anchor('photo.1', [3, 0, -D / 2 - 6], Math.PI);
    if (b.detail) b.at({ x: W / 2 + 0.05, y: 1.9, z: -D / 2 + long * 0.5, ry: -Math.PI / 2 }, () => b.sign('ESMA SULTAN YALISI · 1875', 1.5, 0.22, { background: '#3a2c24', color: '#e8d6b0', z: -0.16 }));
  },
} satisfies LandmarkBuilder;

/** The new hall inside: steel posts, floors, panes; it glows through the empty windows at night. */
function glassBox(b: ModelBuilderApi): void {
  const w = W - 3.6, d = D - 3.6, floors = [0.1, 4.7, 9], top = 13.6;
  if (b.lod === 2) return void b.mat('steel', '#5b646a').box(w, 0.3, d, { y: top, skip: 'b' });
  b.mat('concrete', '#a49c90').box(W - 1.4, 0.12, D - 1.4, { skip: 'b' });
  b.mat('steel', '#59636a');
  b.box(w + 0.4, 0.3, d + 0.4, { y: top });
  for (const y of floors.slice(1)) b.box(w, 0.34, d, { y: y - 0.34 });
  const posts = Array.from({ length: 9 }, (_, i) => -d / 2 + (i * d) / 8);
  if (b.detail) {
    for (const s of [1, -1]) for (const z of posts) b.box(0.2, top, 0.2, { x: (s * w) / 2, z, skip: 'b' });
    for (const s of [1, -1]) for (const x of [-w / 4, 0, w / 4]) b.box(0.16, top, 0.16, { x, z: (s * d) / 2, skip: 'b' });
    for (const s of [1, -1]) for (const y of [2.4, 6.9, 11.3]) b.box(0.08, 0.08, d, { x: (s * w) / 2, y });
    // Bracing between shell and box.
    for (const s of [1, -1]) for (const z of posts) for (const y of [4.6, 8.9]) b.tube([[(s * w) / 2, y, z], [s * (W / 2 - 0.7), y, z]], 0.05, { segments: 5 });
  }
  b.mat('glass-lit', '#e8c890').box(w * 0.5, 0.05, d * 0.9, { y: 4.3 }).box(w * 0.5, 0.05, d * 0.9, { y: 8.6 }).box(w * 0.5, 0.05, d * 0.9, { y: 13.5 });
  b.mat('wood-dark', '#6a4a36').box(w * 0.36, top - 0.4, d * 0.5, { y: 0.1 });
  if (b.detail) b.mat('glass').box(w, top - 0.2, d, { y: 0.1, skip: 'bt' });
  for (const z of [-18, -6, 6, 18]) for (const y of [3.6, 8]) b.light([0, y, z], { color: '#ffc27a', intensity: 420, range: 17, when: 'night' });
  b.light([0, 1, -D / 2 - 5], { color: '#ffb070', intensity: 700, range: 22, direction: [0, 0.75, 0.66], angle: 0.9, when: 'night' });
}
