import type { ModelBuilderApi, Vec2, Vec3 } from '@contracts';
import { driverPlace } from './cab.ts';
import { FAR_GLASS } from './car.ts';
import { roundLamp } from './lamps.ts';
import type { Names } from './names.ts';
import { dip, type Paint } from './paint.ts';
import { torpedoVents } from './roof.ts';
import { bogie, buffers, coupler, GAUGE, wheelset } from './running-gear.ts';
import { handrail, litCeiling, saloonLights, seatRow } from './saloon.ts';
import { couple, type CarKind, type RailSet } from './set.ts';
import { endWall, sheet, type Hole, type Zone } from './sheet.ts';
import { RailShell, type Side } from './shell.ts';
import { panel } from './shunter.ts';

type B = ModelBuilderApi;

export interface SteamOptions {
  black?: Paint;
  /** Wheels, frame edges. */
  red?: Paint;
  number?: string;
  /** Plates beside the smokebox that lift the smoke. */
  deflectors?: boolean;
}

export interface OldCarriageOptions {
  body?: Paint;
  line?: Paint;
  roof?: Paint;
  number?: string;
  /** Wood or cloth inside. */
  seats?: 'wood' | 'cloth';
  /** 1, 2 or 3: painted beside the doors. */
  grade?: 1 | 2 | 3;
}

const DRIVERS = [-2.15, -0.6, 0.95, 2.5] as const, R = 0.7, CRANK = 0.3, RUN = 1.62, AXIS = 2.62, CAB_Z: Vec2 = [3.05, 4.75], DECK = 1.5;

/**
 * Freight locomotive of the 1930s, eight coupled wheels, and its tender. Nodes for the driver: `axle.1` to `axle.5` turn about x,
 * `rods.r` and `rods.l` move on a circle of 0.3 m with them, the left side a quarter turn behind.
 */
export function steamLocomotive(o: SteamOptions = {}): CarKind[] {
  return [
    { kind: 'steam', length: 11, pivots: [-2.15, 2.5], draw: (b, names) => engine(b, names, o) },
    { kind: 'tender', length: 7.3, pivots: [-1.9, 1.9], draw: (b) => tender(b, o) },
  ];
}

/** Steam locomotive with old wooden carriages: the excursion train of Haydarpaşa and Sirkeci. */
export function steamTrain(o: SteamOptions & { carriages?: number; carriage?: OldCarriageOptions } = {}): RailSet {
  const n = o.carriages ?? 3;
  return couple(`steam ${o.number ?? ''} ${n} ${o.carriage?.body ?? ''}`, [...steamLocomotive(o), ...Array.from({ length: n }, (_, i) => oldCarriage({ ...o.carriage, number: `${1240 + i}`, grade: i === 0 ? 2 : 3 }))]);
}

