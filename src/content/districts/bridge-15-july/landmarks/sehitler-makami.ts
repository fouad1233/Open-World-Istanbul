import type { LandmarkBuilder, ModelBuilderApi, Vec2, Vec3 } from '@contracts';
import { ARCH, archEdge, type DomeShape, domePoint, geodesicBars, star } from './parts/star-dome.ts';

/**
 * Şehitler Makamı (2017, architect Hilmi Şenalp): pentagon with five arches under a transparent geodesic dome of steel faced with küfeki stone,
 * about 130 m2 inside; two arches are gates, three hold the tablets with the names; star-shaped pool in the middle, seats in steps, cypresses for the dead.
 * Origin: middle of the star of paving on the map. The front looks to the bridge.
 */
const DOME: DomeShape = { r: 6.5, rise: 7.7, base: 0.7 }, STONE = '#e9e3d2';
const GATES = [1, 4], NICHES = [0, 2, 3];

export default {
  build(b) {
    ground(b);
    legs(b);
    if (b.lod === 2) {
      b.mat('limestone-pale', '#d8d6cb');
      shell(b);
    } else {
      b.mat('limestone-pale', STONE);
      const r = b.detail ? 0.075 : 0.1;
      for (const [p, q] of geodesicBars(b.detail ? 6 : 4)) b.tube([domePoint(DOME, ...p), domePoint(DOME, ...q)], r, { segments: 4 });
      b.at(0, DOME.base + DOME.rise - 0.1, 0, () => b.extrude(star(5, 0.8, 0.4), 0.16));
      for (const i of NICHES) niche(b, i);
      seats(b);
      pool(b);
      for (let i = 0; i < 5; i++) b.light(domePoint(DOME, (i + 0.5) * ARCH.step, 0.02, -1.2), { color: '#ffdca6', intensity: 130, range: 15, when: 'night' });
      b.light([0, 1.2, 0], { color: '#ffe6bd', intensity: 110, range: 13, when: 'night' });
    }
    cypresses(b);
    let n = 0;
    for (const i of NICHES) for (const d of [-0.3, 0.3]) { const a = i * ARCH.step + d; b.anchor(`sit.${++n}`, [3.55 * Math.sin(a), 0.48, -3.55 * Math.cos(a)], Math.PI - a); }
    b.anchor('photo.1', [0, 0.05, -13], Math.PI).anchor('photo.2', [12, 0.05, -4], Math.PI / 2 + 0.3);
  },
} satisfies LandmarkBuilder;

/** Five-pointed star of pale stone and a round floor. */
function ground(b: ModelBuilderApi): void {
  b.mat('limestone-pale', '#d9d2c0').extrude(star(5, 12.8, 7.6), 0.05);
  if (b.lod === 2) return;
  b.mat('limestone', '#c4baa3').extrude(star(5, 12.8, 7.6).map(([x, z]): Vec2 => [x * 0.93, z * 0.93]), 0.06);
  b.mat('limestone-pale', '#e2dccb').cylinder(6.9, 0.07, { segments: 40 });
}

