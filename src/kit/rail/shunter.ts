import type { ModelBuilderApi, OpeningSpec, Vec2 } from '@contracts';
import { driverDesk, driverPlace, driverSeat } from './cab.ts';
import { FAR_GLASS } from './car.ts';
import { roundLamp } from './lamps.ts';
import type { Names } from './names.ts';
import { dip, type Paint } from './paint.ts';
import { buffers, coupler, wheelset } from './running-gear.ts';
import { handrail } from './saloon.ts';
import { couple, type RailSet } from './set.ts';

type B = ModelBuilderApi;

export interface ShunterOptions {
  body?: Paint;
  accent?: Paint;
  frame?: Paint;
  number?: string;
}

const FLOOR = 1.28, L = 9.6, CAB: Vec2 = [0.55, 2.75], W = 1.38, ROOF = 3.92;

/** Diesel shunter with three coupled axles: long engine hood in front, cab behind it, walkways with rails all around. */
export function dieselShunter(o: ShunterOptions = {}): RailSet {
  return couple(`shunter ${o.number ?? ''} ${o.body ?? ''}`, [{ kind: 'shunter', length: L + 1.2, pivots: [-1.9, 1.9], draw: (b, names) => draw(b, names, o) }]);
}

function draw(b: B, names: Names, o: ShunterOptions): void {
  const { body = 'paint', accent = '#c8202c', frame = '#2b2d30', number = 'DE 11024' } = o, z0 = -L / 2;
  // Frame with buffer beams in warning stripes.
  dip(b, frame).box(2.7, 0.16, L, { y: FLOOR - 0.16 }).box(2.2, 0.62, L - 0.4, { y: 0.52, skip: 't' });
  b.collideBox(2.76, 0.9, L, { y: FLOOR - 0.9 });
  for (const s of [1, -1]) b.at({ ry: s > 0 ? 0 : Math.PI }, (e) => {
    e.at({ z: z0 }, (f) => {
      dip(f, '#e8b321').box(2.72, 0.62, 0.08, { y: FLOOR - 0.68, z: 0 });
      if (f.lod === 2) return;
      f.mat('black');
      if (f.detail) for (let i = -4; i <= 4; i++) f.at({ x: i * 0.3, y: FLOOR - 0.6, z: -0.044, rz: 0.6 }, (q) => q.box(0.11, 0.5, 0.004, { y: 0 }));
      buffers(f, { y: 1.05 });
      f.at(0, 0, -0.04, (c) => coupler(c, 'hook', { y: 1.02 }));
      f.mirrorX((m) => m.at({ x: 0.95, y: FLOOR + 0.16, z: -0.02 }, (l) => roundLamp(l, 0.1, { bezel: 'metal-painted' })));
    });
  });
  for (const [i, z] of [-1.9, 0, 1.9].entries()) b.at(0, 0, z, (a) => wheelset(a, { r: 0.55, spokes: 0, node: names.node(`axle.${i + 1}`), paint: '#7c2a22' }));
  if (b.lod < 2) b.mirrorX((s) => {
    s.mat('steel').box(0.06, 0.12, 4.1, { x: 0.96, y: 0.42 });
    s.mat('metal-painted', '#7c2a22').box(0.08, 0.34, 6.4, { x: 1.08, y: 0.62 });
    for (const z of [-1.9, 0, 1.9]) s.mat('metal-painted', '#54565a').at({ x: 1.0, y: 0.48, z, rz: -Math.PI / 2 }, (c) => c.cylinder(0.12, 0.12, { segments: 10 }));
    // Steps at the corners.
    for (const z of [-4.3, CAB[1] + 0.5]) for (const y of [0.42, 0.8]) s.mat('metal-plate').box(0.3, 0.03, 0.5, { x: 1.26, y, z });
  });
  hood(b, { from: z0 + 0.75, to: CAB[0], w: 1.72, h: 1.55 }, body, accent, true);
  hood(b, { from: CAB[1], to: L / 2 - 0.55, w: 1.72, h: 1.0 }, body, accent, false);
  cab(b, body, accent);
  // Rails round the walkway.
  for (const s of [1, -1]) {
    const x = s * 1.28;
    b.collideBox(0.05, 1, CAB[0] - z0 - 1.1, { x, y: FLOOR, z: (z0 + 1 + CAB[0]) / 2 });
    if (b.detail) {
      dip(b, '#e8b321').tube([[x, FLOOR, z0 + 0.95], [x, FLOOR + 1, z0 + 0.95], [x, FLOOR + 1, CAB[0] - 0.05]], 0.018, { segments: 6, elbow: 0.08 }).tube([[x, FLOOR + 0.52, z0 + 0.95], [x, FLOOR + 0.52, CAB[0] - 0.05]], 0.012, { segments: 5 });
      for (let i = 1; i < 4; i++) b.cylinder(0.014, 1, { x, y: FLOOR, z: z0 + 0.95 + i * 1.1, segments: 6 });
      handrail(b, [[x * 0.8, FLOOR, z0 + 0.08], [x * 0.8, FLOOR + 0.95, z0 + 0.08], [x * 0.28, FLOOR + 0.95, z0 + 0.08], [x * 0.28, FLOOR, z0 + 0.08]], '#e8b321');
    }
  }
  if (b.lod === 2) return;
  for (const s of [1, -1]) b.sign(number, 1.05, 0.2, { x: s * (W + 0.004), y: FLOOR + 0.42, z: (CAB[0] + CAB[1]) / 2, ry: (-s * Math.PI) / 2, background: accent.startsWith('#') ? accent : '#c8202c', color: '#f3f1e8', glow: 0 });
  b.light([0, FLOOR + 1.2, z0 - 0.4], { color: '#fff3d8', intensity: 160, range: 32, when: 'night', direction: [0, -0.1, -1], angle: 0.6 });
}

