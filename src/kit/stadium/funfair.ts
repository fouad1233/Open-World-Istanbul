/** The amusement park: roller coaster, Ferris wheel, carousel, bumper cars, ship swing and strings of coloured bulbs. Moving parts are nodes. */
import type { ModelBuilderApi, Vec3 } from '@contracts';
import { beam } from './draw.ts';
import { coasterTrack, COASTER_POINTS, type CoasterTrack } from './track.ts';

const BULBS = ['led-red', 'led-amber', 'led-green', 'led-blue'] as const;
const PAINTS = ['#d5342c', '#1f6fc2', '#f2b61f', '#2f9e58', '#8b46b0', '#ef7b21'];

/** String of coloured bulbs hanging between two points. */
export function fairLights(b: ModelBuilderApi, from: Vec3, to: Vec3, opts: { sag?: number; step?: number } = {}): void {
  const { sag = 0.5, step = 0.8 } = opts;
  if (b.lod > 0) return;
  b.mat('black').cable(from, to, sag, 0.012);
  const n = Math.max(1, Math.round(Math.hypot(to[0] - from[0], to[1] - from[1], to[2] - from[2]) / step));
  for (let i = 0; i <= n; i++) {
    const u = i / n;
    b.mat(BULBS[i % BULBS.length]!).box(0.1, 0.14, 0.1, {
      x: from[0] + (to[0] - from[0]) * u, y: from[1] + (to[1] - from[1]) * u - sag * 4 * u * (1 - u) - 0.16, z: from[2] + (to[2] - from[2]) * u, skip: 't',
    });
  }
}

export interface CoasterOptions {
  /** Control points of the closed track; see `coasterTrack` for moving the train in the game. */
  points?: readonly Vec3[];
  colour?: string;
  supports?: string;
  /** Cars of the train; each is a node `<id>.car.<n>` standing at distance `start - n * 2.1`. 0 = no train. */
  cars?: number;
  start?: number;
  id?: string;
}

/** Roller coaster on steel columns. Returns its track: move car `n` to `track.at(s - n * 2.1)`. */
export function rollerCoaster(b: ModelBuilderApi, opts: CoasterOptions = {}): CoasterTrack {
  const { points = COASTER_POINTS, colour = '#d5342c', supports = '#eceae4', cars = 4, start = 8, id = 'coaster' } = opts;
  const track = coasterTrack(points);
  const step = b.lod === 0 ? 1.2 : b.lod === 1 ? 4 : 9;
  const n = Math.ceil(track.length / step);
  const frames = Array.from({ length: n }, (_, i) => track.at((i * track.length) / n));
  const side = (f: (typeof frames)[number], k: number, down = 0): Vec3 =>
    [f.position[0] + f.right[0] * k - f.up[0] * down, f.position[1] + f.right[1] * k - f.up[1] * down, f.position[2] + f.right[2] * k - f.up[2] * down];
  b.mat('metal-painted', colour);
  if (b.lod === 2) b.tube(frames.map((f) => f.position), 0.5, { closed: true, segments: 3 });
  else {
    for (const k of [-0.55, 0.55]) b.tube(frames.map((f) => side(f, k)), 0.09, { closed: true, segments: 5 });
    b.tube(frames.map((f) => side(f, 0, 0.5)), 0.18, { closed: true, segments: 6 });
    if (b.detail) for (const f of frames) { beam(b, side(f, -0.6), side(f, 0, 0.5), 0.05); beam(b, side(f, 0.6), side(f, 0, 0.5), 0.05); }
  }
  if (b.detail) {
    // A chain of bulbs along the spine draws the ride against the night sky.
    for (let s = 0, i = 0; s < track.length; s += 1.6, i++) {
      const p = side(track.at(s), 0, 0.78);
      b.mat(BULBS[i % BULBS.length]!).box(0.2, 0.2, 0.2, { x: p[0], y: p[1] - 0.1, z: p[2] });
    }
  }
  b.mat('metal-painted', supports);
  const gap = b.lod === 0 ? 5 : 12;
  for (let s = 0; s < track.length; s += gap) {
    const p = track.at(s).position;
    if (p[1] < 1.2) continue;
    b.cylinder(0.18, p[1] - 0.6, { x: p[0], z: p[2], segments: 6, caps: false }).collideCylinder(0.25, p[1] - 0.6, { x: p[0], z: p[2] });
    if (b.detail) b.mat('concrete').box(0.8, 0.3, 0.8, { x: p[0], z: p[2], skip: 'b' }).mat('metal-painted', supports);
  }
  if (b.lod < 2) {
    for (let c = 0; c < cars; c++) {
      const f = track.at(start - c * 2.1);
      b.node(`${id}.car.${c}`, f.position, () => {
        b.at({ ry: f.yaw }, () => b.at({ rx: f.pitch }, () => coasterCar(b, PAINTS[c % PAINTS.length]!, c === 0)));
      });
    }
  }
  return track;
}