function engine(b: B, names: Names, o: SteamOptions): void {
  const { black = '#1d1e20', red = '#a3221c', number = '46 104', deflectors = true } = o, front = -5.1;
  const lying = (z: number, y: number, fn: (b: B) => void): void => void b.at({ y, z, rx: Math.PI / 2 }, fn);
  // Boiler, smokebox, bands.
  dip(b, black);
  if (b.lod === 2) {
    lying(front, AXIS, (m) => m.cylinder(0.88, 8.1, { segments: 8 }));
    b.box(2.9, 0.12, 8, { y: RUN, z: -1 }).box(1.9, 0.9, 9.6, { y: 0.55, z: -0.1 }).cylinder(0.26, 0.6, { y: 3.4, z: -4.4, segments: 6 });
  } else {
    lying(front + 0.05, AXIS, (m) => m.lathe([[0, 0], [0.5, 0.015], [0.74, 0.09], [0.86, 0.12], [0.9, 0.16], [0.9, 1.6], [0.86, 1.62], [0.86, 5.4], [0.95, 5.5], [0.95, 8.1]], { segments: 30 }));
    dip(b, '#6e6a61');
    for (const z of [-2.6, -1.3, 0.05]) lying(z, AXIS, (m) => m.cylinder(0.872, 0.05, { segments: 30, caps: false }));
    // Smokebox door with its hinge and wheel.
    dip(b, '#26272a').at({ y: AXIS, z: front + 0.03 }, (d) => {
      d.mat('steel').at({ rx: -Math.PI / 2 }, (h) => h.cylinder(0.05, 0.12, { segments: 10 }).torus(0.14, 0.014, { y: 0.1, segments: 16 }));
      dip(d, '#3a3b3e').box(0.9, 0.06, 0.03, { x: -0.3, y: 0.24, z: 0 }).box(0.9, 0.06, 0.03, { x: -0.3, y: -0.3, z: 0 });
    });
    dip(b, black).at({ y: AXIS + 0.72, z: -4.35 }, (c) => c.lathe([[0.42, 0], [0.3, 0.16], [0.27, 0.62], [0.33, 0.68], [0.33, 0.76], [0.25, 0.77], [0.23, 0.2]], { segments: 22 }));
    for (const [z, r, h] of [[-2.0, 0.42, 0.56], [-0.55, 0.4, 0.5]] as const) b.at({ y: AXIS + 0.62, z }, (d) => d.lathe([[r + 0.12, 0], [r, 0.22], [r, h - 0.12], [r * 0.8, h], [0, h + 0.06]], { segments: 22 }));
    b.mat('brass').cylinder(0.05, 0.3, { y: AXIS + 0.85, z: 0.9, segments: 10 }).at({ y: AXIS + 1.12, z: 1.9 }, (w) => w.cylinder(0.04, 0.16, { segments: 8 }).dome(0.07, { y: 0.16 }));
    // Firebox shoulders and the running boards.
    dip(b, black).box(1.7, 1.2, 1.9, { y: 1.5, z: 2.1 }).box(2.94, 0.05, 7.4, { y: RUN, z: -1.35 }).mirrorX((s) => {
      dip(s, red).box(0.02, 0.12, 7.4, { x: 1.47, y: RUN - 0.07, z: -1.35 });
      dip(s, black).at({ x: 1.15, y: RUN, z: front + 0.42, rx: 0.5 }, (q) => q.box(0.6, 0.04, 1.1, { y: -0.3, z: 0.1 }));
      if (deflectors) dip(s, black).at({ x: 1.28, y: RUN + 0.05, z: -4.35 }, (d) => d.box(0.03, 1.62, 1.5, { bevel: 0.01 }).box(0.26, 0.04, 0.04, { x: -0.2, y: 1.3 }));
    });
    b.mirrorX((s) => {
      s.mat('brass').tube([[0.95, AXIS + 0.42, -4.9], [0.95, AXIS + 0.42, 2.9]], 0.018, { segments: 6 });
      if (s.detail) for (const z of [-4.4, -2.8, -1.2, 0.4, 2]) s.cylinder(0.012, 0.12, { x: 0.93, y: AXIS + 0.34, z, segments: 5 });
      s.mat('metal-painted', '#3b3c3f').tube([[0.5, AXIS + 1.0, -2], [0.92, AXIS + 0.5, -2.2], [1.0, AXIS - 0.4, -3.4], [1.02, 1.5, -3.75]], 0.07, { segments: 8, elbow: 0.25 });
      if (s.detail) s.tube([[0.9, AXIS - 0.3, 2.6], [0.98, AXIS - 0.3, 0.5], [0.98, AXIS - 0.3, -3]], 0.025, { segments: 6, elbow: 0.1 }).at({ x: 1.12, y: RUN + 0.05, z: -0.2, rx: Math.PI / 2 }, (t) => t.cylinder(0.26, 1.5, { segments: 14 }));
    });
  }
  chassis(b, names, red, black);
  if (b.lod < 2) {
    b.at({ z: front - 0.1 }, (f) => {
      dip(f, red).box(2.8, 0.5, 0.12, { y: 0.82 });
      buffers(f, { y: 1.05 });
      f.at(0, 0, -0.06, (c) => coupler(c, 'hook', { y: 1.02 }));
      for (const x of [-1.05, 1.05]) f.at(x, 1.55, 0, (l) => roundLamp(l, 0.13, { bezel: 'metal-painted' }));
      f.at(0, AXIS + 0.98, 0.32, (l) => roundLamp(l, 0.13, { bezel: 'metal-painted' }));
      f.sign(number, 0.8, 0.16, { y: 1.34, z: -0.07, background: '#8e1a16', color: '#f0d58a', glow: 0 });
    });
    b.anchor('chimney', [0, AXIS + 1.5, -4.35]);
  }
  b.light([0, 1.6, front - 0.6], { color: '#ffd9a0', intensity: 110, range: 24, when: 'night', direction: [0, -0.1, -1], angle: 0.6 });
  b.collideBox(1.9, 2, 8.1, { y: RUN, z: -1.05 }).collideBox(2.94, 1.1, 10.2, { y: 0.5, z: -0.1 });
  locoCab(b, black, red, number);
}

