import type { ModelBuilderApi, Vec2 } from '@contracts';
import { cabWall, driverDesk, driverPlace, driverSeat } from './cab.ts';
import { doorLeaves, doorways, type DoorSpec, type DoorStyle, type RailDoor } from './doors.ts';
import { cabLamps, railWiper, type LampGroup } from './lamps.ts';
import type { Names } from './names.ts';
import { dip, type Paint } from './paint.ts';
import { destinationDisplay, extinguisher, litCeiling, saloonLights, type CeilingOptions } from './saloon.ts';
import { endWall, sheet, type Hole, type Zone } from './sheet.ts';
import { RailShell, type ShellSpec, type Side } from './shell.ts';

type B = ModelBuilderApi;

/** Glass of far levels: dark by day, lit from within at night. */
export const FAR_GLASS: Paint = 'glass-lit#d3dce2';

export interface CabSpec {
  /** Windscreen: half width and heights. */
  screen: { x: number; y: readonly [number, number]; round?: number; tint?: Paint };
  /** Coloured fields of the face; `x` metres beside the middle. */
  fields?: ReadonlyArray<{ x: readonly [number, number]; y: readonly [number, number]; paint: Paint }>;
  lamps: readonly LampGroup[];
  /** Destination over or behind the windscreen. */
  display?: { text: string; w: number; h: number; y: number; color?: string };
  number?: string;
  /** z of the wall to the passengers, distance from the end. `null` = none. */
  wall: number;
  /** Driver's seat: beside the middle and distance from the end. */
  seat: Vec2;
  desk?: { w: number; h?: number; at: number };
  wipers?: ReadonlyArray<{ x: number; y: number; long: number; angle: number }>;
  /** Raised floor of the cab. */
  floor?: number;
}

export interface RailCarSpec {
  shell: ShellSpec;
  /** Height of the floor and of the ceiling. */
  floor: number;
  ceiling: number;
  paint: Paint;
  /** Fields of the livery on both sides. */
  zones?: readonly Zone[];
  /** Inside walls, and the part of them below the windows. */
  inner?: Paint;
  dado?: Paint;
  floorPaint?: Paint;
  /** The floor is drawn by `furnish`: stepped floors. `floor` is then its lowest point. */
  ownFloor?: boolean;
  windows: ReadonlyArray<Hole & { side?: Side }>;
  glass?: Paint;
  doors: readonly DoorSpec[];
  doorStyle: DoorStyle;
  front?: CabSpec;
  rear?: CabSpec;
  /** Open passage to the next car. */
  gangway?: { w: number; h: number; front?: boolean; rear?: boolean };
  ceilingLook?: Partial<Pick<CeilingOptions, 'light' | 'color' | 'paint' | 'w'>>;
  /** Seats, poles, maps ...: everything between the walls. */
  furnish?: (b: B, names: Names, shell: RailShell) => void;
  /** Livery drawn over the skin, bogies, roof equipment. */
  dress?: (b: B, names: Names, shell: RailShell) => void;
}

/** Vinyl floor: the chips of the terrazzo texture, this many times smaller. */
export const SPECKLE = 3.5;
const WALL = 0.075;

/** Doorways of a car as the game needs them; same numbers as `railCar` draws. */
export const carDoors = (s: RailCarSpec): RailDoor[] => doorways(s.doors, s.doorStyle, Math.max(...s.shell.profile.map((p) => p[0])), s.floor, s.shell.lean);

