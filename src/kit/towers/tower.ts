import type { ModelBuilderApi, Vec2, Vec3 } from '@contracts';
import { crown, lid, mast, type CrownKind, type CrownSpec } from './crowns.ts';
import { FACADES, facadeOf, skin, type Facade, type Floor } from './facades.ts';
import { roofGarden, skyGarden } from './gardens.ts';
import { frontOf, groundHall, type LobbySpec } from './lobby.ts';
import { asPlan, extent, grow, rectPlan } from './plans.ts';
import { aviationLight, helipad, windowCrane } from './roof.ts';
import { belt, patch, rear, Sheet, Shell, thinned, type Face } from './shell.ts';

/** Left and right as for somebody who walks out of the front: left = -X. */
export type Side = 'front' | 'back' | 'left' | 'right';

export interface PodiumSpec {
  /** Own outline; otherwise the plan of the tower grown by `margin`. */
  plan?: readonly Vec2[];
  margin?: number;
  /** Storeys above the hall. */
  floors?: number;
  floorHeight?: number;
  facade?: Facade;
  garden?: boolean;
}

export interface TowerSpec {
  /** Outline in x, z; any direction. Default 38 x 32 m. */
  plan?: readonly Vec2[];
  /** Outline at the top with the same number of corners: the tower changes from one into the other. */
  top?: readonly Vec2[];
  /** Storeys above the hall. */
  floors?: number;
  floorHeight?: number;
  /** Size of the top, 1 = unchanged. */
  taper?: number;
  /** Turn from bottom to top in radians. */
  twist?: number;
  /** From this share of the height on every side stands back by `inset` metres. */
  setbacks?: ReadonlyArray<{ at: number; inset: number }>;
  facade?: Facade;
  /** Other facade for single sides, for example stone gables of a slab. */
  sides?: Partial<Record<Side, Facade>>;
  /** Heights (0..1) of louvred technical storeys. Default: one in the middle from 30 floors on. */
  mechanical?: readonly number[];
  gardens?: ReadonlyArray<{ at: number; floors?: number; depth?: number; side?: Side }>;
  crown?: CrownKind | CrownSpec;
  /** `false`: the facade starts on the ground. */
  lobby?: LobbySpec | false;
  podium?: PodiumSpec;
  helipad?: boolean;
  /** Height of a mast on the roof. */
  mast?: number;
  windowCrane?: boolean;
  /** Light letters high on the front. */
  sign?: { text: string; color?: string; size?: number };
}

/** What a tower measures: roof height, highest point and the shell of its uppermost part, to add own things to it. */
export interface TowerResult {
  roof: number;
  height: number;
  shell: Shell;
}