/** Car of the train for four people, rails at y = 0, front to -Z. */
function coasterCar(b: ModelBuilderApi, colour: string, first: boolean): void {
  b.mat('paint', colour).box(1.35, 0.45, 1.85, { y: 0.15, bevel: 0.12 });
  b.box(1.35, 0.4, 0.3, { y: 0.55, z: -0.75, bevel: 0.1 });
  if (first) b.box(1.1, 0.5, 0.6, { y: 0.15, z: -1.15, taper: [0.5, 0.3] });
  if (!b.detail) return;
  for (const z of [-0.1, 0.6]) {
    b.mat('black').box(1.15, 0.5, 0.16, { y: 0.6, z: z + 0.15 });
    b.mat('steel').tube([[-0.55, 0.85, z - 0.3], [0.55, 0.85, z - 0.3]], 0.035, { segments: 5 });
  }
  b.mat('led-amber').box(0.5, 0.1, 0.05, { y: 0.4, z: -0.94 });
}

export interface FerrisOptions {
  r?: number;
  /** Each cabin is its own node `<id>.cabin.<n>`, so that it stays upright while the wheel turns. */
  cabins?: number;
  id?: string;
}

/** Where cabin `n` hangs after the wheel has turned by `angle`: offset from the foot of the wheel (the wheel turns about +Z). */
export function ferrisCabinAt(n: number, count: number, r: number, angle: number): Vec3 {
  const a = angle + (n * 2 * Math.PI) / count;
  return [Math.sin(a) * r, r + 3 - Math.cos(a) * r, 0];
}

/** Ferris wheel seen face on from -Z: node `<id>.wheel` turns about its z axis, the cabins are moved with `ferrisCabinAt`. */
export function ferrisWheel(b: ModelBuilderApi, opts: FerrisOptions = {}): void {
  const { r = 14, cabins = 10, id = 'ferris' } = opts, hub = r + 3;
  b.mat('metal-painted', '#e9e7e0');
  for (const sz of [-1.9, 1.9]) for (const sx of [-1, 1]) beam(b, [sx * r * 0.55, 0, sz * 1.5], [0, hub, sz], 0.3);
  b.collideBox(r * 1.3, 2.5, 7);
  b.mat('steel').tube([[0, hub, -2.1], [0, hub, 2.1]], 0.45, { segments: 8 });
  const spokes = b.lod === 2 ? cabins / 2 : cabins;
  b.node(`${id}.wheel`, [0, hub, 0], () => {
    const points = b.lod === 2 ? 12 : cabins * 3;
    const rim = (z: number, radius: number): Vec3[] => Array.from({ length: points }, (_, i) => {
      const a = (i / points) * Math.PI * 2;
      return [Math.sin(a) * radius, -Math.cos(a) * radius, z];
    });
    b.mat('metal-painted', '#d5342c');
    for (const z of [-1.2, 1.2]) b.tube(rim(z, r), 0.16, { closed: true, segments: b.detail ? 6 : 3 });
    for (let i = 0; i < spokes; i++) {
      const a = (i / spokes) * Math.PI * 2, x = Math.sin(a), y = -Math.cos(a);
      b.mat('metal-painted', '#f2f0ea');
      for (const z of [-1.2, 1.2]) beam(b, [0, 0, z], [x * r, y * r, z], 0.09);
      if (b.lod > 0) continue;
      beam(b, [x * r, y * r, -1.2], [x * r, y * r, 1.2], 0.07);
      for (let k = 2; k <= 9; k++) {
        b.mat(BULBS[(i + k) % BULBS.length]!);
        for (const z of [-1.34, 1.34]) b.box(0.22, 0.22, 0.1, { x: (x * r * k) / 9, y: (y * r * k) / 9 - 0.11, z });
      }
    }
  });
  for (let n = 0; n < cabins; n++) {
    const p = ferrisCabinAt(n, cabins, r, 0);
    b.node(`${id}.cabin.${n}`, p, () => ferrisCabin(b, PAINTS[n % PAINTS.length]!));
  }
  b.light([0, hub, -3], { color: '#ffb0d0', intensity: 220, range: r * 2, when: 'night' });
  b.anchor(`${id}.board`, [0, 0, -4], Math.PI);
}