/** Legs between the arches: they widen downwards and run into the ground, folded like Turkish triangles. */
function legs(b: ModelBuilderApi): void {
  const rows = b.lod === 2 ? 2 : 6, top = 9 * (Math.PI / 180);
  const half = (el: number): number => ARCH.step / 2 - ARCH.half * (1 - (el / ARCH.peak) ** (1 / 0.62));
  b.mat('limestone-pale', STONE);
  for (let i = 0; i < 5; i++) {
    const a = (i + 0.5) * ARCH.step;
    const at = (el: number, k: number, out: number): Vec3 => domePoint(DOME, a + k * half(el), el, out + (k === 0 && out > 0 ? 0.22 : 0));
    const foot = (k: number, out: number): Vec3 => { const p = at(0, k, out), l = 1 + (out > 0 ? 0.07 : 0.03); return [p[0] * l, -0.4, p[2] * l]; };
    const row = (j: number, k: number, out: number): Vec3 => (j < 0 ? foot(k, out) : at((top * j) / rows, k, out));
    for (let j = -1; j < rows; j++) {
      for (const [k, m] of [[-1, 0], [0, 1]] as const) {
        b.quad(row(j, m, 0.2), row(j, k, 0.2), row(j + 1, k, 0.2), row(j + 1, m, 0.2));
        b.quad(row(j, k, -0.2), row(j, m, -0.2), row(j + 1, m, -0.2), row(j + 1, k, -0.2));
      }
      b.quad(row(j, -1, 0.2), row(j, -1, -0.2), row(j + 1, -1, -0.2), row(j + 1, -1, 0.2)).quad(row(j, 1, -0.2), row(j, 1, 0.2), row(j + 1, 1, 0.2), row(j + 1, 1, -0.2));
    }
    b.quad(row(rows, 0, 0.2), row(rows, -1, 0.2), row(rows, -1, -0.2), row(rows, 0, -0.2)).quad(row(rows, 1, 0.2), row(rows, 0, 0.2), row(rows, 0, -0.2), row(rows, 1, -0.2));
    const p = domePoint(DOME, a, 0);
    b.at({ x: p[0], z: p[2], ry: -a }, () => b.collideBox(2.4, 3.4, 0.9));
    if (b.lod === 2) continue;
    // Rib along the edge of the opening beside this leg.
    const c = i * ARCH.step, n = b.detail ? 20 : 10;
    b.tube(Array.from({ length: n + 1 }, (_, j) => {
      // Closer steps near the point of the arch.
      const t = (j / n) * 2 - 1, az = c + ARCH.half * Math.sign(t) * Math.abs(t) ** 1.3 * 0.999;
      return domePoint(DOME, az, archEdge(az), 0.02);
    }), 0.2, { segments: b.detail ? 6 : 4 });
  }
}

/** Far away the lattice becomes a closed skin above the arches. */
function shell(b: ModelBuilderApi): void {
  const rows = 3, cols = 20;
  const at = (i: number, j: number): Vec3 => { const az = (i / cols) * Math.PI * 2, e = archEdge(az); return domePoint(DOME, az, e + ((Math.PI / 2 - e) * j) / rows); };
  for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) b.quad(at(i + 1, j), at(i, j), at(i, j + 1), at(i + 1, j + 1));
}

const around = (b: ModelBuilderApi, i: number, r: number, fn: () => void): void => {
  const a = i * ARCH.step;
  b.at({ x: r * Math.sin(a), z: -r * Math.cos(a), ry: -a }, fn);
};

/** Stone screen in an arch. Inside: tablets with engraved lines; outside: a rosette, towards the bridge crescent and star. */
function niche(b: ModelBuilderApi, i: number): void {
  around(b, i, 5.75, () => {
    b.mat('limestone-pale', STONE).box(5, 2.9, 0.34, { bevel: 0.05 }).collideBox(5, 2.9, 0.34);
    b.mat('marble').box(4.6, 2.3, 0.06, { y: 0.45, z: 0.19 });
    b.at({ y: 1.7, z: -0.2, rx: -Math.PI / 2 }, () => {
      b.mat('gold', '#c9a24a');
      if (i === 0) {
        // Seen from outside +X is on the left: turned round, the crescent opens to the right as on the flag.
        b.at({ ry: Math.PI }, () => b.extrude(crescent(0.95, 0.76, 0.28), 0.06).at({ x: 0.62, ry: 0.3 }, () => b.extrude(star(5, 0.36, 0.14), 0.06)));
      } else b.extrude(star(8, 0.8, 0.52), 0.05).mat('limestone-pale', '#cfc6b0').extrude(star(8, 0.46, 0.3, 0.2), 0.08);
    });
    if (!b.detail) return;
    b.at({ z: 0.23, ry: Math.PI }, () => b.sign('15 TEMMUZ ŞEHİTLERİ', 3.4, 0.32, { y: 2.53, color: '#7b6224', background: '#efece6' }));
    // The names themselves are not written out: thin lines stand for them.
    b.mat('metal-painted', '#8d8574').instances(Array.from({ length: 5 * 17 }, (_, n) => ({ x: (n % 5 - 2) * 0.9, y: 0.6 + Math.floor(n / 5) * 0.105, z: 0.222 })), () => b.box(0.66, 0.035, 0.012));
  });
}

