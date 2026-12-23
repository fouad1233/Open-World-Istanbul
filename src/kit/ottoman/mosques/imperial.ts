import type { ModelBuilderApi } from '@contracts';
import { arcade, portico, type ColumnOptions } from '../arcades.ts';
import { courtyard, horseshoeCourtyard, type CourtyardOptions } from '../courtyard.ts';
import { buttress, drum, leadDome, littleDome, pendentiveMass, semiDome, weightTower } from '../domes.ts';
import { tapRow } from '../fountains.ts';
import { minaret, type MinaretOptions } from '../minaret.ts';
import { Parts } from '../parts.ts';
import { portal } from '../portal.ts';
import { moulding, rectOutline } from '../shapes.ts';
import { facade, type WindowRow } from '../windows.ts';

/** Side of the hall; the entrance is `front`. */
export type Side = 'front' | 'left' | 'back' | 'right';
const SIDES: readonly Side[] = ['front', 'left', 'back', 'right'];

/** Measurements of a mosque with a central dome on four piers. */
export interface ImperialMosqueSpec {
  /** Inner diameter, height of the crown above the floor, windows of the drum. */
  dome: { diameter: number; height: number; windows?: number; /** Shift along +Z from the middle of the hall. */ z?: number };
  /** Outer walls: width along the front, depth towards the qibla (+Z), height. */
  hall: { width: number; depth: number; wall?: number };
  /** Semi-domes per side with their number of exedrae (0 to 3); a side without one gets a great arch full of windows. */
  semiDomes?: Partial<Record<Side, number>>;
  /** Little domes over the corners of the hall, for plans with four semi-domes. */
  cornerDomes?: boolean;
  /** Little domes in a row along the left and right sides. */
  aisleDomes?: number;
  towers?: { r?: number; rise?: number; cap?: 'dome' | 'cone' | 'bell' };
  /** Windows per row in the great arches, from bottom to top. */
  tympanum?: readonly number[];
  court?: Omit<CourtyardOptions, 'width' | 'depth'> & { width?: number; depth: number } | { depth: number; horseshoe: true; width?: number };
  /** Portico in front of the hall when there is no courtyard. */
  portico?: { bays: number; depth?: number; columnH?: number; double?: boolean };
  /** `at`: corners of the hall (front or back) or the far corners of the court. */
  minarets: ReadonlyArray<Omit<MinaretOptions, 'base'> & { at: 'front' | 'back' | 'court'; side: 'left' | 'right' | 'both'; base?: number }>;
  /** Two-storey arcaded galleries along the side walls. */
  galleries?: boolean;
  /** Height of the terrace under everything. Default 0.9. */
  platform?: number;
  style?: 'classical' | 'baroque';
  stone?: string;
  capital?: ColumnOptions['capital'];
}

/** Heights of the storeys of an imperial mosque, all above the terrace. */
export function imperialLevels(spec: ImperialMosqueSpec): { rise: number; drum: number; mass: number; semi: { crown: number; rise: number; drum: number; base: number }; wall: number } {
  const D = spec.dome.diameter, H = spec.dome.height;
  const rise = D * 0.4, drumH = D * 0.155, mass = H - rise - drumH;
  const semi = { crown: mass - D * 0.045, rise: D * 0.35, drum: D * 0.105, base: 0 };
  semi.base = semi.crown - semi.rise - semi.drum;
  return { rise, drum: drumH, mass, semi, wall: spec.hall.wall ?? Math.max(D * 0.42, semi.base - D * 0.17) };
}

/**
 * Whole mosque in the classical manner from one spec: central dome, any set of semi-domes, courtyard and minarets.
 * The entrance looks to -Z, the qibla to +Z; the origin is the middle of the prayer hall. Ready specs: `IMPERIAL_MOSQUES`.
 */
