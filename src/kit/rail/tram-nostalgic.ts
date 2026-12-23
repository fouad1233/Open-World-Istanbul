import type { ModelBuilderApi, Vec2 } from '@contracts';
import { driverPlace, tramController } from './cab.ts';
import { FAR_GLASS } from './car.ts';
import { roundLamp } from './lamps.ts';
import type { Names } from './names.ts';
import { dip, type Paint } from './paint.ts';
import { diamondPantograph, torpedoVents, trolleyPole } from './roof.ts';
import { axleGuard, footboard, wheelset } from './running-gear.ts';
import { handrail, handStraps, saloonLights, seatRow } from './saloon.ts';
import { couple, type CarKind, type RailSet } from './set.ts';
import { sheet, type Hole, type Zone } from './sheet.ts';
import { RailShell, type Side } from './shell.ts';

type B = ModelBuilderApi;

export interface NostalgicTramOptions {
  number?: string;
  route?: string;
  red?: Paint;
  cream?: Paint;
  /** Panels painted with lines of this. */
  gold?: Paint;
  collector?: 'pantograph' | 'pole';
  /** A second car without a motor behind it. */
  trailer?: boolean;
}

export const NOSTALGIC_TRAM = { length: 8.7, width: 2.14, height: 3.3, floor: 0.92, platform: 0.7 } as const;

const { length: LONG, floor: FLOOR, platform: DECK } = NOSTALGIC_TRAM;
const NOSE = 0.95, END = LONG / 2, DOOR: Vec2 = [END - 1.62, END - 0.86], WALL_Z = END - 1.78, EAVE = 2.86, WHEEL_R = 0.4, BASE = 1.1;

/** Red-and-cream tram of İstiklal Avenue: two axles, wooden saloon, open platforms at both ends, crank and hand brake for the driver. */
export function nostalgicTram(o: NostalgicTramOptions = {}): RailSet {
  const motor: CarKind = { kind: 'motor', length: LONG + 0.5, pivots: [-BASE, BASE], draw: (b, names) => car(b, names, o, true) };
  const trailer: CarKind = { kind: 'trailer', length: LONG + 0.5, pivots: [-BASE, BASE], draw: (b, names) => car(b, names, { ...o, number: `${Number(o.number ?? 223) + 100}` }, false) };
  return couple(`nostalgic-tram ${o.number ?? ''} ${o.red ?? ''} ${o.trailer ? 'trailer' : ''}`, o.trailer ? [motor, trailer] : [motor]);
}

