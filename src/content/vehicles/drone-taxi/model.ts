/** Two-seat electric air taxi: an egg of a cabin with glass all round, four arms with a rotor above and below each tip, skids. */
import type { LoftSection, ModelBuilderApi, SeatDef, Vec2, Vec3 } from '@contracts';
import { hidden, strut } from '@kit/aircraft/index.ts';

const SEAT = 0.82;
export const SEATS: readonly SeatDef[] = ([[0.32, 'r'], [-0.32, 'l']] as const).map(([x, side], i): SeatDef => ({
  id: i ? 'passenger.1' : 'driver', role: i ? 'passenger' : 'driver', position: [x, SEAT, 0.05], entry: [x > 0 ? 1.5 : -1.5, 0, -0.05], door: `door.${side}`, pose: i ? 'sit-ride' : 'sit-drive',
}));

/** Lengthwise lines of the cabin: z, half width, belly, height of the widest place, roof. */
const LINES: ReadonlyArray<readonly [number, number, number, number, number]> = [
  [-1.6, 0.06, 0.82, 0.88, 0.95], [-1.45, 0.38, 0.62, 0.86, 1.18], [-1.15, 0.6, 0.5, 0.9, 1.47], [-0.75, 0.73, 0.45, 0.92, 1.68], [-0.25, 0.78, 0.43, 0.95, 1.8],
  [0.3, 0.77, 0.44, 0.95, 1.8], [0.72, 0.7, 0.48, 0.97, 1.7], [1.1, 0.53, 0.58, 1.0, 1.48], [1.42, 0.3, 0.74, 1.02, 1.24], [1.58, 0.06, 0.93, 1.02, 1.1],
];
const AROUND = 14;
/** Right half of one section, from the middle of the belly to the middle of the roof. */
function half([, w, lo, mid, hi]: (typeof LINES)[number]): Vec2[] {
  return Array.from({ length: AROUND + 1 }, (_, i): Vec2 => {
    const a = (i / AROUND) * Math.PI - Math.PI / 2, c = Math.cos(a), s = Math.sin(a);
    const x = i === 0 || i === AROUND ? 0 : Math.abs(c) ** 0.72 * w;
    return [x, mid + Math.sign(s) * Math.abs(s) ** 0.8 * (s < 0 ? mid - lo : hi - mid)];
  });
}
/** First outline corner of the glass; below it the shell is painted. */
const BELT = 7;
/** Sections and corners a door takes out of the shell. */
const DOOR = { from: 2, to: 5, low: 4, high: 12 };
const inDoor = (band: number, section: number): boolean => section >= DOOR.from && section < DOOR.to && band >= DOOR.low && band < DOOR.high;

const material = (band: number, section: number, paint: string): readonly [string, string?] => {
  if (band >= BELT && section < 6) return band === AROUND - 1 && section >= 3 ? ['metal-painted', '#f1f2ee'] : ['glass', '#8fc4d6'];
  if (band === BELT - 1) return ['metal-painted', '#20242b'];
  return band < 3 ? ['metal-painted', '#f1f2ee'] : ['paint', paint];
};

/** The shell between some sections and corners, one material at a time. `side` 1 right, -1 left. */
function shell(b: ModelBuilderApi, paint: string, side: 1 | -1, from: number, to: number, low: number, high: number, keep: (band: number, section: number) => boolean): void {
  for (let s = from; s < to; s++) for (let k = low; k < high; k++) {
    if (!keep(k, s)) continue;
    const [name, colour] = material(k, s, paint);
    const sections: LoftSection[] = [s, s + 1].map((i) => {
      const pts = half(LINES[i]!).slice(k, k + 2).map(([x, y]): Vec2 => [x * side, y]);
      return { z: LINES[i]![0], outline: side > 0 ? pts : pts.reverse() };
    });
    b.mat(name, colour).loft(sections, { closed: false, smooth: true });
  }
}