export function imperialMosque(b: ModelBuilderApi, spec: ImperialMosqueSpec): void {
  const parts = new Parts(), L = imperialLevels(spec), D = spec.dome.diameter, P = spec.platform ?? 0.9;
  const { width, depth } = spec.hall, W = width / 2, Z = depth / 2, baroque = spec.style === 'baroque', stone = spec.stone ?? 'limestone';
  const span = D * 1.14, S = span / 2, drumR = D / 2 + 0.7, dz = spec.dome.z ?? 0, semis = spec.semiDomes ?? {};
  const courtDepth = spec.court?.depth ?? 0, porch = spec.court ? 0 : (spec.portico?.depth ?? D * 0.3), apron = spec.portico?.double ? porch * 1.9 : porch;

  // Terrace with steps in front.
  terrace(b, Math.max(width * (spec.portico?.double ? 1.36 : 1), spec.court?.width ?? 0) + 5, depth + 4, courtDepth + apron, P);

  parts.at(b, { x: 0, y: P, z: 0 }, () => {
    hallWalls(b, parts, spec, L.wall, stone);
    // Lead roof of the hall and the storey above it.
    b.mat('lead').box(width - 0.4, 0.35, depth - 0.4, { y: L.wall - 0.1, skip: 'b' });
    parts.at(b, { x: 0, y: 0, z: dz }, () => {
      // Great block, drum and dome.
      parts.at(b, { x: 0, y: L.wall, z: 0 }, () => pendentiveMass(b, {
        span, h: L.mass - L.wall, drumR, stone, steps: baroque ? 3 : 6, drop: Math.min(D * 0.3, (L.mass - L.wall) * 0.62),
        tympana: SIDES.map((s) => semis[s] === undefined), rows: spec.tympanum ?? [7, 7, 5], arch: baroque ? D * 0.1 : D * 0.06,
      }, parts));
      parts.at(b, { x: 0, y: L.mass, z: 0 }, () => drum(b, { r: drumR, h: L.drum, windows: spec.dome.windows ?? 24, window: baroque ? { kind: 'glass' } : undefined }, parts));
      b.at(0, L.mass + L.drum, 0, () => leadDome(b, { r: drumR + 0.15, rise: L.rise, alem: D * 0.13 + 0.8 }));

      // Weight towers on the four piers, with stepped buttresses down to the outer walls.
      const tr = spec.towers?.r ?? D * 0.085, top = L.mass + L.drum * (spec.towers?.rise ?? 0.35);
      for (const x of [1, -1]) for (const z of [1, -1]) {
        b.at(x * (S - tr * 0.15), L.wall, z * (S - tr * 0.15), () => weightTower(b, { r: tr, h: top - L.wall, cap: spec.towers?.cap ?? (baroque ? 'bell' : 'dome'), stone }));
        const out = Math.min(W - S - tr - 0.6, D * 0.32), h = (L.mass - L.wall) * 0.6;
        if (out > 1.5) b.at({ x: x * (S + tr * 0.6), y: L.wall, z: z * (S - tr * 0.3), ry: -x * Math.PI / 2 }, () => buttress(b, { w: tr * 1.1, h, d: out, steps: 4, stone }));
        const along = Math.min(Z - S - tr - 0.6 - z * dz, D * 0.32);
        if (along > 1.5) b.at({ x: x * (S - tr * 0.3), y: L.wall, z: z * (S + tr * 0.6), ry: z < 0 ? 0 : Math.PI }, () => buttress(b, { w: tr * 1.1, h, d: along, steps: 4, stone }));
      }

      // Semi-domes with their exedrae.
      SIDES.forEach((side, i) => {
        const n = semis[side];
        if (n === undefined) return;
        const room = (side === 'left' || side === 'right' ? W : Z - (side === 'back' ? dz : -dz)) - S;
        const r = Math.min(D * 0.485, room - 0.8), a = Math.PI / 2 + (i * Math.PI) / 2, k = r / (D * 0.485);
        parts.at(b, { x: S * Math.cos(a), z: -S * Math.sin(a), ry: a - Math.PI / 2 }, () => {
          const s = L.semi;
          b.mat(stone).cylinder(r, s.base - L.wall, { y: L.wall, segments: b.lod === 2 ? 5 : 24, start: 0, sweep: Math.PI, caps: false });
          parts.at(b, { x: 0, y: s.base, z: 0 }, () => semiDome(b, { r, rise: s.rise * k, drum: s.drum, windows: Math.max(5, Math.round(r * 0.75)), stone }, parts));
          const er = Math.min(D * 0.25, r * 0.55), eh = Math.max(1, s.drum * 0.85), crown = s.base + s.drum - 0.2, eb = Math.max(L.wall, crown - er * 0.8 - eh);
          const angles = n === 0 ? [] : n === 1 ? [0] : n === 2 ? [-0.82, 0.82] : [-1.02, 0, 1.02];
          for (const t of angles) {
            // Keep the exedra inside the outer wall.
            const reach = Math.min(r * 0.82, (room - er - 0.6) / Math.max(0.35, Math.cos(t)));
            if (reach < r * 0.3) continue;
            parts.at(b, { x: reach * Math.sin(t), y: eb, z: -reach * Math.cos(t), ry: -t }, () => semiDome(b, { r: er, rise: crown - eb - eh, drum: eh, windows: 5, stone }, parts));
          }
        });
      });
    });

    lesserDomes(b, parts, spec, L.wall, S, dz);
    if (spec.court) parts.at(b, { x: 0, z: -Z - ('horseshoe' in spec.court ? 0 : courtDepth / 2) }, () => {
      const c = spec.court!;
      if ('horseshoe' in c) {
        horseshoeCourtyard(b, { width: c.width ?? width * 0.95, depth: courtDepth, wallH: L.wall * 0.72 }, parts);
      } else courtyard(b, { capital: spec.capital, stone, ...c, width: c.width ?? width }, parts);
    });
    else if (spec.portico) {
      const { bays, columnH } = spec.portico, bay = (width * (bays >= 7 ? 1.06 : 0.94)) / bays;
      if (spec.portico.double) parts.at(b, { x: 0, z: -Z - porch * 1.9 }, () => portico(b, { bays: bays + 2, bay, depth: porch * 1.9, columnH: (columnH ?? bay) * 0.86, top: (columnH ?? bay) * 1.35, roof: 'shed', stone }, parts));
      parts.at(b, { x: 0, z: -Z - porch }, () => portico(b, { bays, bay, depth: porch, columnH, stone, capital: spec.capital }, parts));
    }

    const mainDoor = spec.court && 'horseshoe' in spec.court ? L.wall * 0.62 : Math.min(L.wall * 0.7, 9);
    parts.at(b, { x: 0, z: -Z - 0.6 }, () => portal(b, { w: mainDoor * 0.66, h: mainDoor, d: 1.2, crest: false, anchor: 'door.main' }, parts));

    for (const m of spec.minarets) for (const s of m.side === 'both' ? [1, -1] : m.side === 'right' ? [1] : [-1]) {
      const r = m.radius ?? m.height / 40, court = spec.court ? (spec.court.width ?? width) / 2 : W;
      const [x, z] = m.at === 'court' ? [court - r * 0.4, -Z - courtDepth + r * 0.4] : [W + r * 0.9, m.at === 'front' ? -Z + r * 0.2 : Z - r * 0.6];
      b.at(s * x, 0, z, () => minaret(b, { style: baroque ? 'baroque' : 'fluted', ...m, radius: r, base: m.base ?? (m.at === 'court' ? L.wall * 0.62 : L.wall * 1.02) }));
    }
    floodlights(b, W, Z, courtDepth + apron, L.wall, L.mass);
  });
  parts.flush(b);
}

