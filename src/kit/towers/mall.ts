import type { ModelBuilderApi, Vec2, Vec3 } from '@contracts';
import { FACADES, skin, type FacadeSpec, type Floor } from './facades.ts';
import { glassDome, glassRoof } from './glass-roofs.ts';
import { revolvingDoor } from './lobby.ts';
import { rectPlan } from './plans.ts';
import { roofPlant } from './roof.ts';
import { belt, patch, rear, Sheet, Shell, windows } from './shell.ts';

export interface MallSpec {
  w?: number;
  d?: number;
  h?: number;
  name?: string;
  /** Colour of the letters and light lines. */
  light?: string;
  /** Wall panels, from wide to narrow use. */
  colors?: readonly [string, string, string];
  /** Invented shop names on the front. */
  shops?: readonly string[];
  /** Outline where streets cut the box: clockwise on the map as `rectPlan`, the front (-d / 2) first. */
  plan?: readonly Vec2[];
}

const SHOPS = ['PERA MODA', 'ÇINARLI KAHVE', 'MARTI SPOR', 'NOKTA KİTAP', 'LOKUM & ŞEKER', 'YILDIZ OPTİK'];

/** Shopping mall: panelled box with shop windows, glazed atrium entrance with big letters, media wall, glass roof along its street, roof plant and delivery yard at the back. */
export function shoppingMall(b: ModelBuilderApi, o: MallSpec = {}): void {
  const { w = 120, d = 76, h = 21, name = 'ÇINAR PARK', light = '#ffffff', colors = ['#cfc8ba', '#8d5a3c', '#5c6468'], shops = SHOPS } = o;
  const plan = o.plan ?? rectPlan(w, d), shell = new Shell(() => plan, 0), low = 5.5, gate = Math.min(34, w * 0.3), [front] = shell.faces, z = -d / 2;
  const show: FacadeSpec = { ...FACADES.unitised, pane: 3, sill: 0.3, uprights: { every: 1, w: 0.1, d: 0.1, mat: 'metal-painted', tint: '#3a4248' }, rooms: [1, 2], night: 0.4 };
  const panel: FacadeSpec = { ...FACADES.blank, closed: { mat: 'metal-painted', tint: colors[0] } };
  skin(b, shell, [{ y0: low, y1: h }], panel);
  // Shop windows on the front and both sides, always lit; the back is closed.
  const glass = new Sheet(), bars = new Sheet();
  for (const f of shell.faces.filter((q) => Math.cos(q.heading) > -0.5)) {
    windows(glass, shell, f, b.detail ? 9 : 6, 0.35, low - 0.95, 0.02);
    if (b.lod < 2) for (let s = 0; s <= f.length + 0.01; s += f.length / Math.round(f.length / 3)) belt(bars, shell, f, 0, low, 0.12, { from: Math.max(0, Math.min(s, f.length) - 0.06), to: Math.min(f.length, s + 0.06) });
    belt(bars, shell, f, low - 0.95, 0.95, 0.6);
    belt(bars, shell, f, 0, 0.35, 0.12);
  }
  b.mat(b.lod === 0 ? 'glass' : 'window', b.lod === 0 ? '#a9c6cc' : '#5d737c');
  glass.draw(b);
  if (b.detail) displays(b, shell, low - 1);
  b.mat('metal-painted', colors[2]);
  bars.draw(b);
  skin(b, shell, [{ y0: 0, y1: low }], { ...panel, closed: { mat: 'metal-painted', tint: colors[2] } }, shell.faces.filter((q) => Math.cos(q.heading) < -0.5));

  // Wall panels in three depths break up the long box.
  const [wide, slim] = [new Sheet(), new Sheet()];
  for (const f of shell.faces) for (let s = 0, i = 0; s < f.length - 4; i++) {
    const long = b.random(5, 13), next = Math.min(f.length, s + long);
    const free = f !== front || next < f.length / 2 - gate / 2 || s > f.length / 2 + gate / 2;
    if (i % 2 && free) belt(i % 4 === 1 ? wide : slim, shell, f, low + (i % 4 === 1 ? 0.4 : 2.2), h - low - (i % 4 === 1 ? 2.4 : 3.2), i % 4 === 1 ? 0.7 : 0.4, { from: s, to: next, thin: b.lod === 2 });
    s = next;
  }
  b.mat('travertine', colors[0]);
  wide.draw(b);
  b.mat('wood-light', colors[1]);
  slim.draw(b);
  if (b.detail) for (const f of shell.faces) for (let y = low + 2; y < h - 1; y += 2) belt(bars, shell, f, y, 0.05, 0.03);
  const edge = new Sheet();
  for (const f of shell.faces) {
    belt(edge, shell, f, h, 1.3, 0.2, { inner: -0.3 });
    rear(edge, shell, f, h, () => h + 1.3, -0.3);
  }
  b.mat('metal-painted', colors[2]);
  bars.draw(b);
  edge.draw(b);
  b.mat('roof-felt').polygon(shell.ring(h).map(([x, pz]): Vec3 => [x, h, pz]));

  b.at(0, 0, z, () => atriumEntrance(b, { w: gate, h: h + 4, name, light }));
  b.mat('metal-painted', colors[2]);
  for (const x of [-7.5, 7.5]) b.box(0.4, 1.3, d - 22, { x, y: h, z: 4 });
  for (const pz of [15 - d / 2, d / 2 - 7]) b.box(15, 1.3, 0.4, { y: h, z: pz });
  b.at(0, h + 1.2, 4, () => glassRoof(b, { w: 15, l: d - 22 }));
  for (const x of [-1, 1]) {
    b.at(x * w * 0.3, h, 2, () => glassDome(b, { r: 8 }));
    roofPlant(b, rectPlan(22, 18).map(([px, pz]): Vec2 => [px + x * w * 0.36, pz + d * (o.plan ? 0.1 : 0.33)]), h);
  }
  // A cut outline collides as itself, a box as three blocks that leave the atrium free.
  if (o.plan) b.solid(() => void b.extrude([...plan], h));
  else b.collideBox((w - gate) / 2, h, d, { x: (w + gate) / 4 }).collideBox((w - gate) / 2, h, d, { x: -(w + gate) / 4 }).collideBox(gate, h, d - 9, { z: 4.5 });
  if (b.lod === 2) return;

  const each = (w - gate) / 2 / Math.ceil(shops.length / 2);
  shops.forEach((text, i) => {
    const right = i % 2 === 0, k = Math.floor(i / 2) + 0.5, x = (right ? 1 : -1) * (gate / 2 + k * each);
    b.sign(text, Math.min(each - 2, 9), 0.72, { x, y: low - 0.84, z: z - 0.63, background: ['#1c1c1e', '#7a1f2b', '#14423d', '#e9e4d6', '#22315c', '#b5651d'][i % 6], color: i % 6 === 3 ? '#1c1c1e' : '#ffffff', glow: 0.9 });
  });
  mediaWall(b, { x: -(gate / 2 + (w - gate) / 4), y: low + 3, z: z - 0.8, w: 14, h: 8 });
  // Delivery yard.
  b.at({ x: w * (o.plan ? 0.1 : 0.25), z: d / 2, ry: Math.PI }, () => {
    b.mat('metal-painted', '#c8a13a').box(22, 0.5, 4, { y: 5, z: -2 }).mat('concrete').box(22, 1.1, 1.6, { z: -0.8 }).collideBox(22, 1.1, 1.6, { z: -0.8 });
    b.repeat(5, [4.2, 0, 0], () => b.door(3.2, 3.4, { x: -8.4, y: 1.1, z: -0.02, style: 'roller' }).mat('rubber').box(0.35, 0.6, 0.3, { x: -10.1, y: 0.7, z: -1.7 }));
    b.anchor('delivery', [0, 0, -8]);
  });
}