function car(b: B, names: Names, o: NostalgicTramOptions, motor: boolean): void {
  const { number = '223', route = 'TAKSİM - TÜNEL', red = 'paint', cream = '#ece3c8', gold = '#d3a63c' } = o;
  const shell = new RailShell({ length: LONG, profile: [[0.98, 0.52], [1.04, 1.0, 1.2], [1.05, 1.3, 2], [1.05, EAVE]], front: { depth: NOSE, power: 2.5 }, rear: { depth: NOSE, power: 2.5 } }, b.lod);
  const ends = ['front', 'rear'] as const, [u0, u1] = shell.range, z = WALL_Z - 0.08, n = 5, step = (2 * z) / n;
  const windows: Hole[] = Array.from({ length: n }, (_, i) => ({ u: [-z + i * step + 0.055, -z + (i + 1) * step - 0.055], y: [1.62, 2.52], round: 0.09, glass: 'glass#7f918f' }));
  const face = (x0: number, x1: number, end: 'front' | 'rear'): readonly [number, number] => (end === 'front' ? [x0 <= 0 ? u0 - 1 : shell.atX(x0, end), shell.atX(x1, end)] : [shell.atX(x1, end), x0 <= 0 ? u1 + 1 : shell.atX(x0, end)]);
  const panes: Hole[] = ends.flatMap((end): Hole[] => [{ u: face(0, 0.35, end), y: [1.62, 2.5], round: 0.05, glass: 'glass#7f918f' }, { u: face(0.42, 0.86, end), y: [1.62, 2.5], round: 0.05, glass: 'glass#7f918f' }]);
  const doors: Hole[] = [DOOR, [-DOOR[1], -DOOR[0]] as Vec2].map((u) => ({ u, y: [DECK - 0.01, 2.56], round: 0.06, glass: null }));
  const zones: Zone[] = [
    { u: [u0, u1], y: [1.54, EAVE], paint: cream }, { u: [u0, u1], y: [1.5, 1.545], paint: gold }, { u: [u0, u1], y: [2.62, 2.65], paint: gold }, { u: [u0, u1], y: [2.65, EAVE], paint: red },
    ...(b.lod === 0 ? windows.flatMap((w): Zone[] => [{ u: [w.u[0] + 0.02, w.u[1] - 0.02], y: [1.4, 1.415], paint: gold }, { u: [w.u[0] + 0.02, w.u[1] - 0.02], y: [0.72, 0.735], paint: gold }, { u: [w.u[0] + 0.02, w.u[0] + 0.035], y: [0.72, 1.415], paint: gold }, { u: [w.u[1] - 0.035, w.u[1] - 0.02], y: [0.72, 1.415], paint: gold }]) : []),
  ];
  for (const side of [1, -1] as Side[]) {
    if (b.lod === 2) {
      sheet(b, shell, side, { u: [u0, u1], y: [0.52, EAVE], paint: red, zones: [{ u: [u0, u1], y: [1.54, EAVE], paint: cream }], holes: [{ u: [-z, z], y: [1.62, 2.5] }], blind: FAR_GLASS });
      continue;
    }
    const holes = [...windows, ...panes, ...doors];
    // Far away the open platforms are simply dark.
    sheet(b, shell, side, { u: [u0, u1], y: [0.52, EAVE], paint: red, zones: b.lod === 1 ? [...zones, ...doors.map((d) => ({ u: d.u, y: d.y, paint: '#2a2420' }))] : zones, holes: b.lod === 1 ? [...windows, ...panes] : holes, thick: 0.055, edge: 'wood-dark#7b4a2a', blind: FAR_GLASS });
    if (b.lod === 0) sheet(b, shell, side, { u: [u0, u1], y: [DECK, EAVE], paint: 'wood-dark#8a5630', zones: [{ u: [-WALL_Z, WALL_Z], y: [0, 1.56], paint: 'wood-dark#6b3f22' }], holes: holes.map((h) => ({ ...h, glass: null })), inset: 0.055, inside: true });
  }
  roof(b, red, cream);
  underframe(b, names, shell, motor);
  saloon(b, names, z, step);
  for (const end of ends) b.at({ ry: end === 'front' ? 0 : Math.PI }, (p) => platform(p, names, end, { number, route, gold, red }, motor));
  if (motor) {
    driverPlace(b, [0.05, DECK, -END + 0.88], [0.05, DECK + 1.62, -END + 0.72]);
    b.at(0, 3.16, 0, (r) => (o.collector === 'pole' ? trolleyPole(r, { long: 4.2, up: 1.75 }) : diamondPantograph(r, { up: 1.55, w: 1.35 })));
  }
  if (b.detail) for (const side of [1, -1] as Side[]) shell.on(b, 0, 1.06, side, (m) => m.at({ z: -0.006 }, (t) => t.mat('brass', gold.startsWith('#') ? gold : undefined).text(number, 0.24, { depth: 0.004, weight: 0.2 })));
}

/** Arched roof that reaches over both platforms, with a gutter and ventilators. */
function roof(b: B, red: Paint, cream: Paint): void {
  const top = new RailShell({ length: LONG + 0.24, profile: [[1.1, EAVE - 0.05], [1.12, EAVE + 0.02], [1.08, EAVE + 0.06], [0.82, 3.06, 0.9], [0.4, 3.19, 1.2], [0, 3.22]], front: { depth: 1.05, power: 2.5, rake: [[2.9, 0], [3.1, 0.25], [3.22, 0.9]] }, rear: { depth: 1.05, power: 2.5, rake: [[2.9, 0], [3.1, 0.25], [3.22, 0.9]] } }, b.lod);
  for (const side of [1, -1] as Side[]) sheet(b, top, side, { u: top.range, y: [EAVE - 0.05, 3.22], paint: 'metal-painted#cfcabb', zones: [{ u: top.range, y: [0, EAVE + 0.05], paint: red }] });
  if (b.lod === 2) return;
  dip(b, cream).extrude(top.plan(EAVE, 0.02), 0.03, { y: EAVE - 0.07 });
  if (!b.detail) return;
  b.mat('wood-dark', '#a9753f');
  for (let i = 0; i < 12; i++) b.box(1.9, 0.02, 0.05, { y: EAVE - 0.09, z: -WALL_Z + 0.2 + i * ((2 * WALL_Z - 0.4) / 11), skip: 't' });
  torpedoVents(b, [-2.7, -1.5, 1.5, 2.7], 3.2);
}