function chassis(b: B, names: Names, red: Paint, black: Paint): void {
  if (b.lod === 2) return;
  for (const [i, z] of [-4.05, ...DRIVERS].entries()) b.at(0, 0, z, (a) => {
    const r = i === 0 ? 0.42 : R;
    wheelset(a, { r, spokes: i === 0 ? 9 : 13, node: names.node(`axle.${i + 1}`), paint: red });
  });
  dip(b, red).mirrorX((s) => s.box(0.05, 0.62, 8.6, { x: 0.5, y: 0.62, z: -0.4 }));
  const x = GAUGE / 2 + 0.17;
  for (const [side, name, phase] of [[1, 'rods.r', 0], [-1, 'rods.l', Math.PI / 2]] as const) {
    // The rods hang in a node of their own; crank pins of all wheels lie on the same circle.
    const pin: Vec3 = [side * x, R + Math.sin(phase) * CRANK, Math.cos(phase) * CRANK];
    const rods = (m: B): void => {
      m.mat('steel').box(0.05, 0.12, 4.75, { y: -0.06, z: (DRIVERS[0] + DRIVERS[3]) / 2, bevel: 0.012 });
      if (m.detail) for (const z of DRIVERS) m.at({ x: -0.04 * side, z, rz: (-side * Math.PI) / 2 }, (c) => c.cylinder(0.12, 0.12, { segments: 14 }));
    };
    if (b.detail) b.node(names.node(name), pin, rods);
    else b.at({ x: pin[0], y: pin[1], z: pin[2] }, rods);
    b.at({ x: side * 1.14 }, (c) => {
      // Cylinder block, crosshead guide, main rod to the third axle.
      dip(c, black).at({ y: 0.88, z: -4.35, rx: Math.PI / 2 }, (q) => q.cylinder(0.34, 1.05, { segments: 20 })).at({ y: 1.3, z: -4.3, rx: Math.PI / 2 }, (q) => q.cylinder(0.2, 0.95, { segments: 16 }));
      c.mat('steel').at({ y: 0.88, z: -4.39, rx: Math.PI / 2 }, (q) => q.cylinder(0.3, 0.04, { segments: 20 }).cylinder(0.3, 0.04, { y: 1.09, segments: 20 }));
      if (!c.detail) return;
      c.box(0.07, 0.06, 1.15, { y: 1.02, z: -2.72 }).box(0.04, 0.05, 1.3, { y: 0.86, z: -2.8 }).box(0.13, 0.26, 0.24, { y: 0.77, z: -2.35 });
      const to: Vec3 = [side * (x - 1.14) + side * 0.09, pin[1], DRIVERS[2] + pin[2]];
      c.tube([[0, 0.88, -2.35], to], 0.045, { segments: 6 }).tube([[-side * 0.02, 1.3, -3.2], [-side * 0.02, 1.36, -1.2]], 0.02, { segments: 5 }).at({ y: 1.05, z: -1.2, rx: 0.3 }, (q) => q.box(0.05, 0.62, 0.09, { y: -0.2 }));
    });
  }
}

