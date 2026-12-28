/** Steel hall of the aerospace faculty: one folded dark skin over a glazed ground floor, open at both gables. */
import type { ModelBuilderApi, Vec3 } from '@contracts';
import { DARK_FRAME, glaze } from './dress.ts';
import { doorway } from './entrance.ts';
import { Front, type Skin } from './front.ts';
import { BLACK, WHITE } from './skins.ts';

export interface Hall {
  w: number;
  l: number;
  eaves: number;
  ridge: number;
  /** Foot of the skin above the glazed ground floor. */
  skirt: number;
  /** How far the gable fronts stand back under the roof. */
  back: number;
  name?: string;
  /** Hangar door left of the middle, folded up like an awning. */
  hangar?: boolean;
  /** Wooden sun shades on the right flank near the far end. */
  shades?: boolean;
}

const SKIN: Skin = ['corrugated', '#4b4e52'], WOOD: Skin = ['wood-light', '#a8713f'];

export function hall(b: ModelBuilderApi, o: Hall): void {
  const { w, l, eaves, ridge, skirt, back } = o, [x, z] = [w / 2, l / 2], t = 0.45;
  const quad = (a: Vec3, c: Vec3, d: Vec3, e: Vec3): void => void b.quad(a, c, d, e);
  b.mat(...SKIN);
  b.solid(() => {
    quad([-x, eaves, -z], [-x, eaves, z], [0, ridge, z], [0, ridge, -z]);
    quad([x, eaves, z], [x, eaves, -z], [0, ridge, -z], [0, ridge, z]);
    quad([-x, skirt, -z], [-x, skirt, z], [-x, eaves, z], [-x, eaves, -z]);
    quad([x, skirt, z], [x, skirt, -z], [x, eaves, -z], [x, eaves, z]);
  });
  // Edge of the skin at both gables and its lower side.
  b.mat('metal-painted', '#3b3e42');
  for (const s of [-1, 1]) for (const m of [-1, 1]) {
    const at = s * z, p = (a: Vec3, c: Vec3, d: Vec3, e: Vec3): void => (s * m < 0 ? quad(a, c, d, e) : quad(e, d, c, a));
    p([m * x, skirt, at], [m * (x - t), skirt, at], [m * (x - t), eaves - 0.1, at], [m * x, eaves, at]);
    p([m * x, eaves, at], [m * (x - t), eaves - 0.1, at], [0, ridge - t - 0.1, at], [0, ridge, at]);
  }
  if (b.lod < 2) for (const m of [-1, 1]) {
    const f = (a: Vec3, c: Vec3, d: Vec3, e: Vec3): void => (m > 0 ? quad(a, c, d, e) : quad(e, d, c, a));
    f([m * (x - t), eaves - 0.1, -z], [m * (x - t), eaves - 0.1, z], [0, ridge - t - 0.1, z], [0, ridge - t - 0.1, -z]);
    f([m * (x - t), skirt, -z], [m * (x - t), skirt, z], [m * (x - t), eaves - 0.1, z], [m * (x - t), eaves - 0.1, -z]);
    f([m * x, skirt, z], [m * (x - t), skirt, z], [m * (x - t), skirt, -z], [m * x, skirt, -z]);
  }
  ridgeLight(b, l * 0.55, ridge);
  for (const m of [-1, 1]) b.at({ x: m * (x - 0.9), ry: m > 0 ? -Math.PI / 2 : Math.PI / 2 }, () => flank(new Front(b, l - back * 2, eaves, [0, skirt, eaves]), o, m > 0));
  for (const s of [-1, 1]) b.at({ z: s * (z - back), ry: s < 0 ? 0 : Math.PI }, () => gable(new Front(b, w - 1.8, ridge, [0]), o, s < 0));
  b.solid(() => b.mat('concrete', '#b8b6b0').box(w - 0.4, 0.3, l + (o.hangar ? 1 : 0)));
  b.collideBox(w - 1.8, skirt, l - back * 2);
}

function ridgeLight(b: ModelBuilderApi, l: number, ridge: number): void {
  b.at(0, ridge - 0.35, 0, () => {
    b.mat('glass-dark', '#5d7280').box(3, 0.75, l, { taper: [0.5, 1], skip: 'b' });
    if (b.detail) b.mat(...DARK_FRAME).repeat(Math.round(l / 2.5) + 1, [0, 0, 2.5], () => b.box(3.05, 0.78, 0.08, { z: -l / 2, taper: [0.5, 1], skip: 'b' }));
  });
}