function hood(b: B, s: { from: number; to: number; w: number; h: number }, body: Paint, accent: Paint, engine: boolean): void {
  const { from, to, w, h } = s, l = to - from, z = (from + to) / 2;
  dip(b, body);
  if (b.lod === 2) b.box(w, h, l, { y: FLOOR, z, skip: 'b' });
  else b.at({ y: FLOOR, z: to }, (m) => m.at({ rx: -Math.PI / 2 }, (q) => q.extrude([[-w / 2, 0], [w / 2, 0], [w / 2, h - 0.16], [w / 2 - 0.16, h], [-w / 2 + 0.16, h], [-w / 2, h - 0.16]].map(([x, y]): Vec2 => [x!, y!]), l, { bevel: 0.03 })));
  b.collideBox(w, h, l, { y: FLOOR, z });
  dip(b, accent).box(w + 0.02, 0.16, l + 0.02, { y: FLOOR + 0.55, z, skip: 'tb' });
  if (!b.detail) return;
  const n = Math.max(2, Math.round(l / 0.95));
  b.mirrorX((m) => {
    for (let i = 0; i < n; i++) {
      const at = from + ((i + 0.5) * l) / n;
      dip(m, body).box(0.02, h - 0.34, l / n - 0.07, { x: w / 2 + 0.005, y: FLOOR + 0.08, z: at, skip: 'l' });
      m.mat('metal-painted', '#2a2c2f');
      if (engine && i % 2 === 0) for (let k = 0; k < 7; k++) m.box(0.02, 0.03, l / n - 0.3, { x: w / 2 + 0.014, y: FLOOR + 0.76 + k * 0.065, z: at });
      m.mat('steel').box(0.03, 0.09, 0.03, { x: w / 2 + 0.02, y: FLOOR + 0.42, z: at + l / n / 2 - 0.1 });
    }
  });
  if (!engine) return;
  // Radiator with shutters in the face, exhaust and fan on top.
  b.mat('metal-painted', '#26282b').box(w - 0.5, h - 0.75, 0.04, { y: FLOOR + 0.2, z: from - 0.01 });
  b.mat('metal-painted', '#5b6167');
  for (let k = 0; k < 9; k++) b.at({ y: FLOOR + 0.25 + k * 0.085, z: from - 0.03, rx: -0.5 }, (q) => q.box(w - 0.54, 0.07, 0.012));
  b.at(0, FLOOR + h - 0.24, from - 0.02, (l) => roundLamp(l, 0.13, { bezel: 'chrome' }));
  b.mat('metal-painted', '#33363a').cylinder(0.52, 0.09, { y: FLOOR + h, z: from + 0.9, segments: 22 }).mat('black').cylinder(0.46, 0.095, { y: FLOOR + h, z: from + 0.9, segments: 22 });
  b.mat('steel');
  for (let i = 0; i < 4; i++) b.at({ y: FLOOR + h + 0.1, z: from + 0.9, ry: (i * Math.PI) / 4 }, (q) => q.box(1.02, 0.012, 0.025));
  b.mat('rust', '#6b5a50').cylinder(0.13, 0.42, { x: 0.35, y: FLOOR + h - 0.02, z: to - 1, segments: 12 }).mat('black').cylinder(0.1, 0.425, { x: 0.35, y: FLOOR + h - 0.02, z: to - 1, segments: 12 });
  b.anchor('exhaust', [0.35, FLOOR + h + 0.45, to - 1]);
}

