import type { ModelBuilderApi } from '@contracts';
import { lampMasts, type Place } from '@kit/bridges/index.ts';
import { slab } from '@kit/bridges/shapes.ts';
import { GATE, HALF, road, STAIRS } from './axis.ts';

const BLUE = '#5d7683', ENDS = { from: 12, to: road.length - 6 } as const;
/** Half width of the openings at the stairs. */
const GAP = 1.1;

/** Pieces of one side between the openings of the stairs. */
function pieces(side: number): Array<{ from: number; to: number }> {
  const cuts = STAIRS.filter((q) => q.side === side).map((q) => q.s).sort((a, b) => a - b);
  return [ENDS.from, ...cuts, ENDS.to].slice(0, -1).map((_, i, all) => ({ from: i ? cuts[i - 1]! + GAP : ENDS.from, to: i < all.length - 1 ? cuts[i]! - GAP : ENDS.to }));
}

/**
 * Railing of the anglers. The deck of the map brings a concrete parapet (0.84 m with a pipe on top); it disappears inside a dark core, blue bars
 * stand on both sides of it and a broad board lies on top. The parapet of the map also stops people.
 */
export function anglersRail(b: ModelBuilderApi): void {
  for (const k of [-1, 1]) {
    const x = (a: number, c: number): [number, number] => (k > 0 ? [a, c] : [-c, -a]);
    for (const at of pieces(k)) {
      const [i0, i1] = x(HALF - 0.36, HALF + 0.2), [o0, o1] = x(HALF - 0.42, HALF + 0.27);
      road.sweep(b.mat('metal-painted', '#2f3a41'), slab(i0, 0.05, i1, 0.98), at);
      road.sweep(b.mat('metal-painted', '#7d929d'), slab(o0, 1.08, o1, 1.15), at);
    }
    b.mat('concrete', '#c4c1b8');
    const [f0, f1] = x(HALF - 0.1, HALF + 0.3);
    road.sweep(b, slab(f0, -1.3, f1, 0.1), ENDS);
  }
  const parts = [-1, 1].flatMap((k) => pieces(k).map((at) => ({ k, at })));
  if (b.lod === 2) return;
  if (b.lod === 1) {
    b.mat('metal-painted', BLUE);
    for (const { k, at } of parts) road.sweep(b, k > 0 ? slab(HALF + 0.2, 0.86, HALF + 0.26, 1.02) : slab(-HALF - 0.26, 0.86, -HALF - 0.2, 1.02), at);
    return;
  }
  const FIELD = 2, places = parts.flatMap(({ k, at }) => road.places(FIELD, { ...at, x: k * (HALF - 0.08), ends: false, turn: k > 0 ? 0 : Math.PI }));
  b.mat('metal-painted', BLUE).instances(places, () => {
    // Closer bars towards the sidewalk than towards the water.
    for (const [x, n] of [[-0.32, 11], [0.32, 6]] as const) {
      for (let i = 0; i < n; i++) b.box(0.03, 0.94, 0.04, { x, y: 0.12, z: ((i + 0.5) / n - 0.5) * FIELD, skip: 'tbfk' });
      b.box(0.05, 0.06, FIELD, { x, y: 0.1, skip: 'fkb' }).box(0.09, 1.06, 0.1, { x, y: 0.05, z: FIELD / 2, skip: 'tb' });
    }
  });
}

/** Metres a rod leans out for each metre of height. */
const LEAN = 0.54;