function locoCab(b: B, black: Paint, red: Paint, number: string): void {
  const [z0, z1] = CAB_Z, l = z1 - z0, z = (z0 + z1) / 2, w = 1.45, h = 2.2;
  dip(b, black).at({ y: DECK + h, z: z1 + 0.35 }, (r) => r.at({ rx: -Math.PI / 2 }, (q) => q.extrude(arc(w + 0.1, 0.34, b.lod === 2 ? 2 : 10), l + 0.5)));
  for (const s of [1, -1]) {
    b.at({ x: s * w, y: DECK, z, ry: (-s * Math.PI) / 2 }, (q) => (q.lod === 2 ? dip(q, black).box(l, h, 0.05) : panel(q, l, h, [{ x: l / 2 + s * 0.1, y: 1.02, w: 0.95, h: 0.75 }], black, '#4f5b50')));
    b.collideBox(0.08, h, l, { x: s * w, y: DECK, z });
    if (b.lod < 2) b.sign(number, 0.95, 0.24, { x: s * (w + 0.006), y: DECK + 0.45, z, ry: (-s * Math.PI) / 2, background: '#8e1a16', color: '#f0d58a', glow: 0 });
  }
  b.collideBox(w * 2, 0.2, l + 0.4, { y: DECK - 0.2, z: z + 0.2 }).collideBox(w * 2, h, 0.1, { y: DECK, z: z0 });
  driverPlace(b, [0.95, DECK, z0 + 0.95], [1.0, DECK + 1.62, z0 + 0.75]);
  b.anchor('fireman', [-0.7, DECK, z1 - 0.2]);
  if (b.lod === 2) return;
  b.at({ y: DECK, z: z0 }, (q) => panel(q, w * 2, h, [{ x: 0.4, y: 1.2, w: 0.46, h: 0.6 }, { x: w * 2 - 0.4, y: 1.2, w: 0.46, h: 0.6 }], black, '#4f5b50'));
  b.mat('wood-deck', '#5b4a38').box(w * 2 - 0.05, 0.05, l + 0.35, { y: DECK - 0.05, z: z + 0.17 });
  b.mat('metal-plate', '#4a4d50').box(1.5, 0.03, 0.95, { y: DECK, z: z1 + 0.62 });
  if (!b.detail) return;
  // Back of the boiler: fire door ajar, gauges, regulator, valves.
  b.at({ y: DECK, z: z0 + 0.34 }, (f) => {
    dip(f, '#232426').at({ rx: Math.PI / 2, z: -0.3 }, (q) => q.cylinder(0.92, 0.3, { segments: 26, y: 0 })).box(1.6, 1, 0.3, { z: -0.15 });
    f.at({ ry: Math.PI, z: 0.012 }, (k) => {
      k.mat('led-amber', '#ff7a1c').box(0.36, 0.2, 0.01, { y: 0.36, z: -0.002 });
      dip(k, '#3a3b3e').box(0.24, 0.3, 0.04, { x: 0.29, y: 0.31, z: -0.02 }).box(0.24, 0.3, 0.04, { x: -0.29, y: 0.31, z: -0.02 });
      for (const [gx, gy, r] of [[0, 1.42, 0.11], [-0.27, 1.32, 0.075], [0.27, 1.32, 0.075], [0.46, 1.12, 0.06]] as const) k.at({ x: gx, y: gy, rx: -Math.PI / 2 }, (g) => g.mat('brass').cylinder(r, 0.05, { segments: 18 }).mat('white').cylinder(r * 0.84, 0.054, { segments: 18 })).mat('black').at({ x: gx, y: gy, z: -0.057, rz: gx * 3 + 0.5 }, (n) => n.box(0.008, r * 0.7, 0.002));
      k.mat('steel').at({ y: 1.12, z: -0.06, rz: 1.1 }, (g) => g.box(0.035, 0.72, 0.03, { y: -0.36 }));
      for (const vx of [-0.5, -0.36, 0.34]) k.mat('metal-painted', '#a3221c').at({ x: vx, y: 0.86, z: -0.06, rx: -Math.PI / 2 }, (v) => v.torus(0.055, 0.011, { segments: 12 })).mat('brass').tube([[vx, 0.86, 0], [vx, 0.86, -0.06]], 0.012, { segments: 6 });
      k.mat('brass').tube([[-0.66, 0.5, -0.03], [-0.66, 1.3, -0.03], [-0.3, 1.62, -0.03], [0.4, 1.62, -0.03]], 0.018, { segments: 6, elbow: 0.12 });
    });
  });
  dip(b, red).box(0.12, 0.4, 0.4, { x: 1.2, y: DECK, z: z0 + 1.2 });
  b.mat('wood-dark').box(0.4, 0.05, 0.36, { x: 1.14, y: DECK + 0.45, z: z0 + 1.2 });
  handrail(b, [[w + 0.02, DECK + 0.1, z1 + 0.03], [w + 0.05, DECK + 1.6, z1 + 0.03]], 'steel');
  handrail(b, [[-w - 0.02, DECK + 0.1, z1 + 0.03], [-w - 0.05, DECK + 1.6, z1 + 0.03]], 'steel');
  b.light([0, DECK + 0.8, z0 + 0.8], { color: '#ff8a3c', intensity: 7, range: 4, when: 'always' });
}