/** Ground floor glass between steel posts; the last third of the right flank is open over two floors with wooden shades. */
function flank(f: Front, o: Hall, right: boolean): void {
  const n = Math.round(f.w / 5), step = f.w / n;
  for (let i = 0; i < n; i++) glaze(f, step * i, 0.3, step * (i + 1), o.skirt + 0.2, -0.02, { grid: [3, 3] });
  if (f.b.lod === 2) return;
  f.skin(BLACK);
  for (let i = 0; i <= n; i++) f.block(step * i - 0.15, 0, step * i + 0.15, o.skirt, 0.55, 0, false);
  if (o.shades && right) for (const y of [o.skirt + 0.8, o.skirt + 3.4]) {
    f.skin(WOOD).block(1, y, 27, y + 1.15, 1.02, 0.9);
    f.b.mat('window', '#26313a');
    f.rect(1, y + 1.2, 27, y + 2.4, 0.93);
  }
}

/** Gable front: hangar and white wall on one side, three floors of white and glass on the other, the glazed street of the hall between them. */
function gable(f: Front, o: Hall, front: boolean): void {
  const { w } = f, slope = (o.ridge - o.eaves) / (o.w / 2), m = w / 2, top = (u: number): number => o.ridge - 0.7 - Math.abs(u - m) * slope, a = m - o.w * 0.13, c = m + o.w * 0.13;
  const under = (u0: number, y0: number, u1: number, d: number): void => void f.b.quad(f.at(u0, y0, d), f.at(u1, y0, d), f.at(u1, top(u1), d), f.at(u0, top(u0), d));
  const { b } = f;
  if (b.lod === 2) return void (b.mat('window', '#5c666c'), under(0, 0.3, m, 0), under(m, 0.3, w, 0));
  // The street in the middle lies deeper.
  b.mat('window', '#3a4a54');
  under(a, 0.3, m, -4);
  under(m, 0.3, c, -4);
  for (const [u0, u1] of [[0, a], [c, w]] as const) {
    b.mat('window', '#2f3d46');
    under(u0, 0.3, u1, 0);
    const wide = u1 - u0, p0 = u0 === 0 ? u1 - wide * 0.52 : u0, p1 = p0 + wide * 0.52;
    f.skin(WHITE);
    b.quad(f.at(p0, 0.3, 0.12), f.at(p1, 0.3, 0.12), f.at(p1, top(p1), 0.12), f.at(p0, top(p0), 0.12));
    // Inner side of the street.
    const s = u0 === 0 ? u1 : u0;
    if (u0 === 0) b.quad(f.at(s, 0.3, 0.12), f.at(s, 0.3, -4), f.at(s, top(s), -4), f.at(s, top(s), 0.12));
    else b.quad(f.at(s, 0.3, -4), f.at(s, 0.3, 0.12), f.at(s, top(s), 0.12), f.at(s, top(s), -4));
    f.skin(BLACK);
    for (const y of [o.skirt, o.skirt + 3.3]) if (y < Math.min(top(u0), top(u1)) - 0.3) f.block(u0, y - 0.2, u1, y + 0.2, 0.25, 0);
    for (const u of [u0 + 0.12, u1 - 0.12, (u0 + u1) / 2]) f.block(u - 0.14, 0, u + 0.14, top(u), 0.28, 0, false);
  }
  if (b.detail) {
    f.skin(BLACK);
    for (let u = a + 1; u < c; u += 1.4) f.block(u - 0.04, 0.3, u + 0.04, top(u), -3.9, -4, false);
    for (let y = 2.9; y < o.ridge - 2; y += 2.4) f.rect(a, y, c, y + 0.1, -3.92);
  }
  if (o.hangar && front) {
    b.mat('window', '#1f292f');
    f.rect(0.6, 0.35, a - 0.5, o.skirt + 0.3, 0.16);
    f.skin(['metal-painted', '#55585c']).block(0.3, o.skirt + 0.3, a - 0.2, o.skirt + 0.55, 3.6);
    f.block(0.3, o.skirt + 0.55, a - 0.2, o.skirt + 1.5, 0.35);
  }
  if (front && o.name) doorway(f, { u: m, w: Math.min(5, c - a - 0.4), h: 2.9, d: -3.8, name: o.name, letters: [o.hangar ? 0.55 : 0.32, o.hangar ? 6.2 : 3.6, -3.75], ink: WHITE, main: true });
}