/** Lit shop windows two metres deep behind the glass of the front and the sides: back walls in changing colours, stands, dummies and lamps. */
function displays(b: ModelBuilderApi, shell: Shell, h: number): void {
  const colors = ['#e9e2d3', '#b5563f', '#2f4a57', '#d8c7a2', '#5a3f35', '#dfe6e4'], walls = colors.map(() => new Sheet()), lamps = new Sheet(), floor = new Sheet();
  const dummies: Array<{ x: number; y: number; z: number; ry: number }> = [], stands: Array<{ x: number; y: number; z: number; ry: number }> = [];
  for (const f of shell.faces.filter((q) => Math.cos(q.heading) > -0.5)) {
    belt(floor, shell, f, 0, 0.34, -0.02, { inner: -2 });
    belt(floor, shell, f, h, 0.2, -0.02, { inner: -2 });
    const n = Math.round(f.length / 9);
    for (let i = 0; i < n; i++) {
      const [s0, s1] = [(i / n) * f.length, ((i + 1) / n) * f.length];
      patch(walls[Math.floor(b.random(0, colors.length))]!, shell, f, s0, s1, 0.3, h, -2, [s0, 0, s1, h]);
      belt(floor, shell, f, 0.3, h - 0.3, -0.1, { from: s1 - 0.1, to: s1, inner: -2 });
      patch(lamps, shell, f, s0 + 0.4, s1 - 0.4, h - 0.18, h - 0.06, -0.5, [0, 0, 1, 1]);
      for (let s = s0 + 1.2; s < s1 - 0.8; s += b.random(1.1, 2)) {
        const p = shell.point(f, s, 0.34, b.random(-1.3, -0.8));
        (b.random() < 0.6 ? dummies : stands).push({ x: p[0], y: 0.34, z: p[2], ry: f.heading + b.random(-0.5, 0.5) });
      }
    }
  }
  walls.forEach((s, i) => {
    b.mat('glass-lit', colors[i]);
    s.draw(b);
  });
  b.mat('stucco-white');
  floor.draw(b);
  b.mat('lamp', '#fff2da');
  lamps.draw(b);
  b.instances(dummies, () => b.mat('fabric', '#3d4a63').cylinder(0.13, 0.85, { top: 0.17, segments: 7, caps: false }).mat('fabric', '#d9d2c4').cylinder(0.17, 0.62, { y: 0.85, top: 0.2, segments: 7 }).mat('plastic').sphere(0.11, { y: 1.6, segments: 6 }));
  b.instances(stands, () => b.mat('white').box(0.7, 0.8, 0.5).mat('leather').box(0.35, 0.28, 0.16, { y: 0.8 }));
}