/** High-rise over any outline, all in one: hall or podium, facade with rooms that light up, technical storeys, sky gardens, crown and roof equipment. */
export function tower(b: ModelBuilderApi, spec: TowerSpec = {}): TowerResult {
  const { floors = 36, floorHeight = 3.9, taper = 1, twist = 0, setbacks = [], lobby = {}, podium } = spec;
  const full = asPlan(spec.plan ?? rectPlan(38, 32)), fullTop = spec.top ? asPlan(spec.top) : full;
  if (fullTop.length !== full.length) throw new Error(`tower: plan has ${full.length} corners, top has ${fullTop.length}`);
  const keep = thinned(full, b.lod), plan = keep.map((i) => full[i]!), top = keep.map((i) => fullTop[i]!);
  const facade = facadeOf(spec.facade ?? 'unitised');

  let y = 0;
  if (podium) y = drawPodium(b, plan, podium, lobby || {});
  else if (lobby) {
    groundHall(b, plan, lobby);
    y = lobby.h ?? 8;
  }
  const foot = y, height = floors * floorHeight;
  const outline = (inset: number) => (at: number): Vec2[] => {
    const t = Math.min(1, Math.max(0, (at - foot) / height)), k = 1 + (taper - 1) * t, [c, s] = [Math.cos(twist * t) * k, Math.sin(twist * t) * k];
    const now = plan.map(([x, z], i): Vec2 => {
      const [px, pz] = [x + (top[i]![0] - x) * t, z + (top[i]![1] - z) * t];
      return [px * c + pz * s, pz * c - px * s];
    });
    return grow(now, -inset);
  };

  const kinds = plot(spec, floors);
  const starts = [0, ...setbacks.map((s) => Math.round(s.at * floors)), floors];
  let shell = new Shell(outline(0), foot, !twist);
  for (let i = 0; i + 1 < starts.length; i++) {
    const [from, to] = [starts[i]!, starts[i + 1]!], y0 = foot + from * floorHeight;
    if (i > 0) {
      terrace(b, shell, y0);
      shell = new Shell(outline(setbacks.slice(0, i).reduce((a, s) => a + s.inset, 0)), y0, !twist);
    }
    part(b, shell, spec, kinds, from, to, foot, floorHeight);
    collidePrism(b, shell, y0, foot + to * floorHeight);
  }

  const roof = foot + height, c = typeof spec.crown === 'object' ? spec.crown : { kind: spec.crown ?? 'flat' };
  // The crown goes straight up from the last ring.
  const last = shell.ring(roof), cap = new Shell(() => last, roof), mid = extent(last);
  const high = crown(b, cap, roof, c, facade);
  const open = c.kind === 'flat' || c.kind === 'screen' || c.kind === 'blades';
  if (spec.helipad) b.at(mid.x, open ? roof + (c.kind === 'flat' ? 5 : 0) : high, mid.z, () => helipad(b, { r: Math.min(12, Math.min(mid.w, mid.d) * 0.36) }));
  if (spec.mast) {
    const at = open ? roof : c.kind === 'slope' ? (roof + high) / 2 - 0.5 : high - (c.kind === 'pyramid' ? 2.5 : 0.5);
    b.at(mid.x, at, mid.z, () => mast(b, { h: at === roof ? spec.mast! + high - roof : spec.mast }));
  }
  if (spec.windowCrane) {
    const f = frontOf(cap), p = cap.point(f, f.length * 0.25, roof, 0.4);
    b.at({ x: p[0], y: roof, z: p[2], ry: f.heading }, () => windowCrane(b));
  }
  if (spec.sign && b.lod < 2) sign(b, cap, roof, c.kind === 'screen' || c.kind === 'blades' ? high : roof, spec.sign);
  if (roof > 60 && open) for (const f of cap.faces.filter((q) => c.kind !== 'blades' || Math.abs(Math.cos(q.heading)) > 0.8).slice(0, 4)) {
    const p = cap.point(f, 0, c.kind === 'flat' ? roof + 1.3 : high - 0.1, -0.15);
    b.at(p[0], p[1], p[2], () => aviationLight(b));
  }
  return { roof, height: high + (spec.mast ?? 0), shell: cap };
}

type Kind = 'rooms' | 'plant' | number;

/** What every storey is: rooms, a technical storey, or the number of a garden. */
function plot(spec: TowerSpec, floors: number): Kind[] {
  const kinds = new Array<Kind>(floors).fill('rooms');
  for (const at of spec.mechanical ?? (floors >= 30 ? [0.52] : [])) kinds[Math.min(floors - 1, Math.round(at * floors))] = 'plant';
  spec.gardens?.forEach((g, i) => {
    const from = Math.round(g.at * floors);
    for (let k = from; k < Math.min(floors, from + (g.floors ?? 2)); k++) kinds[k] = i;
  });
  return kinds;
}

const HEADING: Record<Side, number> = { front: 0, left: Math.PI / 2, back: Math.PI, right: -Math.PI / 2 };
const looksTo = (f: Face, side: Side): boolean => Math.cos(f.heading - HEADING[side]) > 0.75;

/** Storeys `from`..`to` of a tower, split where their kind changes. */
function part(b: ModelBuilderApi, shell: Shell, spec: TowerSpec, kinds: readonly Kind[], from: number, to: number, foot: number, fh: number): void {
  const sides = Object.entries(spec.sides ?? {}) as Array<[Side, Facade]>, main = spec.facade ?? 'unitised';
  const groups: Array<[Facade, Face[]]> = [...sides.map(([side, f]): [Facade, Face[]] => [f, shell.faces.filter((q) => looksTo(q, side))])];
  groups.push([main, shell.faces.filter((f) => !groups.some(([, own]) => own.includes(f)))]);
  const dress = (floors: Floor[], skip: readonly Face[]): void => {
    for (const [facade, faces] of groups) skin(b, shell, floors, facadeOf(facade), faces.filter((f) => !skip.includes(f)));
  };
  for (let i = from; i < to;) {
    let j = i + 1;
    while (j < to && kinds[j] === kinds[i]) j++;
    const kind = kinds[i]!, stack = Array.from({ length: j - i }, (_, k): Floor => ({ y0: foot + (i + k) * fh, y1: foot + (i + k + 1) * fh }));
    if (kind === 'rooms') dress(stack, []);
    else if (kind === 'plant') louvres(b, shell, stack[0]!.y0, stack[stack.length - 1]!.y1);
    else {
      const g = spec.gardens![kind]!, cut = g.side ? shell.faces.filter((f) => looksTo(f, g.side!)) : shell.faces;
      if (cut.length < shell.faces.length) dress(stack, cut);
      skyGarden(b, shell, cut, stack[0]!.y0, stack[stack.length - 1]!.y1, g.depth);
    }
    i = j;
  }
}

