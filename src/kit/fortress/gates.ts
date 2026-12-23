import type { ModelBuilderApi, Vec3 } from '@contracts';
import { crestPlants, ivy } from './greenery.ts';
import { battlements, type BattlementOptions } from './curtain.ts';
import { collideWall, drawWall, type WallOpening, type WallSpec } from './masonry.ts';
import { crestLoss } from './noise.ts';
import { PlanLine } from './plan-line.ts';
import { masonry, type MasonryKind } from './styles.ts';
import { wallTower, type TowerShape } from './towers.ts';

/** Leaves of a town gate. */
export interface GateLeavesOptions {
  /** Opening angle, inwards. Default 1.35. */
  open?: number;
  /** Round top that fits an arch. Default false. */
  arched?: boolean;
  /** Clad with iron plates. Default true. */
  iron?: boolean;
}

/** Two heavy oak leaves with iron bands, nails and a bolt. Hinged at both sides of a `w` wide opening, inner face at z = 0. */
export function gateLeaves(b: ModelBuilderApi, w: number, h: number, o: GateLeavesOptions = {}): void {
  if (b.lod === 2) return;
  const { open = 1.35, arched = false, iron = true } = o, l = w / 2 - 0.03, r = w / 2;
  for (const side of [1, -1] as const) b.at({ x: side * r, ry: side * open }, () => {
    const height = (x: number): number => (arched ? h - r + Math.sqrt(Math.max(0, r * r - (r - x) ** 2)) : h), planks = b.detail ? 6 : arched ? 3 : 1, pw = l / planks;
    for (let i = 0; i < planks; i++) b.mat('wood-weathered', ['#6b5138', '#5d4630', '#745a40'][i % 3]).box(pw - 0.012, height((i + 0.7) * pw), 0.12, { x: -side * (i + 0.5) * pw, z: 0.06, y: 0.04, skip: 'b' });
    if (!b.detail || !iron) return;
    b.mat('iron-black', '#3a3733');
    for (const y of [0.35, h * 0.35, h * 0.62]) {
      b.box(l * 0.96, 0.14, 0.02, { x: (-side * l) / 2, y, z: -0.01 });
      for (let i = 0; i < 6; i++) b.at({ x: -side * (0.12 + (i * (l - 0.24)) / 5), y: y + 0.07, z: -0.02, rx: -Math.PI / 2 }, () => void b.cone(0.045, 0.05, { segments: 6 }));
    }
    b.box(0.1, 0.5, 0.05, { x: -side * (l - 0.15), y: h * 0.42, z: -0.03 });
    b.collideBox(l, h - 0.1, 0.14, { x: (-side * l) / 2, z: 0.06 });
  });
}

/** A gate in a town wall. */
export interface WallGateOptions {
  /** Clear width and height of the passage. Default 4 x 5.5 m. */
  w?: number;
  h?: number;
  /** Length of the wall that is drawn, towers included. Default 30 m. */
  length?: number;
  /** Height of the wall walk. Default 11 m. */
  wallH?: number;
  thickness?: number;
  style?: MasonryKind;
  /** Flanking towers; `false` for a plain postern. */
  towers?: TowerShape | false;
  towerW?: number;
  towerH?: number;
  /** `lintel` marble frame under a relieving arch, `arch` open brick arch. */
  head?: 'lintel' | 'arch';
  leaves?: GateLeavesOptions | false;
  battlements?: BattlementOptions | false;
  decay?: number;
  ivy?: number;
  seed?: number;
}

/** Gate of the land walls between two towers, passage along z: `head: 'arch'` as Edirnekapı, `restored` towers as Belgradkapı. */
export function wallGate(b: ModelBuilderApi, o: WallGateOptions = {}): void {
  const { w = 4, h = 5.5, length = 30, wallH = 11, thickness = 5, towers = 'square', towerW = 9.5, towerH = 18, head = 'arch', decay = 0.15, seed = 11 } = o, style = o.style ?? 'theodosian', look = masonry(style);
  const line = new PlanLine([[length / 2, 0, 0], [-length / 2, 0, 0]]), mid = length / 2, top = (s: number): number => wallH - crestLoss(s, wallH, { decay, seed });
  const lintel = head === 'lintel', openings: WallOpening[] = [{ s: mid, y: -0.05, w, h: h + 0.05, shape: lintel ? 'rect' : 'round', kind: 'through', ring: 0.8 }];
  if (lintel) openings.push({ s: mid, y: h + 0.75, w: w * 0.9, h: w * 0.45 + 0.05, kind: 'blind', ring: 0.7 });
  const spec: WallSpec = { line, top, style: look, thickness, openings, worn: decay, seed };
  b.at(0, 0, 0, () => {
    drawWall(b, spec);
    collideWall(b, spec);
    if (o.battlements !== false) battlements(b, { ...o.battlements, line, style: look, y: () => wallH - 0.05, present: (s) => top(s) > wallH - 0.4 });
    if (b.lod < 2) {
      // Marble frame: spolia from older buildings.
      const frame = (x: number, y: number, fw: number, fh: number): void => void b.box(fw, fh, 0.8, { x, y, z: 0.15, skip: 'bk', bevel: b.detail ? 0.03 : 0 });
      b.mat('marble-grey', '#c9c3b4');
      if (lintel) {
        for (const x of [1, -1]) frame(x * (w / 2 + 0.3), 0, 0.62, h);
        frame(0, h, w + 1.5, 0.75);
        b.box(w + 1.9, 0.2, 1, { y: h + 0.75, z: 0.15 });
      } else for (const x of [1, -1]) {
        frame(x * (w / 2 + 0.25), 0, 0.5, h - w / 2 - 0.3);
        b.box(0.75, 0.3, 0.95, { x: x * (w / 2 + 0.22), y: h - w / 2 - 0.3, z: 0.15 });
      }
      b.mat('cobble', '#8a8478').box(w + 0.1, 0.06, thickness + 0.5, { y: -0.03, z: thickness / 2, skip: 'b' });
    }
    if (o.leaves !== false) b.at(0, 0, 1.1, () => gateLeaves(b, w, lintel ? h : h, { arched: !lintel, ...(o.leaves || {}) }));
    if (o.ivy) for (const [from, to] of [[0, mid - w], [mid + w, length]] as const) ivy(b, { path: [[length / 2, 0, 0], [-length / 2, 0, 0]], h: wallH, amount: o.ivy, from, to, seed });
    if (towers) for (const side of [1, -1] as const) b.at((side * (length - towerW)) / 2, 0, thickness / 2 - towerW * 0.32, () => wallTower(b, { shape: towers, w: towerW, h: towerH, style, decay: decay * 1.2, seed: seed + side, ivy: o.ivy, battlements: o.battlements }));
    b.anchor('gate', [0, 0, -2]).anchor('gate.inside', [0, 0, thickness + 2], Math.PI);
    b.light([0, h * 0.75, thickness / 2], { color: '#ffc98a', intensity: 90, range: 14, when: 'night' });
    for (const x of [1, -1]) b.light([x * (w / 2 + 2.5), 0.4, -3], { color: '#ffd2a0', intensity: 160, range: 20, when: 'night' });
  });
}