/** Section of a curved roof: flat below, arched above. */
const arc = (half: number, rise: number, n: number): Vec2[] => [[half, -0.05], ...Array.from({ length: n + 1 }, (_, i): Vec2 => {
  const a = (i / n) * Math.PI;
  return [Math.cos(a) * half, Math.sin(a) * rise];
}), [-half, -0.05]];

function tender(b: B, o: SteamOptions): void {
  const { black = '#1d1e20', red = '#a3221c' } = o, L = 6.7;
  for (const z of [-1.9, 1.9]) b.at(0, 0, z, (g) => bogie(g, { kind: 'freight', base: 1.7, r: 0.46, paint: red }));
  dip(b, red).box(2.7, 0.3, L, { y: 1.0 });
  dip(b, black).box(2.86, 1.35, L - 0.7, { y: 1.3, z: 0.3, bevel: b.detail ? 0.05 : 0 });
  b.collideBox(2.86, 1.35, L - 0.7, { y: 1.3, z: 0.3 }).collideBox(2.7, 0.3, L, { y: 1.2 });
  if (b.lod === 2) return;
  // Coal bunker with flared boards and a heap of coal.
  for (const s of [1, -1]) b.at({ x: s * 1.25, y: 2.62, z: -0.5, rz: -s * 0.25 }, (q) => q.box(0.04, 0.5, 4.2));
  b.at({ y: 2.62, z: 1.6 }, (q) => q.box(2.5, 0.46, 0.04));
  dip(b, '#131314');
  for (let i = 0; i < (b.detail ? 130 : 14); i++) {
    const x = b.random(-1.05, 1.05), z = b.random(-2.5, 1.45), k = b.detail ? 1 : 2.6;
    b.at({ x, y: 2.78 + 0.42 * (1 - (x / 1.3) ** 2) * (0.6 + 0.4 * Math.sin(z * 1.4 + 1)), z, rx: b.random(-1, 1), ry: b.random(0, 3), rz: b.random(-1, 1) }, (c) => c.box(b.random(0.16, 0.34) * k, b.random(0.12, 0.24), b.random(0.16, 0.3) * k));
  }
  b.box(2.4, 0.3, 4.1, { y: 2.62, z: -0.5 });
  if (!b.detail) return;
  b.at({ z: L / 2, ry: Math.PI }, (r) => {
    dip(r, red).box(2.75, 0.46, 0.1, { y: 0.84 });
    buffers(r, { y: 1.05 });
    r.at(0, 0, -0.06, (c) => coupler(c, 'hook', { y: 1.02 }));
    r.mirrorX((s) => s.at({ x: 0.95, y: 1.75, z: 0.03 }, (l) => roundLamp(l, 0.11, { lit: 'taillight', bezel: 'metal-painted' })));
    r.mat('steel');
    for (let i = 0; i < 6; i++) r.box(0.4, 0.02, 0.05, { x: -0.8, y: 1.3 + i * 0.24, z: 0.0 });
  });
  dip(b, '#26272a').cylinder(0.3, 0.12, { y: 2.65, z: 2.7, segments: 18 });
  b.mirrorX((s) => {
    dip(s, '#6e6a61').box(0.012, 0.02, L - 1.1, { x: 1.436, y: 1.55, z: 0.3 }).box(0.012, 0.02, L - 1.1, { x: 1.436, y: 2.4, z: 0.3 });
  });
}