/** Technical storey: dark wall with horizontal blades. */
function louvres(b: ModelBuilderApi, shell: Shell, y0: number, y1: number): void {
  const wall = new Sheet(), blades = new Sheet(), step = b.detail ? 0.42 : 1.3;
  for (const f of shell.faces) {
    patch(wall, shell, f, 0, f.length, y0, y1, 0, [0, y0, f.length, y1]);
    if (b.lod < 2) for (let y = y0 + 0.1; y < y1 - 0.2; y += step) belt(blades, shell, f, y, step * 0.3, 0.14);
  }
  b.mat('metal-painted', '#3c454b');
  wall.draw(b);
  b.mat('metal-painted', '#8a949a');
  blades.draw(b);
}

/** Roof of a lower part where the tower stands back. */
function terrace(b: ModelBuilderApi, shell: Shell, y: number): void {
  b.mat('plaza-stone');
  lid(b, shell, y);
  if (b.lod === 2) return;
  const rail = new Sheet();
  for (const f of shell.faces) belt(rail, shell, f, y - 0.3, 1.4, 0.12, { inner: -0.25 });
  for (const f of shell.faces) rear(rail, shell, f, y, () => y + 1.1, -0.25);
  b.mat('metal-painted', '#aab2b6');
  rail.draw(b);
}

function sign(b: ModelBuilderApi, shell: Shell, roof: number, top: number, s: NonNullable<TowerSpec['sign']>): void {
  const size = s.size ?? 3, f = frontOf(shell), y = top > roof + size ? (roof + top - size) / 2 : roof - size - 0.8, p = shell.point(f, f.length / 2, roof, 0.5);
  b.at({ x: p[0], y, z: p[2], ry: f.heading }, () => b.mat('lamp', s.color ?? '#f4f7ff').text(s.text, size, { depth: 0.3 }));
}

/** Hall and shop storeys under a tower. Returns the height of its roof. */
function drawPodium(b: ModelBuilderApi, tower: readonly Vec2[], o: PodiumSpec, lobby: LobbySpec): number {
  const plan = o.plan ? asPlan(o.plan) : grow(tower, o.margin ?? 9), h = lobby.h ?? 7, fh = o.floorHeight ?? 5, floors = o.floors ?? 2;
  groundHall(b, plan, { core: 0.6, ...lobby, h });
  const shell = new Shell(() => plan, h), roof = h + floors * fh;
  skin(b, shell, Array.from({ length: floors }, (_, i): Floor => ({ y0: h + i * fh, y1: h + (i + 1) * fh })), facadeOf(o.facade ?? { ...FACADES.fins, night: 0.38 }));
  const edge = new Sheet();
  for (const f of shell.faces) belt(edge, shell, f, roof - 0.3, 1.3, 0.3, { inner: -0.35 });
  for (const f of shell.faces) rear(edge, shell, f, roof, () => roof + 1, -0.35);
  b.mat('metal-painted', '#c3c9cd');
  edge.draw(b);
  if (o.garden === false) {
    b.mat('roof-felt');
    lid(b, shell, roof);
  } else roofGarden(b, shell, roof, new Shell(() => tower, roof));
  collidePrism(b, shell, h, roof);
  return roof;
}

/** Collision body of a part of a shell; hollow corners of an L or T are kept. */
export function collidePrism(b: ModelBuilderApi, shell: Shell, y0: number, y1: number): void {
  const [low, high] = [shell.ring(y0), shell.ring(y1)], n = low.length;
  const convex = low.every((p, i) => {
    const [q, r] = [low[(i + 1) % n]!, low[(i + 2) % n]!];
    return (q[0] - p[0]) * (r[1] - q[1]) - (q[1] - p[1]) * (r[0] - q[0]) <= 1e-6;
  });
  const points = [...low.map(([x, z]): Vec3 => [x, y0, z]), ...high.map(([x, z]): Vec3 => [x, y1, z])];
  if (convex) return void b.collide({ shape: 'hull', points: new Float32Array(points.flat()) });
  const indices = low.flatMap((_, i) => [i, (i + 1) % n, n + ((i + 1) % n), i, n + ((i + 1) % n), n + i]);
  b.collide({ shape: 'mesh', positions: new Float32Array(points.flat()), indices: new Uint32Array(indices) });
}