function terrace(b: ModelBuilderApi, w: number, d: number, front: number, h: number): void {
  if (h <= 0) return;
  const L = d + front + (front ? 2 : 0), z = -front / 2 - (front ? 1 : 0);
  b.mat('plaza-stone').box(w, h, L, { z, skip: 'b' }).collideBox(w, h, L, { z });
  const steps = Math.max(2, Math.round(h / 0.16));
  b.at({ z: z - L / 2 - steps * 0.32 }, () => void b.mat('marble-grey').solid(() => b.stairs(12, h / steps, 0.32, steps)));
  for (const s of [1, -1]) b.at({ x: s * (w / 2 + steps * 0.32), z: -front / 2 + (front > 15 ? -d / 2 + 2 : d * 0.32), ry: s > 0 ? -Math.PI / 2 : Math.PI / 2 }, () => void b.mat('marble-grey').solid(() => b.stairs(8, h / steps, 0.32, steps)));
}

function hallWalls(b: ModelBuilderApi, parts: Parts, spec: ImperialMosqueSpec, wall: number, stone: string): void {
  const { width, depth } = spec.hall, baroque = spec.style === 'baroque';
  const rows = (length: number): WindowRow[] => {
    const n = Math.max(3, Math.round(length / 4.3)), lattice = baroque ? 'tall' : 'lattice';
    const out: WindowRow[] = [
      { kind: baroque ? 'tall' : 'grille', w: 1.6, h: baroque ? 3.4 : 2.6, y: 1.4, count: n },
      { kind: lattice, w: 1.5, h: Math.min(3, wall * 0.22), y: wall * 0.43, count: n },
    ];
    if (wall > 12) out.push({ kind: lattice, w: 1.4, h: Math.min(2.8, wall * 0.17), y: wall * 0.73, count: n });
    return out;
  };
  for (const [k, length, off] of [[0, width, depth / 2], [1, depth, width / 2], [2, width, depth / 2], [3, depth, width / 2]] as const) {
    const a = (k * Math.PI) / 2;
    parts.at(b, { x: -off * Math.sin(a), z: -off * Math.cos(a), ry: a }, () => {
      // Behind the courtyard only the lower row can be seen.
      const list = rows(length), mid = (list[0]!.count - 1) / 2, middle = (i: number): boolean => k === 0 && Math.abs(i - mid) < 1;
      facade(b, { length, h: wall, thickness: 2, stone, rows: list.map((r) => ({ ...r, skip: middle })) }, parts);
      if (k === 0) return;
      const at = [-1, 1].map((s) => s * spec.dome.diameter * 0.57);
      const inner = k === 2 ? at : at.map((x) => x + (k === 1 ? 1 : -1) * (spec.dome.z ?? 0));
      for (const x of inner) b.at(x, 0, 0, () => {
        buttress(b, { w: 2.4, h: wall * 0.98, d: 2.6, steps: 3, stone });
        b.collideBox(2.4, wall * 0.6, 2.4, { z: -1.2 });
      });
      if (k !== 2 && spec.galleries) sideGallery(b, parts, length, spec.dome.diameter * 0.57, wall, k === 1);
      if (k !== 2 && !spec.galleries) parts.at(b, { x: 0, z: 0 }, () => tapRow(b, { count: Math.round((spec.dome.diameter * 0.95) / 1), pitch: 1, roof: true }, parts));
    });
  }
  b.mat(stone);
  moulding(b, rectOutline(width, depth), wall - 0.6, 1.2);
}