/** Rods against the railing, buckets, stools, coats: what a hundred anglers leave between two bites. */
export function anglersGear(b: ModelBuilderApi): void {
  if (b.lod === 2) return;
  const rods: Place[] = [], buckets: Place[] = [], stools: Place[] = [], boxes: Place[] = [];
  for (const k of [-1, 1]) for (const at of pieces(k)) {
    for (let s = at.from + 1.5; s < at.to - 1.5; s += b.random(0.9, 3.4)) {
      const middle = 1 - Math.abs(s - road.length / 2) / (road.length / 2);
      if (b.random() > 0.25 + 0.75 * Math.min(1, middle * 1.6)) continue;
      const put = (x: number, turn: number): Place => { const p = road.at(s, k * x, 0.17); return { x: p[0], y: p[1], z: p[2], ry: road.yaw(s) - (k * Math.PI) / 2 + turn }; };
      rods.push({ ...put(HALF - 0.62, b.random(-0.22, 0.22)), y: road.at(s)[1] + 0.17 });
      if (b.random() < 0.5) rods.push({ ...put(HALF - 0.6, b.random(-0.3, 0.3)), y: road.at(s)[1] + 0.17 });
      const what = b.random();
      if (what < 0.45) buckets.push(put(HALF - 0.75 - b.random(0, 0.3), b.random(0, 6)));
      else if (what < 0.6) stools.push(put(HALF - 1.1, b.random(-0.5, 0.5)));
      else if (what < 0.75) boxes.push(put(HALF - 0.8, b.random(-0.3, 0.3)));
    }
  }
  // 4.5 m rods: the butt stands on the sidewalk, the shaft lies on the board, the line falls to the water.
  const shaft = (y: number, length: number, r: number): unknown => b.at({ y, z: 0.18 - y * LEAN, rx: -Math.atan(LEAN) }, () => b.box(r, length, r, { skip: 'tb' }));
  b.instances(rods, () => {
    b.mat('black', '#23282c');
    if (b.lod) return void shaft(0, 4.6, 0.03);
    shaft(0, 1.5, 0.032);
    shaft(1.3, 3.1, 0.016);
    b.box(0.1, 0.09, 0.08, { x: 0.03, y: 0.72, z: -0.2 }).mat('white', '#dfe8ec').box(0.007, 7.4, 0.007, { y: -3.4, z: 0.18 - 4 * LEAN, skip: 'tb' });
  });
  if (!b.detail) return;
  b.instances(buckets, () => {
    b.mat('plastic', '#d8dcd9').cylinder(0.13, 0.27, { top: 0.16, segments: 12 }).mat('glass-dark', '#50707a').cylinder(0.145, 0.01, { y: 0.2, segments: 12 });
    b.mat('steel').tube([[-0.155, 0.26, 0], [-0.1, 0.12, 0.13], [0.1, 0.12, 0.13], [0.155, 0.26, 0]], 0.005, { segments: 4 });
  });
  b.instances(stools, () => {
    b.mat('fabric', '#2e5b46').box(0.36, 0.03, 0.32, { y: 0.4 }).mat('steel');
    for (const z of [-0.14, 0.14]) for (const k of [-1, 1]) b.tube([[k * 0.17, 0, z], [-k * 0.17, 0.4, z]], 0.011, { segments: 5 });
  });
  b.instances(boxes, () => b.mat('plastic', '#c8523a').box(0.44, 0.24, 0.28, { bevel: 0.02 }).mat('plastic', '#ece8de').box(0.46, 0.06, 0.3, { y: 0.24, bevel: 0.02 }));
}

/** Sidewalk of the Golden Horn side: the map leaves nine metres of asphalt there. Low, because people of the city walk on the height of the map. */
export function westWalk(b: ModelBuilderApi): void {
  if (b.lod === 2) return;
  const at = { from: ENDS.from + 4, to: ENDS.to - 4 }, x = -HALF + 6.2;
  road.sweep(b.mat('paving-slab', '#b9b2a4'), slab(-HALF + 0.3, -0.35, x, 0.06), at);
  road.sweep(b.mat('kerb'), slab(x, -0.35, x + 0.25, 0.14), at);
}

/** Lamps between the sidewalks and the lanes, the blue line below the edge. */
export function lamps(b: ModelBuilderApi): void {
  for (const k of [-1, 1]) for (const part of [{ from: 22, to: GATE.from - 6 }, { from: GATE.to + 6, to: road.length - 14 }]) lampMasts(b, road, { ...part, x: k * (k > 0 ? HALF - 4 : HALF - 5.6), h: 9, step: 30, arms: k > 0 ? 'left' : 'right', color: BLUE, light: 5 });
}

/** Places at the railing: every fourth metre one to fish from, now and then one to lean on. */
export function railSpots(b: ModelBuilderApi): void {
  if (b.lod) return;
  let fish = 0, lean = 0;
  for (const k of [-1, 1]) for (const at of pieces(k)) for (const p of road.places(4, { from: Math.max(at.from, 40), to: Math.min(at.to, road.length - 40), x: k * (HALF - 0.75), y: 0.17, turn: (-k * Math.PI) / 2, ends: false })) {
    if ((fish + lean) % 5 === 4) b.anchor(`lean.${++lean}`, [p.x, p.y, p.z], p.ry);
    else b.anchor(`fishing.${++fish}`, [p.x, p.y, p.z], p.ry);
  }
}
