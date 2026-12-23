import type { LandmarkBuilder, ModelBuilderApi, Vec2 } from '@contracts';
import { archRing, courtyardWall, inscription, leadDome, littleDome, moulding, Parts, rectOutline, tombstone } from '@kit/ottoman/index.ts';
import { shrub } from '@kit/plants/index.ts';

/** Corners of the plot in plan: the tip between the two streets, then the corners at Fetva Yokuşu and at Mimar Sinan Caddesi. */
const TIP: Vec2 = [0, -11.4], HIGH: Vec2 = [6.3, 8.7], LOW: Vec2 = [-6.3, 5.1];

/**
 * Tomb of the architect Sinan (1588), designed by himself on the wedge between two lanes below his mosque:
 * a small domed fountain at the tip, garden walls with grilles, and an open marble canopy over the sarcophagus with its huge turban.
 * Origin: middle of the plot; −Z looks to the tip (west-north-west).
 */
export default {
  build(b) {
    const parts = new Parts();
    for (const [from, to, windows] of [[TIP, HIGH, 5], [TIP, LOW, 4], [LOW, HIGH, 0]] as const) side(b, parts, from, to, windows);
    b.mat('ashlar-rough', '#b3a78e').at({ y: -3 }, () => b.extrude([TIP, HIGH, LOW], 3.02));
    b.mat('grass').at({ y: 0.03 }, () => b.extrude([[0, -10.6], [5.7, 8.2], [-5.8, 4.8]], 0.03));
    b.at(0, 0, TIP[1] - 0.6, () => fountainHouse(b));
    b.at({ x: 0.1, z: 1.4 }, () => canopy(b));
    if (b.lod < 2) {
      for (const [x, z, kind] of [[-2.6, 4.6, 'turban'], [2.9, 6.3, 'plain'], [0.2, 5.6, 'flower']] as const) b.at({ x, z, ry: Math.PI }, () => tombstone(b, { kind, h: 1.5 }));
      b.instances([{ x: -0.2, z: -5.8, s: 0.7 }, { x: 0.3, z: -3.4, ry: 2, s: 0.8 }, { x: 3.6, z: 5.2, ry: 4, s: 0.8 }], (p) => shrub(p, { variant: 0 }));
    }
    parts.flush(b);
    b.light([0, 2.6, 1.4], { color: '#ffd6a0', intensity: 60, range: 9, when: 'night' });
    b.anchor('photo.1', [-6.5, 0, -8.5], -Math.PI * 0.8);
  },
} satisfies LandmarkBuilder;

function side(b: ModelBuilderApi, parts: Parts, [x0, z0]: Vec2, [x1, z1]: Vec2, windows: number): void {
  const length = Math.hypot(x1 - x0, z1 - z0), x = (x0 + x1) / 2, z = (z0 + z1) / 2;
  let nx = (z1 - z0) / length, nz = -(x1 - x0) / length;
  if (nx * x + nz * (z - 1) < 0) [nx, nz] = [-nx, -nz];
  parts.at(b, { x, z, ry: Math.atan2(-nx, -nz) }, () => {
    courtyardWall(b, { length: length - 0.6, h: 2.5, thickness: 0.45, windows }, parts);
    if (windows && b.lod < 2) inscription(b, 1.7, 0.42, { x: length * 0.32, y: 1.9, z: -0.03 });
  });
}

/** Six-sided fountain house: grilles between marble posts, wide lead eave, small dome. */
function fountainHouse(b: ModelBuilderApi): void {
  const r = 1.75, n = 6;
  b.mat('marble').cylinder(r + 0.25, 0.35, { y: -0.1, segments: n, flat: true }).cylinder(r, 1.05, { y: 0.2, segments: n, flat: true });
  b.mat('window', '#59666a').cylinder(r * 0.93, 1.75, { y: 1.2, segments: n, flat: true, caps: false });
  b.mat('marble').cylinder(r, 0.75, { y: 2.9, segments: n, flat: true });
  b.collideCylinder(r, 3.6);
  if (b.detail) {
    b.ring(n, r * 0.98, () => b.cylinder(0.09, 1.75, { y: 1.2, segments: 8, caps: false }), { start: Math.PI / 2 + Math.PI / n });
    b.mat('gold').cylinder(r * 0.95, 0.05, { y: 2.05, segments: n, flat: true, caps: false }).cylinder(r * 0.95, 0.05, { y: 1.6, segments: n, flat: true, caps: false }).cylinder(r * 0.95, 0.05, { y: 2.5, segments: n, flat: true, caps: false });
  }
  b.mat('lead').lathe([[r + 0.75, 3.62], [r + 0.75, 3.72], [r * 0.85, 4.15]], { segments: b.lod === 2 ? 6 : 18, caps: false });
  b.mat('wood-dark').lathe([[r * 0.9, 3.66], [r + 0.74, 3.63]], { segments: b.lod === 2 ? 6 : 18, caps: false });
  b.at(0, 4.1, 0, () => leadDome(b, { r: r * 0.86, rise: 1.15, segments: 20, alem: 0.65 }));
}

/** Marble canopy of 4.4 x 2.9 m: one arch on the short sides, two on the long ones. */
function canopy(b: ModelBuilderApi): void {
  const w = 2.9, d = 4.4, top = 3.5, spring = 1.95;
  b.mat('marble').box(w + 0.7, 0.35, d + 0.7, { skip: 'b' }).collideBox(w + 0.7, 0.35, d + 0.7);
  b.at(0, 0.35, 0, () => {
    b.mat('marble');
    for (const x of [1, -1]) for (const z of [1, 0, -1]) {
      b.box(0.34, spring, 0.34, { x: (x * w) / 2, z: (z * d) / 2, bevel: 0.03 }).collideBox(0.34, top, 0.34, { x: (x * w) / 2, z: (z * d) / 2 });
    }
    const arch = (span: number): void => void b.arch(span - 0.34, top - 0.55, 0.34, { shape: 'pointed', pier: 0.17, top: 0.55 });
    if (b.lod === 2) b.box(w + 0.3, 0.9, d + 0.3, { y: top - 0.9 });
    else {
      for (const s of [1, -1]) {
        b.at({ z: (s * d) / 2 }, () => arch(w));
        for (const k of [1, -1]) b.at({ x: (s * w) / 2, z: (k * d) / 4, ry: Math.PI / 2 }, () => arch(d / 2));
      }
      if (b.detail) for (const s of [1, -1]) b.at({ z: s * (d / 2 + 0.17), ry: s > 0 ? Math.PI : 0 }, () => archRing(b, w - 0.4, 1, top - 1.65, 0.16, -0.015, 9, ['#ded7c8', '#b98f80']));
    }
    b.mat('marble').box(w + 0.5, 0.25, d + 0.5, { y: top });
    moulding(b, rectOutline(w + 0.4, d + 0.4), top - 0.25, 0.4);
    b.mat('lead').box(w + 0.3, 0.12, d + 0.3, { y: top + 0.25 });
    b.at(0, top + 0.35, 0, () => littleDome(b, 1.15, { drum: 0.35 }));
    // Sarcophagus and the headstone with the turban of a chief architect.
    b.mat('marble', '#d8d2c2').box(1.05, 0.85, 2.5, { bevel: 0.05 }).box(1.25, 0.12, 2.7, { y: 0.8 });
    b.at(0, 0.9, -1.05, () => {
      b.box(0.34, 0.75, 0.16);
      b.lathe([[0.16, 0.72], [0.38, 0.86], [0.44, 1.1], [0.36, 1.32], [0.16, 1.42], [0.1, 1.55], [0, 1.58]], { segments: 16 });
    });
  });
}
