import type { ModelBuilderApi, Vec3 } from '@contracts';
import { rectPlan } from './plans.ts';
import { belt, rear, Sheet, Shell } from './shell.ts';

export interface CarParkSpec {
  w?: number;
  d?: number;
  /** Decks above the ground; the highest is the open roof. */
  decks?: number;
  /** Height from deck to deck. */
  storey?: number;
  color?: string;
  /** Colour of the accents: level numbers, barrier, P sign. */
  accent?: string;
}

/** A marked bay on a deck; `ry` = heading of a car that has reversed out of it facing the lane. */
export interface ParkingBay {
  x: number;
  y: number;
  z: number;
  ry: number;
}

/** Multi-storey car park that can be driven: open decks on columns, spiral ramp at the right end (-X), barrier, lamps and marked bays. Returns the bays. */
export function carPark(b: ModelBuilderApi, o: CarParkSpec = {}): ParkingBay[] {
  const { w = 62, d = 34, decks = 4, storey = 3.1, color = '#c9c5bb', accent = '#1f6fb5' } = o, shell = new Shell(() => rectPlan(w, d), 0), slab = 0.32;
  const outer = 10, inner = 5, bays: ParkingBay[] = [], right = shell.faces.find((f) => Math.sin(f.heading) < -0.5)!;
  const gap = { from: right.length / 2 - 5, to: right.length / 2 + 5 };
  const walls = new Sheet();
  for (let k = 0; k <= decks; k++) {
    const y = k * storey;
    if (k > 0) {
      b.mat('concrete', color).box(w, slab, d, { y: y - slab, skip: b.lod === 2 ? 'b' : '' }).collideBox(w, slab, d, { y: y - slab });
      for (const f of shell.faces) for (const [from, to] of f === right ? [[0, gap.from], [gap.to, f.length]] as const : [[0, f.length]] as const) {
        belt(walls, shell, f, y - 0.35, 1.35, 0.14, { from, to, inner: -0.02, thin: b.lod === 2 });
        if (b.lod < 2 && from === 0 && to === f.length) rear(walls, shell, f, y, () => y + 1, -0.02);
      }
    }
    for (let row = 0; row < 4; row++) for (let i = 0; i < Math.floor((w - 12) / 2.6); i++) {
      const z = [-d / 2 + 2.8, -3, 3, d / 2 - 2.8][row]!;
      if (row < 1 && k === 0) continue;
      bays.push({ x: -w / 2 + 9 + i * 2.6, y, z, ry: row % 2 ? 0 : Math.PI });
    }
  }
  b.mat('concrete', color);
  walls.draw(b);
  if (b.lod > 0) b.mat('concrete-dark', '#3d3f40').box(w - 1, decks * storey - 0.4, d - 1, { skip: 'tb' });

  const top = decks * storey, columns: Array<{ x: number; z: number }> = [];
  for (let x = -w / 2 + 0.4; x <= w / 2; x += (w - 0.8) / Math.round(w / 7.8)) for (const z of [-d / 2 + 0.3, 0, d / 2 - 0.3]) columns.push({ x, z });
  if (b.lod < 2) b.mat('concrete', color).instances(columns, () => b.box(0.5, top - slab, 0.5, { skip: 'tb' }));
  for (const c of columns) b.collideBox(0.5, top, 0.5, c);
  for (let k = 1; k <= decks; k++) for (const [bw, bd, x, z] of [[w, 0.2, 0, -d / 2], [w, 0.2, 0, d / 2], [0.2, d, w / 2, 0], [0.2, d / 2 - 5, -w / 2, -d / 4 - 2.5], [0.2, d / 2 - 5, -w / 2, d / 4 + 2.5]] as const) b.collideBox(bw, 1, bd, { x, y: k * storey, z });

  b.at(-w / 2 - outer - 0.1, 0, 0, () => spiralRamp(b, { outer, inner, storey, turns: decks, color }));
  for (let k = 1; k <= decks; k++) b.mat('concrete', color).box(5, slab, 10, { x: -w / 2 - 2.4, y: k * storey - slab }).collideBox(5, slab, 10, { x: -w / 2 - 2.4, y: k * storey - slab });

  // Stair tower with the big P.
  b.at(w / 2 - 3, 0, -d / 2 - 1.8, () => {
    b.mat('metal-painted', accent).box(6, top + 4.5, 3.6, { skip: 'b' }).collideBox(6, top + 4.5, 3.6);
    if (b.lod < 2) b.mat('window').box(1.4, top + 1, 0.1, { x: -1.8, y: 0.4, z: -1.82 }).mat('lamp', '#ffffff').at(1, top + 0.6, -1.82, () => b.text('P', 3, { depth: 0.15, weight: 0.55 }));
  });
  if (b.lod === 2) return bays;
  b.sign('KATLI OTOPARK', 12, 1.1, { y: storey - 0.28, z: -d / 2 - 0.16, background: accent, color: '#ffffff', glow: 1 });
  if (!b.detail) return bays;
  b.mat('line-white').instances(bays.map((p) => ({ x: p.x - 1.3, y: p.y + 0.006, z: p.z })), () => b.quad([0.05, 0, 2.5], [0.05, 0, -2.5], [-0.05, 0, -2.5], [-0.05, 0, 2.5]));
  const lamps: Array<{ x: number; y: number; z: number }> = [];
  for (let k = 0; k < decks; k++) for (let x = -w / 2 + 6; x < w / 2; x += 7.8) for (const z of [-d * 0.26, d * 0.26]) lamps.push({ x, y: (k + 1) * storey - slab - 0.1, z });
  b.mat('lamp', '#eaf4ff').instances(lamps, () => b.box(1.5, 0.08, 0.14, { skip: 't' }));
  for (let k = 0; k < decks; k++) b.light([0, (k + 1) * storey - 0.8, -d * 0.26], { color: '#e8f2ff', intensity: 120, range: 22, when: 'night' });
  b.at(0, 0, -d / 2 - 0.6, () => barrier(b, { accent }));
  return bays;
}