function underframe(b: B, names: Names, shell: RailShell, motor: boolean): void {
  if (b.lod < 2) {
    b.mat('metal-painted', '#2c2b2a').extrude(shell.plan(0.6, 0.03), 0.06, { y: 0.52 });
    b.mat('wood-deck', '#7a6248').extrude(shell.plan(1, 0.05), 0.05, { y: DECK - 0.05 });
    b.mat('metal-painted', '#2c2b2a').mirrorX((s) => s.box(0.09, 0.14, 3.4, { x: 0.86, y: 0.42 }));
  }
  if (b.detail) {
    b.mat('wood-deck', '#8a6e50').box(1.98, 0.05, WALL_Z * 2, { y: FLOOR - 0.05 });
    if (motor) b.mat('metal-painted', '#3a3836').box(0.8, 0.36, 0.7, { y: 0.24, z: -BASE + 0.55 }).box(0.8, 0.36, 0.7, { y: 0.24, z: BASE - 0.55 });
  }
  b.collideBox(2.05, 0.2, LONG - 0.3, { y: DECK - 0.2 }).collideBox(2, 0.22, WALL_Z * 2, { y: FLOOR - 0.22 }).collideBox(2.1, 0.2, LONG, { y: EAVE });
  for (const s of [1, -1]) b.collideBox(0.08, 1.9, WALL_Z * 2, { x: s * 1.01, y: FLOOR });
  for (const [i, z] of [-BASE, BASE].entries()) b.at(0, 0, z, (a) => {
    wheelset(a, { r: WHEEL_R, gauge: 1, node: names.node(`axle.${i + 1}`), spokes: 8, paint: '#3b2320' });
    axleGuard(a, 1, { x: 0.78, r: WHEEL_R, top: 0.55 });
    axleGuard(a, -1, { x: 0.78, r: WHEEL_R, top: 0.55 });
  });
}

function saloon(b: B, names: Names, z: number, step: number): void {
  const door = 0.72;
  for (const dir of [1, -1]) {
    for (const s of [1, -1]) b.collideBox(1 - door / 2, 1.9, 0.06, { x: s * (door / 2 + (1 - door / 2) / 2), y: FLOOR, z: dir * WALL_Z });
    if (!b.detail) continue;
    b.at({ z: dir * WALL_Z, y: FLOOR - 0.24, ry: dir < 0 ? 0 : Math.PI }, (w) => {
      w.mat('wood-dark', '#7d4b29').wall(2, EAVE - FLOOR + 0.2, 0.05, [{ x: 1, y: 0.24, w: door, h: 1.62 }, { x: 0.33, y: 0.98, w: 0.4, h: 0.8 }, { x: 1.67, y: 0.98, w: 0.4, h: 0.8 }], { glass: 'glass', frame: 'wood-dark' });
      w.mat('wood-dark', '#7d4b29').box(2, 0.12, 0.05, { y: EAVE - FLOOR + 0.2, z: 0.025 });
      // The sliding door stands open against the wall.
      w.mat('brass').box(door + 0.6, 0.025, 0.03, { x: 0.3, y: 1.9, z: -0.02 });
    });
    b.mat('wood-deck', '#8a6e50').box(door, FLOOR - DECK, 0.28, { y: DECK, z: dir * (WALL_Z + 0.12) }).mat('brass').box(door, 0.012, 0.04, { y: FLOOR, z: dir * (WALL_Z + 0.24) });
  }
  for (let i = 0; i < 5; i++) {
    const at = -z + (i + 0.5) * step, back = i < 2 || i === 4 ? 0 : Math.PI;
    b.at({ x: -0.56, y: FLOOR, z: at, ry: back }, (s) => seatRow(s, names, { style: 'wood', paint: 'wood-light#c08b4e', count: 2, pitch: 0.42 }));
    b.at({ x: 0.72, y: FLOOR, z: at, ry: back }, (s) => seatRow(s, names, { style: 'wood', paint: 'wood-light#c08b4e', count: 1, pitch: 0.46 }));
  }
  if (!b.detail) return;
  for (const x of [-0.22, 0.42]) {
    handrail(b, [[x, EAVE - 0.09, -z + 0.15], [x, EAVE - 0.24, -z + 0.18], [x, EAVE - 0.24, z - 0.18], [x, EAVE - 0.09, z - 0.15]], 'brass', 0.013);
    handStraps(b, [x, EAVE - 0.25], -z + 0.3, z - 0.3, { step: 0.55, paint: 'wood-light#d9b27c' });
  }
  for (const at of [-1.6, 0, 1.6]) b.at(0.1, EAVE - 0.09, at, (l) => l.mat('brass').cylinder(0.09, 0.02, { y: -0.02, segments: 14 }).cylinder(0.012, 0.09, { y: -0.1 }).mat('glass-lit', '#ffe3ad').at({ y: -0.2 }, (g) => g.lathe([[0.03, 0], [0.085, 0.03], [0.1, 0.08], [0.05, 0.11]], { segments: 14 })));
  saloonLights(b, EAVE - 0.65, -z, z, { step: 2.6, color: '#ffd59a', intensity: 9 });
}

