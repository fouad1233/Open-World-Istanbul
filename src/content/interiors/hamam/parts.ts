import type { ModelBuilderApi, Vec3 } from '@contracts';

type B = ModelBuilderApi;
const PI = Math.PI, TAU = PI * 2;
export const MARBLE = '#e3ddd0';

/** Eight-pointed star of glowing glass, looks to -Y (down into the room). */
function star(b: B, r: number): void {
  const p = (k: number, q: number): Vec3 => [Math.cos((k / 16) * TAU) * q, 0, Math.sin((k / 16) * TAU) * q];
  b.mat('led-white', '#dff1ff');
  for (let k = 0; k < 16; k += 2) b.tri([0, 0, 0], p(k - 1, r * 0.68), p(k, r)).tri([0, 0, 0], p(k, r), p(k + 1, r * 0.68));
}

/**
 * Dome seen from inside: `r` wide, springs at `y`, `rise` high, plaster with rings of star-shaped holes full of daylight.
 * A flat ceiling with a round hole closes the square `half` around it.
 */
export function starDome(b: B, r: number, y: number, rise: number, halfX: number, halfZ: number): void {
  const n = 40, profile: Array<readonly [number, number]> = [];
  for (let i = 12; i >= 0; i--) profile.push([Math.cos((i / 12) * (PI / 2)) * r, y + 0.42 + Math.sin((i / 12) * (PI / 2)) * rise]);
  b.mat('plaster', '#d9d0bc').lathe(profile, { segments: n, caps: false });
  // Drum with a marble cornice between ceiling and dome.
  b.mat('marble', MARBLE).lathe([[r, y + 0.42], [r - 0.1, y + 0.38], [r - 0.1, y + 0.3], [r, y + 0.26], [r, y + 0.1], [r - 0.07, y + 0.06], [r - 0.07, y - 0.03], [r + 0.12, y - 0.03]], { segments: n, caps: false });
  b.mat('plaster', '#cfc5b0');
  const edge = (a: number): readonly [number, number] => {
    const c = Math.cos(a), s = Math.sin(a), k = Math.min(halfX / Math.max(1e-6, Math.abs(c)), halfZ / Math.max(1e-6, Math.abs(s)));
    return [c * k, s * k];
  };
  // Corners of the rectangle must be hit exactly, so the angles come from its outline.
  const angles: number[] = [];
  for (let i = 0; i < n; i++) angles.push((i / n) * TAU);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) angles.push((Math.atan2(sz * halfZ, sx * halfX) + TAU) % TAU);
  angles.sort((p, q) => p - q);
  angles.forEach((a, i) => {
    const e = angles[(i + 1) % angles.length]! + (i === angles.length - 1 ? TAU : 0);
    if (e - a < 1e-4) return;
    const [ox, oz] = edge(a), [px, pz] = edge(e);
    b.quad([Math.cos(e) * r, y, Math.sin(e) * r], [Math.cos(a) * r, y, Math.sin(a) * r], [ox, y, oz], [px, y, pz]);
  });
  // Stars in rings, larger towards the top.
  for (const [ring, count] of [[0.2, 16], [0.42, 16], [0.64, 12], [0.84, 6]] as const) for (let i = 0; i < count; i++) {
    const v = ring * (PI / 2), a = ((i + (ring > 0.3 && ring < 0.5 ? 0.5 : 0)) / count) * TAU, cv = Math.cos(v), sv = Math.sin(v);
    const at: Vec3 = [Math.sin(a) * cv * (r - 0.03), y + 0.42 + sv * (rise - 0.03), Math.cos(a) * cv * (r - 0.03)];
    b.at({ x: at[0], y: at[1], z: at[2], ry: a }, (c) => c.at({ rx: Math.atan2(cv * rise, sv * r) }, (k) => {
      k.mat('marble', MARBLE).cylinder(0.2, 0.012, { y: 0.002, segments: 12 });
      star(k, 0.17);
    }));
  }
  b.at(0, y + 0.42 + rise - 0.04, 0, (c) => star(c, 0.34));
}

/** Heated marble slab with eight sides under the dome, 0.48 m high, warm light in its joint. */
export function warmStone(b: B, r: number): void {
  const ring = (q: number): Array<readonly [number, number]> => Array.from({ length: 8 }, (_, i) => [Math.sin(((i + 0.5) / 8) * TAU) * q, Math.cos(((i + 0.5) / 8) * TAU) * q] as const);
  b.mat('marble-grey', '#b9b2a4').extrude(ring(r + 0.35), 0.08).mat('marble', '#d8cfbd').at(0, 0.08, 0, (c) => c.extrude(ring(r - 0.1), 0.3)).mat('marble', MARBLE).at(0, 0.38, 0, (c) => c.extrude(ring(r), 0.1));
  // Inlay: a star of coloured marble.
  for (let i = 0; i < 8; i++) b.at({ y: 0.4835, ry: (i / 8) * TAU }, (c) => c.mat('marble-red').tri([0, 0, -r * 0.62], [-r * 0.15, 0, -r * 0.3], [r * 0.15, 0, -r * 0.3]).mat('marble-grey', '#6d7a78').tri([0, 0, 0], [r * 0.13, 0, -r * 0.31], [-r * 0.13, 0, -r * 0.31]));
  b.mat('marble', MARBLE);
  b.ring(8, (r - 0.1) * Math.cos(PI / 8), (c) => c.mat('marble', '#c9bda6').box(r * 0.5, 0.2, 0.02, { y: 0.13, bevel: 0.008 }));
  b.collideCylinder(r, 0.48).collideCylinder(r + 0.3, 0.08);
}