/** Outline of a crescent open to +X, in the plane of an `extrude`. */
function crescent(r: number, hole: number, shift: number): Vec2[] {
  const cut = Math.acos((r * r + shift * shift - hole * hole) / (2 * shift * r)), n = 20, back = Math.atan2(r * Math.sin(cut), r * Math.cos(cut) - shift);
  const outer = Array.from({ length: n + 1 }, (_, i): Vec2 => { const a = cut + ((Math.PI * 2 - cut * 2) * i) / n; return [r * Math.cos(a), r * Math.sin(a)]; });
  const inner = Array.from({ length: n - 1 }, (_, i): Vec2 => { const a = Math.PI * 2 - back - ((Math.PI * 2 - back * 2) * (i + 1)) / n; return [shift + hole * Math.cos(a), hole * Math.sin(a)]; });
  return [...outer, ...inner];
}

/** Two steps of seats before each tablet; the gates stay open. */
function seats(b: ModelBuilderApi): void {
  const sector = (r0: number, r1: number, a: number, w: number): Vec2[] => {
    const n = b.detail ? 10 : 4, arc = (r: number, k: number): Vec2 => { const t = a - w + (2 * w * k) / n; return [r * Math.sin(t), -r * Math.cos(t)]; };
    return [...Array.from({ length: n + 1 }, (_, k) => arc(r1, k)), ...Array.from({ length: n + 1 }, (_, k) => arc(r0, n - k))];
  };
  for (const i of NICHES) b.solid(() => {
    b.mat('marble', '#e4dfd3').extrude(sector(3.1, 4, i * ARCH.step, 0.6), 0.48).extrude(sector(4, 4.9, i * ARCH.step, 0.55), 0.92);
  });
  // Low marble kerbs lead through the gates.
  for (const i of GATES) around(b, i, 6.6, () => b.mirrorX(() => b.mat('marble', '#e4dfd3').box(0.3, 0.4, 2.2, { x: 1.7, bevel: 0.04 })));
}

/** Star pool with a stepped fountain like a muqarnas cell. */
function pool(b: ModelBuilderApi): void {
  b.mat('marble').extrude(star(10, 1.75, 1.35), 0.42).collideCylinder(1.6, 0.42);
  b.mat('glass-dark', '#4f8f96').extrude(star(10, 1.5, 1.14), 0.435);
  b.mat('marble', '#f1eee6');
  for (const [k, r] of [0.62, 0.46, 0.3].entries()) b.extrude(star(10, r, r * 0.76, k * 0.16), 0.56 + k * 0.17);
  if (b.detail) b.mat('glass', '#dff2f4').ring(10, 0.5, () => b.tube([[0, 0.9, 0.42], [0, 1.02, 0.2], [0, 0.94, -0.16], [0, 0.46, -0.42]], 0.018, { segments: 4 }));
}

/** Slim young cypresses in two rings. They leave room for the paths that arrive at the front and at both gates. */
function cypresses(b: ModelBuilderApi): void {
  const open = [[0, 0.42], [GATES[0]! * ARCH.step, 0.55], [GATES[1]! * ARCH.step, 0.3]] as const;
  const free = (a: number): boolean => open.every(([c, w]) => Math.abs(((a - c + Math.PI * 3) % (Math.PI * 2)) - Math.PI) > w);
  const places = [15.8, 18].flatMap((r, k) => Array.from({ length: 34 }, (_, i) => ((i + k / 2) / 34) * Math.PI * 2).filter(free).map((a) => ({ r, a })));
  b.mat('hedge', '#4a6a3f');
  b.instances(places.map(({ r, a }) => ({ x: r * Math.sin(a), y: -0.15, z: -r * Math.cos(a), ry: b.random() * 6, s: 0.8 + b.random() * 0.35 })), () => {
    if (b.lod === 2) b.cone(0.55, 4.6, { segments: 3 });
    else b.lathe([[0.12, 0], [0.42, 0.35], [0.6, 1.1], [0.56, 2.1], [0.4, 3.4], [0.18, 4.5], [0, 5]], { segments: b.detail ? 9 : 5 });
  });
}