/** Bright advertising screen in a dark frame, looking to -Z. */
export function mediaWall(b: ModelBuilderApi, o: { x?: number; y?: number; z?: number; w?: number; h?: number; text?: string } = {}): void {
  const { x = 0, y = 4, z = 0, w = 10, h = 6, text = 'BÜYÜK\nBAHAR\nİNDİRİMİ' } = o;
  b.mat('black').box(w + 0.6, h + 0.6, 0.4, { x, y: y - 0.3, z: z + 0.1 });
  b.sign(text, w, h, { x, y, z: z - 0.12, background: '#d8246c', color: '#fff6d8', font: 'display', glow: 1 });
}

export interface AtriumSpec {
  w?: number;
  h?: number;
  /** How far the glass front stands out. */
  d?: number;
  name?: string;
  light?: string;
}

/** Tall curved glass front with doors, slim masts, a canopy with lamps and the name in light letters; the building is at z = 0. */
export function atriumEntrance(b: ModelBuilderApi, o: AtriumSpec = {}): void {
  const { w = 28, h = 22, d = 6, name = 'ÇINAR PARK', light = '#ffffff' } = o, n = [14, 8, 4][b.lod]!;
  const bow = Array.from({ length: n + 1 }, (_, i): Vec2 => {
    const t = i / n - 0.5;
    return [-t * w, -d * (1 - (2 * t) ** 2 * 0.75)];
  });
  const at = (i: number, y: number, out = 0): Vec3 => [bow[i]![0], y, bow[i]![1] - out], open = (i: number): boolean => Math.abs(i + 0.5 - n / 2) < 1.2;
  b.mat(b.lod === 0 ? 'glass' : 'window', b.lod === 0 ? '#a9c6cc' : '#7d969e');
  const rows = [6, 4, 1][b.lod]!;
  for (let i = 0; i < n; i++) for (let r = 0; r < rows; r++) {
    const y0 = b.detail && r === 0 && open(i) ? 3.4 : (h * r) / rows, y1 = (h * (r + 1)) / rows;
    b.quad(at(i, y0), at(i + 1, y0), at(i + 1, y1), at(i, y1));
  }
  for (const side of [0, n]) {
    const x = bow[side]![0], s = Math.sign(x);
    b.mat('metal-painted', '#e4e7e7').box(0.9, h + 1.2, d * 0.25 + 1.4, { x: x + s * 0.45, z: -d * 0.12 - 0.5 });
  }
  const lidOf = (y: number, thick: number, out: number): void => {
    b.extrude([...bow.map(([x, z]): Vec2 => [x, z - out]), [-w / 2, 0], [w / 2, 0]], thick, { y });
  };
  b.mat('metal-painted', '#e4e7e7');
  lidOf(h, 0.7, 0.9);
  if (b.lod < 2) {
    for (let i = 1; i < n; i++) b.tube([at(i, 0, -0.35), at(i, h, -0.35)], 0.14, { segments: 6 });
    for (let r = 1; r < rows; r++) b.tube(bow.map((_, i) => at(i, (h * r) / rows, -0.1)), 0.06, { segments: 4 });
    // Canopy over the doors.
    b.at(0, 4.3, -d, () => b.mat('metal-painted', '#5c6468').box(w * 0.5, 0.35, 4.4, { z: -1.6, bevel: 0.05 }).mat('lamp', '#fff0d2').repeat(6, [w * 0.08, 0, 0], () => b.box(0.3, 0.03, 2.4, { x: -w * 0.2, y: -0.02, z: -1.9 })));
  }
  if (b.detail) {
    b.mat('granite', '#c2bdb3').polygon([...bow.map(([x, z]): Vec3 => [x, 0.03, z]), [-w / 2, 0.03, 0], [w / 2, 0.03, 0]]);
    b.mat('stucco-white').box(w, h, 0.1, { z: -0.05 });
    // Galleries with lit shops seen through the front.
    const shops = Math.floor(w / 5), tints = ['#ffe2b0', '#ffd08c', '#f4ead8', '#ffb98a', '#d9e8f2'];
    for (let y = 0.1; y < h - 3; y += 5) for (let i = 0; i < shops; i++) b.mat('glass-lit', tints[Math.floor(b.random(0, 5))]).box(w / shops - 0.7, 3.1, 0.06, { x: ((i + 0.5) / shops - 0.5) * w, y: y + 0.4, z: -0.12, skip: 'k' });
    for (let y = 5; y < h - 3; y += 5) b.mat('stucco-white').box(w - 1, 0.5, 2.2, { y, z: -1.1 }).mat('lamp', '#ffe9c4').box(w - 1, 0.1, 0.05, { y: y + 0.1, z: -2.23 }).mat('glass', '#a9c6cc').box(w - 1, 1.1, 0.04, { y: y + 0.5, z: -2.1 });
    for (const x of [-1.6, 1.6]) b.at(x, 0, -d + 0.05, () => revolvingDoor(b, { r: 1.3, h: 2.8 }));
    b.light([0, 6, -d / 2], { color: '#ffe2b6', intensity: 420, range: 26, when: 'night' }).light([0, 3.8, -d - 2], { color: '#ffecd0', intensity: 220, range: 18, when: 'night' });
  }
  if (b.lod < 2) b.at(0, h + 2.3, -d * 0.8, () => b.mat('steel').box(name.length * 2.3, 0.15, 0.2, { y: -0.12, z: 0.1 }).repeat(5, [name.length * 0.5, 0, 0], () => b.box(0.12, 1.7, 0.12, { x: -name.length, y: -1.7, z: 0.1 })).mat('lamp', light).text(name, 3, { depth: 0.4 }));
  b.collideBox(w * 0.42, 5, 0.4, { x: w * 0.29, z: -d * 0.62 }).collideBox(w * 0.42, 5, 0.4, { x: -w * 0.29, z: -d * 0.62 }).anchor('door.main', [0, 0, -d - 3]);
}

/** Storeys for a plain stack, bottom at `y`. */
export const storeys = (n: number, h: number, y = 0): Floor[] => Array.from({ length: n }, (_, i) => ({ y0: y + i * h, y1: y + (i + 1) * h }));