function cab(b: B, body: Paint, accent: Paint): void {
  const [z0, z1] = CAB, l = z1 - z0, z = (z0 + z1) / 2, h = ROOF - FLOOR;
  dip(b, '#d9d6cb').at({ y: ROOF, z: z1 + 0.18 }, (r) => r.at({ rx: -Math.PI / 2 }, (q) => q.extrude([[-W - 0.08, -0.03], [W + 0.08, -0.03], [W + 0.08, 0.06], [W * 0.6, 0.2], [0, 0.26], [-W * 0.6, 0.2], [-W - 0.08, 0.06]].map(([x, y]): Vec2 => [x!, y!]), l + 0.36)));
  b.collideBox(W * 2, 0.15, l, { y: ROOF });
  for (const s of [1, -1]) b.collideBox(0.08, h, l, { x: s * W, y: FLOOR, z }).collideBox(W * 2 - 0.72, h, 0.08, { x: s * 0.36, y: FLOOR, z: s > 0 ? z1 : z0 });
  driverPlace(b, [0.45, FLOOR + 0.46, z + 0.55], [0.45, FLOOR + 1.35, z + 0.4]);
  if (b.lod === 2) {
    dip(b, body).box(W * 2, h, l, { y: FLOOR, z });
    dip(b, FAR_GLASS).box(W * 2 + 0.02, 0.7, l - 0.4, { y: FLOOR + 1.55, z, skip: 'tb' });
    return;
  }
  for (const [at, ry] of [[z0, 0], [z1, Math.PI]] as const) {
    // One door in each end wall, on the walkway, diagonally opposite.
    b.at({ y: FLOOR, z: at, ry }, (w) => panel(w, W * 2, h, [{ x: 0.36, y: 0, w: 0.6, h: 1.95, door: { style: 'glass', leaves: 1, open: 1.45, leaf: 'metal-painted' } }, { x: 1.72, y: 1.62, w: 1.7, h: 0.72 }], body));
  }
  for (const s of [1, -1]) {
    b.at({ x: s * W, y: FLOOR, z, ry: (-s * Math.PI) / 2 }, (w) => panel(w, l, h, [{ x: l / 2 - 0.47, y: 1.4, w: 0.82, h: 0.86 }, { x: l / 2 + 0.47, y: 1.4, w: 0.82, h: 0.86 }], body));
    dip(b, accent).box(0.02, 0.16, l + 0.02, { x: s * (W + 0.002), y: FLOOR + 0.55 + 0.45, z });
  }
  if (!b.detail) return;
  b.mat('wood-deck', '#6a5a48').box(W * 2 - 0.1, 0.03, l - 0.1, { y: FLOOR, z });
  b.at({ x: 0.45, y: FLOOR + 0.03, z: z + 0.55 }, (q) => driverSeat(q));
  b.at({ x: 0.35, y: FLOOR + 0.03, z: z + 0.1 }, (q) => driverDesk(q, 1.3, { depth: 0.6, h: 0.95, paint: '#5a6b62' }));
  b.light([0, ROOF - 0.4, z], { color: '#ffe2b0', intensity: 5, range: 4, when: 'night' });
}

/** Steel cab wall that also exists from the inside. Outer face on z = 0. */
export function panel(b: B, w: number, h: number, openings: readonly OpeningSpec[], paint: Paint, inner: Paint = '#b9beb2'): void {
  dip(b, paint).wall(w, h, 0.05, openings, { glass: 'glass', frame: 'rubber' });
  if (b.detail) b.at({ z: 0.055, ry: Math.PI }, (q) => dip(q, inner).wall(w, h, 0.004, openings.map(({ x, y, w: ow, h: oh }) => ({ x: w - x, y, w: ow, h: oh })), { glass: 'none', frame: 'none' }));
}