/** Closed gondola hanging below y = 0 (its axle). */
function ferrisCabin(b: ModelBuilderApi, colour: string): void {
  if (b.lod === 2) { b.mat('paint', colour).box(2, 2.1, 1.8, { y: -2.3 }); return; }
  b.mat('paint', colour).box(2, 0.9, 1.8, { y: -2.5, bevel: 0.25 }).cone(1.45, 0.55, { y: -0.7, segments: 8 });
  b.mat('glass').box(1.9, 0.95, 1.7, { y: -1.6, skip: 'tb' });
  b.mat('metal-painted', '#f2f0ea');
  if (b.detail) for (const x of [-0.95, 0.95]) for (const z of [-0.85, 0.85]) b.box(0.09, 0.95, 0.09, { x, y: -1.6, z });
  b.box(2.05, 0.1, 1.85, { y: -0.7 }).box(0.12, 0.35, 0.12, { y: -0.25 });
}

/** Little carousel horse on its brass pole, head to -Z, hooves at y = 0.5. */
function horse(b: ModelBuilderApi, colour: string, saddle: string): void {
  b.mat('brass').cylinder(0.035, 3.2, { segments: 6, caps: false });
  b.mat('paint', colour).box(0.32, 0.38, 1, { y: 0.95, round: 0.15 });
  b.at({ y: 1.2, z: -0.45, rx: -0.55 }, () => b.box(0.2, 0.55, 0.24, { round: 0.08 }));
  b.box(0.2, 0.22, 0.42, { y: 1.6, z: -0.82, round: 0.08 });
  b.mat('paint', saddle).box(0.36, 0.12, 0.38, { y: 1.3, round: 0.05 });
  if (!b.detail) return;
  b.mat('paint', colour);
  for (const x of [-0.11, 0.11]) for (const [z, rx] of [[-0.4, 0.5], [0.42, -0.35]] as const) b.at({ x, y: 1, z, rx }, () => b.box(0.09, 0.6, 0.1, { y: -0.55 }));
  b.mat('brass').box(0.06, 0.45, 0.2, { y: 0.8, z: 0.55 });
}