/** A passenger car of our time: skin with real windows and doors, walls inside, floor, lit ceiling, cabs, passages, colliders. */
export function railCar(b: B, names: Names, s: RailCarSpec): void {
  const shell = new RailShell(s.shell, b.lod), [u0, u1] = shell.range, far = b.lod > 0;
  const { glass = 'glass#54656d', inner = '#e3e5e4', dado = '#c9cdce', doorStyle: ds } = s;
  const faces: Zone[] = [], screens: Hole[] = [];
  for (const [end, cab] of [['front', s.front], ['rear', s.rear]] as const) if (cab) {
    const u = (x: number): number => (x <= 0 ? (end === 'front' ? u0 - 1 : u1 + 1) : shell.atX(x, end)), span = ([a, c]: readonly [number, number]): readonly [number, number] => (end === 'front' ? [u(a), u(c)] : [u(c), u(a)]);
    for (const f of cab.fields ?? []) faces.push({ u: span(f.x), y: f.y, paint: f.paint });
    screens.push({ u: span([0, cab.screen.x]), y: cab.screen.y, round: cab.screen.round ?? 0.12, glass: cab.screen.tint ?? 'glass#33424b' });
  }
  const roof = Math.min(shell.top, Math.max(...s.windows.map((w) => w.y[1]), ds.y[1], ...screens.map((h) => h.y[1])) + 0.04);
  for (const side of [1, -1] as Side[]) {
    const mine = s.doors.filter((d) => !d.side || d.side === side), windows = s.windows.filter((w) => !w.side || w.side === side);
    const gaps: Hole[] = mine.map((d) => ({ u: [d.z - d.w / 2, d.z + d.w / 2], y: ds.y, glass: null }));
    const doorZones = far ? mine.flatMap((d): Zone[] => [{ u: [d.z - d.w / 2, d.z + d.w / 2], y: ds.y, paint: ds.paint }, ...(ds.zones ?? []).filter(() => b.lod === 1).map((z) => ({ ...z, u: [d.z - d.w / 2, d.z + d.w / 2] as const }))]) : [];
    const doorGlass: Hole[] = b.lod === 1 ? mine.map((d) => ({ u: [d.z - d.w / 2 + ds.glass.edge, d.z + d.w / 2 - ds.glass.edge], y: ds.glass.y })) : [];
    const zones = [...(s.zones ?? []), ...faces, ...doorZones];
    if (b.lod === 2) {
      // Silhouette: one band of glass, no doors, only the large fields.
      const all = windows.length ? { u: [Math.min(...windows.map((w) => w.u[0])), Math.max(...windows.map((w) => w.u[1]))] as const, y: windows[0]!.y } : null;
      sheet(b, shell, side, { u: [u0, u1], y: [shell.sill, shell.top], paint: s.paint, zones: (s.zones ?? []).filter((z) => z.y[1] - z.y[0] > 0.3), holes: [...(all ? [all] : []), ...screens], blind: FAR_GLASS });
      continue;
    }
    sheet(b, shell, side, { u: [u0, u1], y: [shell.sill, roof], paint: s.paint, zones, holes: [...windows, ...screens, ...(far ? doorGlass : gaps)], thick: WALL, edge: '#33383c', glass, blind: FAR_GLASS });
    sheet(b, shell, side, { u: [u0, u1], y: [roof, shell.top], paint: s.paint, zones });
    if (far) continue;
    // Walls inside: the same openings, seen from the other side.
    const cabs = [...(s.front ? [{ u: [u0, -shell.length / 2 + s.front.wall] as const, y: [0, 9] as const, paint: '#565d63' }] : []), ...(s.rear ? [{ u: [shell.length / 2 - s.rear.wall, u1] as const, y: [0, 9] as const, paint: '#565d63' }] : [])];
    sheet(b, shell, side, {
      u: [u0, u1], y: [Math.max(shell.sill, s.floor - 0.02), Math.min(shell.top, s.ceiling + 0.13)], paint: inner, inset: WALL, inside: true,
      zones: [{ u: [u0, u1], y: [0, Math.min(...windows.map((w) => w.y[0]), s.floor + 1.1) - 0.05], paint: dado }, ...cabs], holes: [...windows, ...screens, ...gaps].map((h) => ({ ...h, glass: null })),
    });
  }
  doorLeaves(b, names, shell, s.doors, { ...ds, tint: ds.tint ?? glass });
  floorAndEnds(b, shell, s, inner);
  for (const [end, cab] of [['front', s.front], ['rear', s.rear]] as const) if (cab) driversCab(b, names, shell, s, cab, end);
  const from = s.front ? -shell.length / 2 + s.front.wall : -shell.length / 2 + 0.05, to = s.rear ? shell.length / 2 - s.rear.wall : shell.length / 2 - 0.05;
  litCeiling(b, { y: s.ceiling, w: (shell.station(s.ceiling).x - WALL) * 2 + 0.05, from, to, ...s.ceilingLook });
  saloonLights(b, s.ceiling - 0.8, from, to, s.ceilingLook?.color ? { color: s.ceilingLook.color } : {});
  s.furnish?.(b, names, shell);
  s.dress?.(b, names, shell);
}