/** Galleries between the buttresses: high arches below, small ones above, under a lean-to roof. */
function sideGallery(b: ModelBuilderApi, parts: Parts, length: number, pier: number, wall: number, taps: boolean): void {
  const d = 3.4, low = wall * 0.4, high = wall * 0.36, mid = (pier - 1.2) * 2, end = length / 2 - pier - 1.2;
  for (const [x, l] of [[0, mid], [(pier + 1.2 + length / 2) / 2, end], [-(pier + 1.2 + length / 2) / 2, end]] as const) {
    if (l < 3) continue;
    const n = Math.max(1, Math.round(l / 4.2)), bay = l / n;
    parts.at(b, { x, z: -d }, () => {
      arcade(b, { bays: n, bay, columnH: low * 0.62, top: low, depth: 0.6, tieRods: false }, parts);
      parts.at(b, { x: 0, y: low, z: 0 }, () => arcade(b, { bays: n * 2, bay: bay / 2, columnH: high * 0.55, top: high, depth: 0.4, tieRods: false, capital: 'lozenge' }, parts));
      b.mat('limestone-pale').box(l, 0.25, d, { y: low - 0.1, z: d / 2, skip: 'k' });
      const y = low + high;
      b.mat('lead').quad([l / 2 + 0.2, y - 0.25, -1.3], [-l / 2 - 0.2, y - 0.25, -1.3], [-l / 2 - 0.2, y + 1.5, d], [l / 2 + 0.2, y + 1.5, d]);
      b.mat('wood-dark').quad([-l / 2 - 0.2, y - 0.3, -1.3], [l / 2 + 0.2, y - 0.3, -1.3], [l / 2 + 0.2, y + 1.4, d], [-l / 2 - 0.2, y + 1.4, d]);
      b.light([0, low * 0.8, d * 0.6], { intensity: 160, range: 16 });
    });
    if (taps && l === mid) parts.at(b, { x: 0, z: 0 }, () => tapRow(b, { count: Math.floor(l / 1.05), pitch: 1.05 }, parts));
  }
}