/** Carousel with horses under a striped tent roof. Node `<id>.platform` turns about y. */
export function carousel(b: ModelBuilderApi, opts: { r?: number; horses?: number; id?: string } = {}): void {
  const { r = 5.5, horses = 12, id = 'carousel' } = opts, sides = 16;
  b.mat('concrete').cylinder(r + 0.4, 0.3, { segments: sides }).collideCylinder(r + 0.2, 0.55);
  b.node(`${id}.platform`, [0, 0.3, 0], () => {
    b.mat('wood-light').cylinder(r, 0.2, { segments: sides });
    b.mat('gold').cylinder(0.5, 3.6, { y: 0.2, segments: 8 });
    if (b.lod < 2) b.ring(horses, r - 0.8, (c, i) => c.at({ ry: -Math.PI / 2, y: -0.15 + (i % 2) * 0.22 }, () => horse(c, i % 3 ? '#f4f1ea' : '#3a2c24', PAINTS[i % PAINTS.length]!)));
    for (let i = 0; i < sides; i++) {
      const a0 = (i / sides) * Math.PI * 2, a1 = ((i + 1) / sides) * Math.PI * 2;
      const p = (a: number, radius: number, y: number): Vec3 => [Math.cos(a) * radius, y, -Math.sin(a) * radius];
      b.mat('canvas-awning', i % 2 ? '#c8312b' : '#f4efe2');
      b.tri(p(a0, r + 0.3, 3.7), p(a1, r + 0.3, 3.7), [0, 5.6, 0]);
      b.tri(p(a1, r + 0.3, 3.68), p(a0, r + 0.3, 3.68), [0, 5.4, 0]);
      b.mat('gold').quad(p(a0, r + 0.32, 3.3), p(a1, r + 0.32, 3.3), p(a1, r + 0.32, 3.75), p(a0, r + 0.32, 3.75));
      b.quad(p(a1, r + 0.3, 3.3), p(a0, r + 0.3, 3.3), p(a0, r + 0.3, 3.75), p(a1, r + 0.3, 3.75));
      if (b.lod > 0) continue;
      for (let k = 0; k < 4; k++) {
        const q = p(a0 + ((a1 - a0) * k) / 4, r + 0.42, 3.45);
        b.mat(k % 2 ? 'lamp' : 'led-amber').box(0.11, 0.11, 0.11, { x: q[0], y: q[1], z: q[2] });
      }
    }
    b.mat('gold').sphere(0.3, { y: 5.5, segments: 8 });
  });
  b.light([0, 3.2, -r * 0.6], { color: '#ffcf80', intensity: 140, range: r * 3, when: 'night' });
  b.anchor(`${id}.board`, [0, 0, -r - 1], Math.PI);
}

function bumperCar(b: ModelBuilderApi, colour: string): void {
  b.mat('rubber').box(1.3, 0.25, 1.8, { y: 0.1, round: 0.12 });
  b.mat('paint', colour).box(1.15, 0.45, 1.6, { y: 0.3, round: 0.2 });
  if (!b.detail) return;
  b.mat('black').box(0.8, 0.45, 0.18, { y: 0.65, z: 0.55 }).box(0.3, 0.2, 0.08, { y: 0.75, z: -0.3 });
  b.mat('steel').cylinder(0.025, 2.6, { y: 0.6, z: 0.75, segments: 5 });
  b.mat('led-white').box(0.2, 0.1, 0.05, { x: -0.35, y: 0.45, z: -0.81 }).box(0.2, 0.1, 0.05, { x: 0.35, y: 0.45, z: -0.81 });
}