const COACH = { L: 13.2, floor: 1.2, balcony: 0.95 } as const;

/** Wooden carriage of the 1900s with a balcony at each end, benches and brass lamps inside. */
export function oldCarriage(o: OldCarriageOptions = {}): CarKind {
  return { kind: `carriage ${o.grade ?? 3}`, length: COACH.L + 1.1, pivots: [-4.2, 4.2], draw: (b, names) => carriage(b, names, o) };
}

function carriage(b: B, names: Names, o: OldCarriageOptions): void {
  const { body = 'wood-dark#7a4526', line = '#d2a54a', roof = '#8d8f8c', number = '1240', seats = 'wood', grade = 3 } = o, { L, floor, balcony } = COACH;
  const inner = L - 2 * balcony, h = inner / 2, n = 8, step = (inner - 0.6) / n;
  const shell = new RailShell({ length: inner, profile: [[1.36, 1.0], [1.42, 1.5, 0.8], [1.43, 3.12]] }, b.lod), windows: Hole[] = Array.from({ length: n }, (_, i) => ({ u: [-h + 0.3 + i * step + 0.13, -h + 0.3 + (i + 1) * step - 0.13], y: [2.02, 2.86], round: 0.08, glass: 'glass#8a9a98' }));
  const zones: Zone[] = [{ u: [-h, h], y: [1.92, 1.95], paint: line }, { u: [-h, h], y: [2.93, 2.96], paint: line }, { u: [-h, h], y: [1.1, 1.13], paint: line }];
  for (const side of [1, -1] as Side[]) {
    sheet(b, shell, side, { u: [-h, h], y: [1.0, 3.12], paint: body, zones: b.lod === 2 ? [] : zones, holes: b.lod === 2 ? [{ u: [-h + 0.4, h - 0.4], y: [2.02, 2.86] }] : windows, thick: 0.06, edge: 'wood-dark#5a321b', blind: FAR_GLASS });
    if (b.detail) sheet(b, shell, side, { u: [-h, h], y: [floor, 3.12], paint: 'wood-light#a9703c', holes: windows.map((w) => ({ ...w, glass: null })), inset: 0.06, inside: true });
    // Upright mouldings between the windows.
    if (b.detail) dip(b, body).repeat(n + 1, [0, 0, step], (m) => m.box(0.02, 2.05, 0.05, { x: side * 1.435, y: 1.05, z: -h + 0.3 }));
    b.collideBox(0.1, 2, inner, { x: side * 1.38, y: floor });
  }
  dip(b, roof).at({ y: 3.12, z: L / 2 + 0.06 }, (r) => r.at({ rx: -Math.PI / 2 }, (q) => q.extrude(arc(1.52, 0.56, b.lod === 0 ? 14 : b.lod === 1 ? 6 : 3), L + 0.12)));
  b.mat('metal-painted', '#2a2826').box(2.6, 0.2, L, { y: 0.9 });
  b.collideBox(2.8, 0.25, L, { y: floor - 0.25 }).collideBox(2.9, 0.2, L, { y: 3.1 });
  for (const e of [1, -1]) for (const s of [1, -1]) b.collideBox(1.05, 2, 0.08, { x: s * 0.9, y: floor, z: e * h }).collideBox(0.05, 1, balcony - 0.1, { x: s * 1.34, y: floor, z: e * (h + balcony * 0.9) });
  for (const z of [-4.2, 4.2]) b.at(0, 0, z, (g) => bogie(g, { kind: 'freight', base: 2.1, r: 0.46 }));
  if (seats === 'wood' || seats === 'cloth') for (let i = 0; i < n; i++) for (const s of [1, -1]) b.at({ x: s * 0.84, y: floor, z: -h + 0.3 + (i + 0.5) * step + (i % 2 ? 0.18 : -0.18), ry: i % 2 ? 0 : Math.PI }, (r) => seatRow(r, names, { style: seats, count: 2, pitch: 0.5, paint: seats === 'wood' ? 'wood-light#b8803f' : 'wood-dark', pad: 'fabric#7a1f24' }));
  if (b.lod === 2) return;
  torpedoVents(b, [-4.8, -2.4, 0, 2.4, 4.8], 3.64, '#6c6e6c');
  for (const [z, dir] of [[-h, -1], [h, 1]] as const) endWall(b, shell, z, dir, body, { gap: { w: 0.78, y: [floor, floor + 1.92] }, from: 1.0, inside: 'wood-light#a9703c', thick: 0.06 });
  b.mat('wood-deck', '#6d5a45').box(2.7, 0.06, L, { y: floor - 0.06 });
  if (!b.detail) return;
  litCeiling(b, { y: 3.05, w: 2.72, from: -h, to: h, paint: 'wood-painted#e6dcc4', light: 'spots' });
  saloonLights(b, 2.75, -h, h, { step: 5.5, color: '#ffd79c', intensity: 9 });
  for (const s of [1, -1]) {
    b.at({ x: s * 1.45, y: 1.36, z: 0, ry: (-s * Math.PI) / 2 }, (t) => dip(t, line).text(number, 0.2, { x: 0, depth: 0.008, weight: 0.2 }).text('I'.repeat(grade), 0.2, { x: h - 0.5, depth: 0.008, weight: 0.2 }));
    handrail(b, [[s * 1.05, 2.72, -h + 0.2], [s * 1.05, 2.72, h - 0.2]], 'brass', 0.014);
    if (b.detail) for (let i = 0; i < 9; i++) b.mat('brass').box(0.3, 0.012, 0.014, { x: s * 1.2, y: 2.71, z: -h + 0.3 + i * (inner - 0.6) / 8 });
  }
  for (const e of [1, -1]) b.at({ ry: e > 0 ? Math.PI : 0 }, (q) => {
    // Balcony: iron rail, gate in the middle, steps at both sides.
    const z = -L / 2 + 0.06;
    q.mat('iron-black').mirrorX((s) => {
      s.balustrade([[1.34, floor, z], [0.42, floor, z]], { h: 0.98, step: 0.11, post: 1 });
      s.mat('iron-black').box(0.05, 3.12 - floor, 0.05, { x: 1.36, y: floor, z: z + 0.02 });
      for (let i = 0; i < 3; i++) s.mat('wood-dark').box(0.34, 0.04, balcony - 0.25, { x: 1.24, y: 0.35 + i * 0.28, z: -h - balcony / 2 + 0.02 });
      s.mat('brass').tube([[1.4, 1.3, -h - 0.05], [1.47, 1.36, -h - 0.05], [1.47, 2.3, -h - 0.05], [1.4, 2.36, -h - 0.05]], 0.014, { segments: 6, elbow: 0.04 });
    });
    q.at({ z: -L / 2 }, (c) => {
      buffers(c, { y: 1.02 });
      coupler(c, 'hook', { y: 1.0 });
    });
    names.mark(q, 'stand', [0.6, floor, -h - balcony / 2], Math.PI / 2);
  });
}