function lesserDomes(b: ModelBuilderApi, parts: Parts, spec: ImperialMosqueSpec, wall: number, S: number, dz: number): void {
  const W = spec.hall.width / 2, Z = spec.hall.depth / 2, D = spec.dome.diameter;
  const octagon = (x: number, z: number, r: number, h: number): void => parts.at(b, { x, y: wall, z }, () => {
    drum(b, { r: r * 1.03, h, windows: 8, buttresses: false }, parts);
    b.at(0, h, 0, () => leadDome(b, { r, rise: r * 0.8, segments: 28, alem: r * 0.45 }));
  });
  if (spec.cornerDomes) for (const x of [1, -1]) for (const z of [1, -1]) {
    const room = Math.min(W - S, Z - S - z * dz), r = Math.min(D * 0.17, room * 0.4);
    if (room > 3) octagon(x * (W - room * 0.5), z * (Z - (Z - S - z * dz) * 0.5), r, r * 0.55);
  }
  const n = spec.aisleDomes ?? 0;
  for (let i = 0; i < n; i++) {
    const room = W - S, pitch = (Z * 2 - 1) / n, big = n < 5 || i % 2 === 0, r = Math.min(room * 0.42, pitch * 0.44) * (big ? 1 : 0.76);
    for (const x of [1, -1]) {
      const place = { x: x * (W - room / 2 - 0.2), z: (i - (n - 1) / 2) * pitch };
      if (r > 3) octagon(place.x, place.z, r, r * 0.4);
      else parts.at(b, { ...place, y: wall }, () => parts.add(`aisle${r.toFixed(2)}`, { x: 0, z: 0 }, (p) => littleDome(p, r, { drum: r * 0.4 })));
    }
  }
}

/** Warm light on walls, great arches, drum and dome after sunset; the minarets bring their own. */
function floodlights(b: ModelBuilderApi, W: number, Z: number, front: number, wall: number, mass: number): void {
  const lamp = { color: '#ffce93', intensity: 1500, range: wall * 3.2, angle: 0.95 };
  for (const x of [1, -1]) for (const z of [0.5, -0.5]) b.light([x * (W + 10), 0.6, z * Z], { ...lamp, direction: [-x * 0.6, 0.8, 0] });
  b.light([0, 0.6, Z + 10], { ...lamp, direction: [0, 0.8, -0.6] });
  for (const x of [1, -1]) b.light([x * W * 0.55, 0.6, -Z - front - 9], { ...lamp, intensity: 800, direction: [0, 0.6, 0.8] });
  // From the corners of the roof up to the dome.
  for (const x of [1, -1]) for (const z of [1, -1]) b.light([x * W * 0.97, wall + 4, z * Z * 0.97], { color: '#ffdcae', intensity: 3400, range: (mass - wall) * 4 + W, direction: [-x * 0.55, 0.55, -z * 0.55], angle: 0.62 });
}