/** Dodgem hall: floor, padded rim, lit roof on posts and cars as nodes `<id>.car.<n>`. */
export function bumperCars(b: ModelBuilderApi, opts: { w?: number; d?: number; cars?: number; id?: string; label?: string } = {}): void {
  const { w = 16, d = 11, cars = 6, id = 'bumper', label = 'ÇARPIŞAN ARABALAR' } = opts;
  b.mat('metal-plate', '#6d7378').box(w, 0.25, d, { skip: 'b' }).collideBox(w, 0.25, d);
  for (const [x, z, bw, bd] of [[0, d / 2, w, 0.3], [-w / 2, 0, 0.3, d], [w / 2, 0, 0.3, d], [-w * 0.32, -d / 2, w * 0.36, 0.3], [w * 0.32, -d / 2, w * 0.36, 0.3]] as const) {
    b.mat('rubber').box(bw, 0.35, bd, { x, y: 0.25, z }).collideBox(bw, 0.6, bd, { x, y: 0.25, z });
  }
  b.mat('steel');
  for (const x of [-w / 2, -w / 6, w / 6, w / 2]) for (const z of [-d / 2, d / 2]) b.cylinder(0.09, 3.6, { x, z, segments: 6 });
  b.mat('metal-painted', '#2b2f57').box(w + 0.6, 0.35, d + 0.6, { y: 3.6 });
  b.mat('metal-painted', '#d5342c').box(w + 0.7, 0.8, 0.15, { y: 3.95, z: -d / 2 - 0.3 });
  if (b.lod === 2) return;
  b.sign(label, Math.min(w - 2, 10), 0.7, { y: 4, z: -d / 2 - 0.4, background: '#d5342c', color: '#ffe27a', glow: 1 });
  for (const z of [-d / 2 - 0.35, d / 2 + 0.35]) fairLights(b, [-w / 2, 3.6, z], [w / 2, 3.6, z], { sag: 0.05, step: 0.6 });
  for (let i = 0; i < cars; i++) {
    const x = ((i % 3) - 1) * w * 0.27 + b.random(-1, 1), z = (Math.floor(i / 3) - (Math.ceil(cars / 3) - 1) / 2) * 3 + b.random(-0.5, 0.5), ry = b.random(0, Math.PI * 2);
    b.node(`${id}.car.${i}`, [x, 0.25, z], () => b.at({ ry }, () => bumperCar(b, PAINTS[i % PAINTS.length]!)));
  }
  b.light([0, 3.3, 0], { color: '#c9b8ff', intensity: 120, range: 14, when: 'night' });
}

/** Swinging pirate ship in an A-frame: node `<id>.ship` swings about its x axis (keep within 1 rad). */
export function shipSwing(b: ModelBuilderApi, opts: { id?: string; colour?: string } = {}): void {
  const { id = 'swing', colour = '#8c4a22' } = opts, pivot = 10;
  b.mat('metal-painted', '#f2b61f');
  for (const x of [-2.6, 2.6]) {
    beam(b, [x, 0, -4.5], [x, pivot, 0], 0.25);
    beam(b, [x, 0, 4.5], [x, pivot, 0], 0.25);
    b.collideBox(0.6, 2.5, 9, { x });
  }
  b.mat('steel').tube([[-2.9, pivot, 0], [2.9, pivot, 0]], 0.22, { segments: 8 });
  b.node(`${id}.ship`, [0, pivot, 0], () => {
    const hull: Array<[number, number]> = [[-6, -6.4], [-3.5, -8.3], [0, -8.8], [3.5, -8.3], [6, -6.4]];
    b.mat('wood-painted', colour);
    b.loft(hull.map(([z, y], i) => {
      const half = i === 0 || i === 4 ? 0.3 : i === 2 ? 1.7 : 1.4;
      return { z, outline: [[-half * 0.5, y], [half * 0.5, y], [half, y + 1.3], [-half, y + 1.3]] as Array<[number, number]> };
    }), { capStart: true, capEnd: true, smooth: false });
    b.mat('metal-painted', '#f2b61f');
    for (const x of [-1.6, 1.6]) b.tube(hull.map(([z, y]) => [x * (1 - Math.abs(z) / 8), y + 1.4, z]), 0.09, { segments: 4 });
    for (const x of [-1.2, 1.2]) for (const z of [-2.5, 2.5]) beam(b, [x, -7.4, z], [x * 0.4, 0, 0], 0.11);
    if (!b.detail) return;
    b.mat('black');
    for (const z of [-4, -2.6, -1.2, 1.2, 2.6, 4]) b.box(2.2, 0.6, 0.2, { y: -7.5, z });
    b.mat('led-amber');
    for (let i = -6; i <= 6; i++) for (const x of [-1.75, 1.75]) b.box(0.1, 0.1, 0.1, { x: x * (1 - Math.abs(i) / 8), y: -6.95 - 1.2 * (1 - (i * i) / 36), z: i });
  });
  b.light([0, 4, -5], { color: '#ffc070', intensity: 150, range: 18, when: 'night' });
  b.anchor(`${id}.board`, [-4, 0, 0], -Math.PI / 2);
}