function cabin(b: ModelBuilderApi, paint: string): void {
  if (b.lod === 2) {
    const far = (section: number): LoftSection => {
      const h = half(LINES[section]!), right = [h[0]!, h[4]!, h[7]!, h[11]!, h[14]!];
      return { z: LINES[section]![0], outline: [...right, ...right.slice(1, -1).reverse().map(([x, y]): Vec2 => [-x, y])] };
    };
    b.mat('paint', paint).loft([0, 2, 5, 9].map(far), { capStart: true, capEnd: true });
    return;
  }
  const doors = b.detail;
  for (const side of [1, -1] as const) {
    shell(b, paint, side, 0, LINES.length - 1, 0, AROUND, (k, s) => !(doors && inDoor(k, s)));
    if (!doors) continue;
    const name = side > 0 ? 'door.r' : 'door.l', hinge: Vec3 = [side * 0.73, 0.9, -0.75];
    b.node(name, hinge, (c) => c.at(-hinge[0], -hinge[1], -hinge[2], (d) => {
      shell(d, paint, side, DOOR.from, DOOR.to, DOOR.low, DOOR.high, () => true);
      d.mat('chrome').box(0.025, 0.03, 0.14, { x: side * 0.775, y: 0.9, z: 0.12 });
      d.at({ x: side * 0.79, y: 0.74, z: -0.05, ry: (-side * Math.PI) / 2 }, (e) => e.sign('VIZZ HAVA TAKSİ', 0.82, 0.13, { background: '#f4f2ea', color: '#14181f', glow: 0 }));
    }));
  }
}

function interior(b: ModelBuilderApi): void {
  if (!b.detail) return;
  b.mat('rubber', '#3a3e46').box(1.16, 0.03, 1.7, { y: 0.56, z: -0.1 });
  b.mat('fabric', '#2c3440').box(1.2, 0.7, 0.08, { y: 0.56, z: 0.62, bevel: 0.03 });
  for (const { position: [x, y, z] } of SEATS) {
    b.mat('leather', '#e9e3d3').box(0.46, 0.14, 0.46, { x, y: y - 0.13, z, round: 0.055 }).box(0.44, 0.62, 0.12, { x, y: y - 0.04, z: z + 0.29, round: 0.055 }).box(0.24, 0.16, 0.09, { x, y: y + 0.55, z: z + 0.33, round: 0.04 });
    b.mat('metal-painted', '#8d949c').box(0.34, y - 0.69, 0.34, { x, y: 0.56, z });
  }
  // Nobody flies it: one wide screen for the route, one stick for emergencies.
  b.mat('plastic', '#23272e').box(0.86, 0.14, 0.22, { y: 0.9, z: -1.02, bevel: 0.04 }).box(0.16, 0.36, 0.14, { y: 0.56, z: -0.98 });
  b.at({ y: 1.09, z: -0.99, rx: -0.32 }, (c) => c.mat('plastic', '#15181d').box(0.6, 0.22, 0.02, { y: -0.11 }).mat('glass-lit', '#3fb8d8').box(0.54, 0.17, 0.006, { y: -0.085, z: 0.012 }));
  strut(b.mat('steel'), [0, 0.58, -0.45], [0, 0.94, -0.5], 0.018, 0.018);
  b.mat('rubber', '#15161a').sphere(0.04, { y: 0.95, z: -0.5, segments: 8 });
}

const TIPS: ReadonlyArray<readonly [number, number]> = [[2.15, -1.5], [-2.15, -1.5], [2.15, 1.55], [-2.15, 1.55]];
const HUB = 0.82, DISC = 0.8;

function arms(b: ModelBuilderApi, paint: string): void {
  const n = b.detail ? 10 : 5;
  for (const [x, z] of TIPS) {
    strut(b.mat('carbon'), [Math.sign(x) * 0.4, 0.66, z * 0.36], [x, HUB, z], 0.15, 0.09, { segments: n });
    b.mat('paint', paint).cylinder(0.14, 0.2, { x, y: HUB - 0.1, z, segments: n + 2 });
  }
}