/** Marble basin with a carved back and two brass taps, overflowing. Back at z = 0. */
export function kurna(b: B): void {
  b.mat('marble', MARBLE).box(0.9, 1.15, 0.06, { z: -0.03, bevel: 0.01 }).at({ y: 1.15, z: -0.03 }, (c) => c.arch(0.62, 0.16, 0.06, { shape: 'pointed', pier: 0.1, top: 0.07 })).mat('iznik').box(0.58, 0.34, 0.012, { y: 0.98, z: -0.064 });
  b.at(0, 0, -0.36, (c) => {
    c.mat('marble', MARBLE).lathe([[0.2, 0], [0.22, 0.05], [0.17, 0.1], [0.17, 0.2], [0.29, 0.36], [0.33, 0.5], [0.35, 0.55], [0.31, 0.56], [0.26, 0.46], [0.1, 0.32], [0, 0.3]], { segments: 26 }).mat('glass', '#9fd0d2').cylinder(0.285, 0.004, { y: 0.51, segments: 24 });
    for (let i = 0; i < 12; i++) c.at({ ry: (i / 12) * TAU }, (k) => k.mat('marble', '#cfc6b4').box(0.035, 0.1, 0.02, { y: 0.4, z: -0.315, bevel: 0.006 }));
  });
  for (const s of [-1, 1]) b.mat('brass').at({ x: s * 0.14, y: 0.8, z: -0.06 }, (c) => c.tube([[0, 0, 0], [0, 0, -0.13], [0, -0.05, -0.17]], 0.016, { elbow: 0.03, segments: 8 }).cylinder(0.03, 0.012, { y: 0.03, z: -0.09, segments: 10 }).box(0.09, 0.014, 0.014, { y: 0.045, z: -0.09 }).at({ rx: -PI / 2 }, (k) => k.cylinder(0.032, 0.015, { segments: 12 })));
  b.mat('glass', '#d3eef0').cylinder(0.008, 0.22, { x: 0.14, y: 0.52, z: -0.232, segments: 6 });
  // Copper bowl on the rim.
  b.mat('brass', '#c98a4a').lathe([[0.04, 0], [0.09, 0.035], [0.11, 0.06], [0.104, 0.06], [0, 0.012]], { x: -0.27, y: 0.555, z: -0.45, segments: 18 });
  b.collideBox(0.9, 0.6, 0.7, { z: -0.35 });
}

/** Marble bench along a wall, back at z = 0. */
export function bench(b: B, w: number): void {
  b.mat('marble', MARBLE).box(w, 0.1, 0.55, { y: 0.35, z: -0.275, bevel: 0.015 }).mat('marble', '#cdc4b2').box(w - 0.06, 0.35, 0.47, { z: -0.24 }).collideBox(w, 0.45, 0.55, { z: -0.275 });
}

/** Wooden clogs with mother-of-pearl. */
export function clogs(b: B): void {
  for (const s of [-1, 1]) b.at({ x: s * 0.07, ry: s * -0.12 }, (c) => c.mat('wood-dark', '#5a3520').box(0.085, 0.02, 0.24, { y: 0.06, bevel: 0.008 }).box(0.08, 0.06, 0.02, { z: -0.06 }).box(0.08, 0.06, 0.02, { z: 0.06 }).mat('leather', '#a8322a').tube([[-0.04, 0.075, -0.05], [-0.025, 0.12, -0.05], [0.025, 0.12, -0.05], [0.04, 0.075, -0.05]], 0.009, { segments: 5 }).mat('white').sphere(0.006, { y: 0.077, z: 0.07, segments: 5 }));
}

/** Pile of folded chequered towels. */
export function towels(b: B, n: number): void {
  for (let i = 0; i < n; i++) b.at({ y: i * 0.055, ry: b.random(-0.06, 0.06) }, (c) => {
    const tone = ['#a8322a', '#f1ead8', '#2f6f7a', '#f1ead8', '#c98a3a'][i % 5]!;
    c.mat('fabric', tone).box(0.42, 0.052, 0.3, { round: 0.02 }).mat('fabric', i % 2 ? '#a8322a' : '#f1ead8').box(0.03, 0.053, 0.301, { x: -0.12 }).box(0.03, 0.053, 0.301, { x: 0.12 });
  });
}

/** Pierced brass lantern hanging from y = 0 on a chain of `drop` metres. Casts light. */
export function lantern(b: B, drop: number): void {
  b.mat('brass').chain([[0, 0, 0], [0, -drop, 0]], 0.004).at({ y: -drop - 0.42 }, (c) => {
    c.lathe([[0.03, 0], [0.1, 0.05], [0.12, 0.09]], { segments: 8, flat: true }).lathe([[0.12, 0.3], [0.1, 0.34], [0.03, 0.42]], { segments: 8, flat: true }).ring(8, 0.115, (k) => k.box(0.012, 0.22, 0.012, { y: 0.085 })).mat('led-white', '#ffc67a').cylinder(0.085, 0.2, { y: 0.095, segments: 8, flat: true });
    c.ring(8, 0.112, (k) => k.mat('brass').box(0.07, 0.01, 0.006, { y: 0.16 }).box(0.07, 0.01, 0.006, { y: 0.23 }));
  });
  b.light([0, -drop - 0.62, 0], { color: '#ffbd74', intensity: 3.6, range: 5.5, when: 'always' });
}