function platform(b: B, names: Names, end: 'front' | 'rear', o: { number: string; route: string; gold: Paint; red: Paint }, motor: boolean): void {
  // Waist-high front wall; the doorways stay open.
  b.collideBox(1.7, 1.1, 0.1, { y: DECK, z: -END + 0.12 });
  for (const s of [1, -1]) b.collideBox(0.1, 1.1, 0.5, { x: s * 0.94, y: DECK, z: -END + 0.55 });
  for (const s of [1, -1]) b.at({ x: s * 1.02, y: 0.36, z: -(DOOR[0] + DOOR[1]) / 2 }, (f) => footboard(f, [s * 0.06, 0, 0], 0.74, { depth: 0.24, drop: 0.2 }));
  for (const s of [1, -1]) names.mark(b, 'stand', [s * 0.62, DECK, -(DOOR[0] + DOOR[1]) / 2], (-s * Math.PI) / 2);
  if (b.lod === 2) return;
  if (motor) b.at(0, 1.12, -END - 0.03, (l) => roundLamp(l, 0.15, { depth: 0.1 }));
  b.mirrorX((s) => s.at({ x: 0.6, y: 0.86, z: -END + 0.1, ry: -0.3 }, (l) => roundLamp(l, 0.055, { lit: 'taillight', depth: 0.05 })));
  // Fender and lifeguard.
  b.mat('iron-black').box(1.5, 0.12, 0.08, { y: 0.44, z: -END + 0.05 });
  if (!b.detail) return;
  b.mat('wood-dark', '#6d5236');
  for (let i = 0; i < 6; i++) b.at({ x: (i - 2.5) * 0.27, y: 0.1, z: -END + 0.16, rx: 0.35 }, (s) => s.box(0.03, 0.36, 0.02));
  b.box(1.62, 0.05, 0.03, { y: 0.1, z: -END + 0.16 });
  b.mat('iron-black').tube([[0, 0.5, -END + 0.1], [0, 0.5, -END - 0.22]], 0.035).box(0.18, 0.13, 0.05, { y: 0.435, z: -END - 0.24, bevel: 0.015 });
  b.mirrorX((s) => {
    // Brass grips on both sides of the doorway, the folding gate pushed to one side.
    for (const z of [DOOR[0] + 0.03, DOOR[1] - 0.03]) s.mat('brass').tube([[1.05, 1.0, -z], [1.1, 1.05, -z], [1.1, 1.85, -z], [1.05, 1.9, -z]], 0.014, { segments: 7, elbow: 0.03 });
    s.mat('iron-black');
    for (let i = 0; i < 4; i++) s.box(0.012, 0.86, 0.02, { x: 0.97, y: DECK, z: -DOOR[0] - 0.04 - i * 0.035 });
  });
  b.at({ y: EAVE + 0.06, z: -END - 0.02 }, (r) => {
    r.mat('wood-painted', '#1b2b22').box(1.36, 0.25, 0.04, { bevel: 0.01 }).mat('iron-black').mirrorX((s) => s.box(0.03, 0.12, 0.3, { x: 0.5, z: 0.16 }));
    r.sign(o.route, 1.28, 0.19, { y: 0.03, z: -0.024, background: '#f3ecd6', color: '#17181a', glow: 0.5, font: 'serif' });
  });
  b.at({ y: 0.62, z: -END - 0.012 }, (t) => t.mat('brass', '#d3a63c').text(o.number, 0.18, { depth: 0.006, weight: 0.2 }));
  if (motor) {
    b.at({ x: -0.02, y: DECK, z: -END + 0.36 }, (c) => tramController(c, names, `crank.${end}`));
    b.mat('brass').at({ x: 0.62, y: EAVE - 0.16, z: -END + 0.55 }, (bell) => bell.dome(0.09, { rise: 0.07 }).cylinder(0.01, 0.12));
  }
  b.light([0, EAVE - 0.3, -END + 0.9], { color: '#ffd59a', intensity: 4, range: 4, when: 'night' });
  if (motor && end === 'front') b.light([0, 1.12, -END - 0.35], { color: '#ffe2b0', intensity: 110, range: 24, when: 'night', direction: [0, -0.12, -1], angle: 0.6 });
}