function rotors(b: ModelBuilderApi): void {
  if (b.lod === 2) return;
  const blades = (c: ModelBuilderApi): void => {
    for (const [y, ry] of [[0.17, 0.5], [-0.17, 2.07]] as const) {
      c.mat('metal-painted', '#2a2e35').cylinder(0.055, 0.1, { y: y - 0.05, segments: 10 });
      for (const s of [0, Math.PI]) c.at({ y, ry: ry + s }, (d) => d.mat('carbon').box(DISC - 0.1, 0.012, 0.1, { x: DISC / 2, round: 0.005 }).mat('metal-painted', '#f2b705').box(0.1, 0.014, 0.102, { x: DISC - 0.02 }));
    }
  };
  TIPS.forEach(([x, z], i) => {
    if (b.detail) b.node(`rotor.main.${i + 1}`, [x, HUB, z], blades);
    else b.at(x, HUB, z, blades);
  });
  // One veil node holds all eight discs; it is drawn tiny until the rotors turn fast.
  const [ox, oz] = TIPS[0]!;
  hidden(b, 'rotor.main.1.blur', [ox, HUB, oz], (c) => {
    for (const [x, z] of TIPS) for (const y of [0.17, -0.17]) c.mat('glass', '#9aa3a8').cylinder(DISC, 0.004, { x: x - ox, y, z: z - oz, segments: 24 });
  });
}

function skids(b: ModelBuilderApi): void {
  const n = b.detail ? 8 : 4;
  b.mat('metal-painted', '#2a2e35');
  b.mirrorX((c) => {
    c.tube([[0.78, 0.2, -1.2], [0.78, 0.045, -0.98], [0.78, 0.045, 0.9], [0.78, 0.09, 1.04]], 0.045, { segments: n, elbow: 0.2 });
    for (const z of [-0.65, 0.6]) strut(c, [0.78, 0.05, z], [0.4, 0.6, z * 0.9], 0.04, 0.05, { segments: n });
  });
}

export function droneTaxi(b: ModelBuilderApi, livery?: string): void {
  const paint = livery === 'taxi' ? '#f2b705' : '#1f9bd1';
  cabin(b, paint);
  interior(b);
  arms(b, '#1f9bd1');
  rotors(b);
  skids(b);
  if (b.lod < 2) {
    b.mirrorX((c) => c.mat('headlight').box(0.2, 0.05, 0.04, { x: 0.22, y: 0.78, z: -1.5, round: 0.015 }));
    b.mat('taillight').box(0.5, 0.045, 0.03, { y: 1.04, z: 1.56 });
    // Finds its rider in the dark: a blue belt round the egg and a ring under each motor.
    b.mirrorX((c) => c.mat('led-blue').tube(LINES.slice(1, -1).map(([z, w, , mid]): Vec3 => [w + 0.012, mid - 0.04, z]), 0.014, { segments: 4 }));
    for (const [x, z] of TIPS) b.mat('led-blue').cylinder(0.1, 0.02, { x, y: HUB - 0.12, z, segments: 10 });
    b.light([0, 0.3, 0], { color: '#3a86ff', intensity: 9, range: 6 });
    b.mat('led-green').box(0.05, 0.03, 0.09, { x: 2.29, y: HUB - 0.015, z: -1.5 }).box(0.05, 0.03, 0.09, { x: 2.29, y: HUB - 0.015, z: 1.55 });
    b.mat('led-red').box(0.05, 0.03, 0.09, { x: -2.29, y: HUB - 0.015, z: -1.5 }).box(0.05, 0.03, 0.09, { x: -2.29, y: HUB - 0.015, z: 1.55 });
  }
  b.anchor('seat.driver', SEATS[0]!.position);
  b.collideBox(1.55, 1.35, 3.1, { y: 0.45 }).collideBox(1.65, 0.2, 2.0, { y: 0 });
  b.mirrorX((c) => c.collideBox(1.7, 0.45, 3.8, { x: 1.9, y: HUB - 0.22 }));
}