/** Size and state of the Golden Gate. */
export interface GoldenGateOptions {
  /** The two side arches and most of the middle one are walled up, as today. Default true. */
  blocked?: boolean;
  decay?: number;
  ivy?: number;
}

/** Golden Gate (Yaldızlıkapı) of Yedikule: triumphal arch with three passages between two square marble towers. */
export function goldenGate(b: ModelBuilderApi, o: GoldenGateOptions = {}): void {
  const { blocked = true, decay = 0.2, ivy: green = 0.15 } = o, width = 34, h = 15, t = 7, style = masonry('marble'), path: Vec3[] = [[width / 2, 0, 0], [-width / 2, 0, 0]], line = new PlanLine(path), mid = width / 2;
  const top = (s: number): number => h - crestLoss(s, h, { decay, seed: 21 }), arches = [{ x: 0, w: 8, h: 12.4 }, { x: -9.4, w: 5.2, h: 8.8 }, { x: 9.4, w: 5.2, h: 8.8 }];
  const spec: WallSpec = { line, top, style, thickness: t, worn: decay * 0.6, seed: 21, openings: arches.map((a) => ({ s: mid - a.x, y: -0.05, w: a.w, h: a.h, kind: 'through', ring: 0.9 })) };
  b.at(0, 0, 0, () => {
    drawWall(b, spec);
    collideWall(b, spec);
    if (blocked) arches.forEach((a, i) => {
      // Filled in the Ottoman centuries, set back behind the marble arch; a small gate is left in the middle.
      const fill = new PlanLine([[a.x + a.w / 2, 0, 1.4], [a.x - a.w / 2, 0, 1.4]]), r = a.w / 2, fillSpec: WallSpec = { line: fill, top: (s) => a.h - r + Math.sqrt(Math.max(0, r * r - (s - r) ** 2)) + 0.05, style: masonry('ottoman'), thickness: 1.2, worn: 0.25, seed: 30 + i, openings: i === 0 ? [{ s: r, y: -0.05, w: 2.6, h: 3.6, kind: 'through', ring: 0.5 }] : [] };
      drawWall(b, fillSpec);
      collideWall(b, fillSpec);
      if (i === 0) b.at(0, 0, 1.7, () => gateLeaves(b, 2.6, 3.5, { arched: true, open: 0.9 }));
    });
    if (b.lod < 2) {
      b.mat('limestone-pale', '#d9d3c4').uvScale(0.5);
      for (const y of [h - 1.6]) b.sweep([[-0.1, 0], [0.15, 0.1], [0.15, 0.35], [0.5, 0.65], [0.5, 0.9], [-0.1, 0.95]], path.map(([x, , z]): Vec3 => [x, y, z]), {});
      // Pilasters between the arches.
      for (const x of [-5.4, 5.4, -13.4, 13.4]) {
        b.box(1.1, h - 1.6, 0.35, { x, z: -0.1, skip: 'bk' });
        if (b.detail) b.box(1.4, 0.5, 0.55, { x, y: h - 2.2, z: -0.1, taper: 1.05 }).box(1.4, 0.5, 0.55, { x, z: -0.1, taper: 0.92, skip: 'b' });
      }
    }
    for (const side of [1, -1]) b.at(side * (width / 2 + 8.4), 0, -3, () => {
      wallTower(b, { w: 17, d: 17.5, h: 18.5, style: 'marble', decay: decay * 1.1, seed: 22 + side, windows: 1, slits: false, batter: 0.004, battlements: { pitch: 2.6, h: 1.1 } });
      if (b.lod < 2) b.mat('limestone-pale', '#d9d3c4').uvScale(0.5).sweep([[-0.15, 0], [0.4, 0.3], [0.4, 0.6], [-0.15, 0.7]], [[8.5, 13, 8.75], [8.5, 13, -8.75], [-8.5, 13, -8.75], [-8.5, 13, 8.75]], { closed: true });
    });
    crestPlants(b, { path, y: top, out: -t / 2, spread: t * 0.7, step: 2.2, bushes: 0.3 });
    if (green) ivy(b, { path, h: h * 0.7, amount: green, seed: 25 });
    for (const x of [-6, 6]) b.light([x, 0.5, -6], { color: '#ffd9ac', intensity: 420, range: 32, when: 'night' });
    b.anchor('gate', [0, 0, -3]);
  });
}