/** Barrier with ticket pillar and signal; the arm is the node `barrier.arm`. Cars pass towards +Z. */
export function barrier(b: ModelBuilderApi, o: { w?: number; accent?: string } = {}): void {
  const { w = 3.6, accent = '#1f6fb5' } = o;
  b.mat('concrete').box(1.1, 0.15, 4, { x: w / 2 + 0.6 }).mat('metal-painted', accent).box(0.35, 1.05, 0.35, { x: w / 2 + 0.4, y: 0.15, bevel: 0.03 });
  b.mat('metal-painted', '#d8dadb').box(0.32, 1.25, 0.25, { x: w / 2 + 0.6, y: 0.15, z: -1.5, bevel: 0.03 }).mat('led-green').box(0.02, 0.1, 0.12, { x: w / 2 + 0.43, y: 1.05, z: -1.5 });
  b.node('barrier.arm', [w / 2 + 0.2, 1, 0], () => {
    for (let i = 0; i < 6; i++) b.mat('metal-painted', i % 2 ? '#c8202a' : '#f1efe8').box(w / 6, 0.09, 0.05, { x: -(i + 0.5) * (w / 6) });
  });
  b.collideBox(0.4, 1.2, 0.4, { x: w / 2 + 0.4 });
}

/** Spiral ramp round the Y axis with parapets, one turn per storey, both ends at +X; cars drive up counter-clockwise seen from above. */
export function spiralRamp(b: ModelBuilderApi, o: { outer?: number; inner?: number; storey?: number; turns?: number; color?: string } = {}): void {
  const { outer = 10, inner = 5, storey = 3.1, turns = 3, color = '#c9c5bb' } = o, per = [28, 16, 10][b.lod]!, n = per * turns;
  const at = (i: number, r: number, up: number): Vec3 => {
    const a = (i / per) * Math.PI * 2;
    return [Math.cos(a) * r, (i / per) * storey + up, -Math.sin(a) * r];
  };
  const inward = (i: number, k: 1 | -1): Vec3 => {
    const a = (i / per) * Math.PI * 2;
    return [Math.cos(a) * k, 0, -Math.sin(a) * k];
  };
  const road = new Sheet(), wall = new Sheet(), up: Vec3 = [0, 1, 0], down: Vec3 = [0, -1, 0];
  for (let i = 0; i < n; i++) {
    const j = i + 1, u = (i * Math.PI * 2 * 7.5) / per, v = (j * Math.PI * 2 * 7.5) / per;
    road.quad(at(i, inner, 0), at(i, outer, 0), at(j, outer, 0), at(j, inner, 0), [0, u, outer - inner, v], up);
    if (b.lod < 2) wall.quad(at(i, outer, -0.3), at(i, inner, -0.3), at(j, inner, -0.3), at(j, outer, -0.3), [0, u, 5, v], down);
    // The gap where a deck joins: a tenth of a turn before and after +X.
    const turn = (i + 0.5) % per / per, gate = i > per * 0.5 && i < n - per * 0.05 && (turn < 0.09 || turn > 0.91) || i < per * 0.09;
    wall.quad(at(i, outer + 0.15, -0.35), at(j, outer + 0.15, -0.35), at(j, outer + 0.15, gate ? 0 : 1), at(i, outer + 0.15, gate ? 0 : 1), [u, 0, v, 1.3], inward(i, 1), inward(j, 1));
    if (!gate) {
      wall.quad(at(j, outer, 0), at(i, outer, 0), at(i, outer, 1), at(j, outer, 1), [u, 0, v, 1], inward(j, -1), inward(i, -1));
      wall.quad(at(i, outer, 1), at(i, outer + 0.15, 1), at(j, outer + 0.15, 1), at(j, outer, 1), [0, u, 0.15, v], up);
    }
    wall.quad(at(i, inner, 0), at(j, inner, 0), at(j, inner, 0.9), at(i, inner, 0.9), [u, 0, v, 1], inward(i, 1), inward(j, 1));
    wall.quad(at(j, inner - 0.15, -0.35), at(i, inner - 0.15, -0.35), at(i, inner - 0.15, 0.9), at(j, inner - 0.15, 0.9), [u, 0, v, 1.2], inward(j, -1), inward(i, -1));
  }
  b.solid(() => {
    b.mat('asphalt-worn');
    road.draw(b);
    b.mat('concrete', color);
    wall.draw(b);
  });
  if (b.lod < 2) b.mat('concrete', color).ring(8, inner - 0.4, () => b.box(0.5, turns * storey + 0.6, 0.5, { skip: 'tb' }));
}