function floorAndEnds(b: B, shell: RailShell, s: RailCarSpec, inner: Paint): void {
  const half = shell.half, [z0, z1] = [-shell.length / 2, shell.length / 2], h = s.ceiling - s.floor;
  if (b.lod < 2) {
    const plan = shell.plan(Math.max(s.floor, shell.sill + 0.02), 0.03, ...shell.range);
    if (!s.ownFloor) dip(b, s.floorPaint ?? 'terrazzo#7d8388').uvScale(SPECKLE).extrude(plan, 0.06, { y: s.floor - 0.06 }).uvScale(1);
    b.mat('metal-painted', '#2a2c2f').extrude(shell.plan(shell.sill, 0.02, ...shell.range), 0.05, { y: shell.sill });
  }
  if (!s.ownFloor) b.collideBox(half * 2, 0.2, shell.length, { y: s.floor - 0.2 });
  b.collideBox(half * 2, 0.2, shell.length, { y: s.ceiling });
  for (const side of [1, -1] as Side[]) {
    const gaps = s.doors.filter((d) => !d.side || d.side === side).map((d): Vec2 => [d.z - d.w / 2, d.z + d.w / 2]).sort((p, q) => p[0] - q[0]);
    let z = z0;
    for (const [a, c] of [...gaps, [z1, z1] as Vec2]) {
      if (a - z > 0.02) b.collideBox(0.1, h, a - z, { x: side * (half - 0.05), y: s.floor, z: (a + z) / 2 });
      z = c;
    }
    if (b.detail && !s.ownFloor) for (const [a, c] of gaps) b.mat('metal-plate').box(0.16, 0.012, c - a, { x: side * (half - 0.09), y: s.floor - 0.006, z: (a + c) / 2, skip: 'b' }).mat('line-yellow').box(0.05, 0.013, c - a, { x: side * (half - 0.2), y: s.floor - 0.006, z: (a + c) / 2, skip: 'b' });
  }
  for (const [end, z, dir] of [['front', z0, -1], ['rear', z1, 1]] as const) {
    const open = s.gangway?.[end] ? s.gangway : null;
    if (shell.hasNose(end)) {
      b.collideBox(half * 1.7, h, 0.12, { y: s.floor, z: z - dir * 0.3 });
      continue;
    }
    if (b.lod === 2) endWall(b, shell, z, dir, s.paint);
    else endWall(b, shell, z, dir, open ? '#1d1f22' : s.paint, { ...(open ? { gap: { w: open.w, y: [s.floor, s.floor + open.h] } } : {}), ...(b.detail ? { inside: inner } : {}) });
    const w = open ? half - open.w / 2 : half * 2;
    if (open) for (const k of [-1, 1]) b.collideBox(w, h, 0.1, { x: k * (half - w / 2), y: s.floor, z: z - dir * 0.05 });
    else b.collideBox(w, h, 0.1, { y: s.floor, z: z - dir * 0.05 });
  }
}

function driversCab(b: B, names: Names, shell: RailShell, s: RailCarSpec, cab: CabSpec, end: 'front' | 'rear'): void {
  const dir = end === 'front' ? 1 : -1, tip = -shell.length / 2, first = end === 'front' || !s.front;
  for (const l of cab.lamps) cabLamps(b, shell, end, end === 'front' ? l : { ...l, lamps: (l.lamps ?? ['tail', 'head']) });
  // Everything stands upright on a slope: the frame of the cab starts at its floor behind the tip and leans with the posts.
  const y = cab.floor ?? s.floor, tilt = Math.atan(shell.lean) * dir, rise = y - s.floor > 0.3 ? 0 : y - s.floor;
  b.at({ ry: dir > 0 ? 0 : Math.PI }, (q) => q.at({ y, z: tip + y * shell.lean * dir, rx: tilt }, (c) => {
    const w = (shell.station(s.floor + 1).x - WALL) * 2, h = s.ceiling - y;
    c.at({ y: -rise, z: cab.wall }, (m) => cabWall(m, names, { w, h: h + rise, top: (shell.station(s.ceiling).x - WALL) * 2, door: `cab.${end}` }));
    if (first) driverPlace(c, [cab.seat[0], 0.46, cab.seat[1]], [cab.seat[0], 1.22, cab.seat[1] - 0.12]);
    if (!c.detail) return;
    if (rise > 0.02) c.mat('rubber', '#33363a').box(w * 0.96, rise, cab.wall - 0.5, { y: -rise, z: cab.wall / 2 + 0.2 });
    c.at(cab.seat[0], 0, cab.seat[1], (m) => driverSeat(m));
    if (cab.desk) c.at(0, 0, cab.desk.at, (m) => driverDesk(m, cab.desk!.w, { h: cab.desk!.h ?? 0.78, depth: 0.7 }));
    c.at({ x: -w / 2 + 0.12, y: 0.3, z: cab.wall - 0.06 }, (m) => extinguisher(m));
    // Cab ceiling, from behind the glass to the wall.
    const glassZ = shell.length / 2 - Math.abs(shell.point(shell.atX(w * 0.48, end), Math.min(shell.top - 0.05, s.ceiling + 0.05), 1, WALL + 0.05).p[2]), long = cab.wall - glassZ - Math.abs(shell.lean) * h;
    if (long > 0.1) dip(c, '#3a4046').box(w * 0.7, 0.04, long, { y: h, z: cab.wall - long / 2 });
    c.light([0, h - 0.3, cab.wall * 0.6], { color: '#cfe0ff', intensity: 3, range: 3, when: 'always' });
  }));
  const u = (x: number): number => shell.atX(x, end);
  const d = cab.display;
  if (d) shell.on(b, u(0), d.y, 1, (m) => m.at({ z: 0.05 }, (q) => destinationDisplay(q, d.text, d.w, d.h, d.color ? { color: d.color } : {})), 0);
  if (cab.number) shell.on(b, u(0), cab.screen.y[0] - 0.16, 1, (m) => m.sign(cab.number!, 0.3, 0.1, { z: -0.006, background: '#0e0f11', color: '#e9ecee', glow: 0 }));
  for (const w of cab.wipers ?? []) shell.on(b, u(Math.abs(w.x)), w.y, w.x * dir >= 0 ? 1 : -1, (m) => railWiper(m, w.long, w.angle), 0.012);
}
