import type { ModelBuilderApi } from '@contracts';
import { type Deck, type Ground, groundAt, type Stretch } from './deck.ts';
import { expansionJoint, guardRail, lampMasts, railing, soundWall } from './furniture.ts';
import { type GirderKind, girder } from './girders.ts';
import { abutment, type PierKind, piers } from './piers.ts';
import { slab } from './shapes.ts';

export type EdgeKind = 'guard' | 'railing' | 'sound' | 'parapet' | 'none';

export interface ViaductOptions extends Stretch {
  /** Distance of the piers; stretched a little so that the spans come out even. */
  span?: number;
  girder?: { kind?: GirderKind; depth?: number; haunch?: number; width?: number; color?: string; mat?: string };
  pier?: { kind?: PierKind; width?: number; thickness?: number; footing?: number; color?: string };
  ground?: Ground;
  /** Where the sea is: piers whose foot stands on a ground below this height get fenders. */
  water?: number;
  /** What stands at the edges; two values: left and right of the way. */
  edge?: EdgeKind | readonly [EdgeKind, EdgeKind];
  lamps?: 'edges' | 'median' | 'none';
  abutments?: 'both' | 'start' | 'end' | 'none';
  /** An expansion joint over every nth pier; 0 = none. */
  joints?: number;
  /** Where rails and lamp masts end, metres along the deck, if slip roads leave it before `to`. */
  railsTo?: number;
}

/** Road viaduct or approach ramp: girder, piers, abutments, edges, lamps and joints along a deck. */
export function viaduct(b: ModelBuilderApi, deck: Deck, opts: ViaductOptions = {}): void {
  const { from = 0, to = deck.length, ground = 0, railsTo = to, lamps = 'none', abutments = 'none', joints = 3 } = opts;
  const kind = opts.girder?.kind ?? 'box', n = Math.max(1, Math.round((to - from) / (opts.span ?? 36))), span = (to - from) / n;
  const depth = opts.girder?.depth ?? { aero: 3, box: 2.2, 'twin-box': 2.2, beams: 1.6, slab: 0.9, truss: 4 }[kind];
  girder(b, deck, { ...opts.girder, kind, depth, span, from, to });

  const ends = { both: [1, 1], start: [1, 0], end: [0, 1], none: [0, 0] }[abutments]!;
  const stations = Array.from({ length: n + 1 }, (_, i) => from + i * span).filter((_, i) => (i > 0 || !ends[0]) && (i < n || !ends[1]));
  const wet = (s: number): boolean => {
    const p = deck.at(s);
    return opts.water !== undefined && groundAt(ground, p[0], p[2]) < opts.water;
  };
  const drop = 0.14 + (opts.girder?.haunch ?? depth);
  for (const sea of [false, true]) piers(b, deck, stations.filter((s) => wet(s) === sea), { ...opts.pier, ground: sea ? opts.water! : ground, drop, fender: sea });
  if (ends[0]) abut(b, deck, from, ground, false);
  if (ends[1]) abut(b, deck, to, ground, true);

  const edges: readonly EdgeKind[] = typeof opts.edge === 'string' ? [opts.edge, opts.edge] : (opts.edge ?? ['guard', 'guard']);
  edges.forEach((e, i) => edge(b, deck, e, i === 0 ? -1 : 1, from, railsTo));
  const x = deck.width / 2 - 0.45;
  if (lamps === 'edges') for (const k of [-1, 1]) lampMasts(b, deck, { from, to: railsTo, x: k * x, arms: k > 0 ? 'left' : 'right', light: 2 });
  if (lamps === 'median') lampMasts(b, deck, { from, to, light: 2 });
  if (joints) for (let i = 0; i <= n; i += joints) expansionJoint(b, deck, { s: from + i * span + (i === 0 ? 0.3 : i === n ? -0.3 : 0) });
}

function abut(b: ModelBuilderApi, deck: Deck, s: number, ground: Ground, end: boolean): void {
  const p = deck.at(s), y = groundAt(ground, p[0], p[2]);
  b.at({ x: p[0], y, z: p[2], ry: deck.yaw(s) + (end ? Math.PI : 0) }, () => abutment(b, { width: deck.width, h: p[1] - y - 0.14 }));
}

function edge(b: ModelBuilderApi, deck: Deck, kind: EdgeKind, side: -1 | 1, from: number, to: number): void {
  const e = side * (deck.width / 2), at = { from, to };
  if (kind === 'none') return;
  // Concrete kerb with a fascia: covers the edge of the road surface.
  b.mat('concrete', '#bab6ac');
  const kerb = (h: number, w: number): void => deck.sweep(b, side > 0 ? slab(e - w, -0.5, e + 0.12, h) : slab(e - 0.12, -0.5, e + w, h), at);
  if (kind === 'parapet') kerb(0.95, 0.25);
  else kerb(0.18, 0.42);
  if (kind === 'guard') {
    guardRail(b, deck, { ...at, x: e - side * 0.3, side: -side as -1 | 1 });
    railing(b, deck, { ...at, x: e, h: 1.1, post: 3, collide: false });
  } else if (kind === 'railing') railing(b, deck, { ...at, x: e - side * 0.1, h: 1.2, style: 'bars' });
  else if (kind === 'sound') soundWall(b, deck, { ...at, x: e - side * 0.1, style: 'panel' });
}

/** Haliç Bridge of the O-1 motorway: long steel girders that swell over slender twin piers in the Golden Horn. */
export const HALIC_BRIDGE: ViaductOptions = {
  span: 90, girder: { kind: 'box', depth: 2.6, haunch: 4.6, mat: 'metal-painted', color: '#a6b0b3' }, pier: { kind: 'slender', width: 22, thickness: 2.6, color: '#b9bfbf' },
  water: 0, edge: 'guard', lamps: 'edges', abutments: 'both', joints: 5,
};

/** Railway or metro viaduct of concrete: U-shaped deck with ballast, parapets and twin piers. */
export const METRO_VIADUCT: ViaductOptions = { span: 30, girder: { kind: 'twin-box', depth: 2 }, pier: { kind: 'hammerhead' }, edge: 'parapet', joints: 4 };

/** Rails on sleepers along a deck, for models that bring their own track. `x` = middles of the tracks. */
export function tracks(b: ModelBuilderApi, deck: Deck, opts: Stretch & { x?: readonly number[]; bed?: 'ballast' | 'slab'; catenary?: boolean } = {}): void {
  const { x: middles = [-2.1, 2.1], bed = 'slab', catenary = true, from = 0, to = deck.length } = opts;
  for (const x of middles) {
    b.mat(bed === 'slab' ? 'concrete-dark' : 'gravel');
    deck.sweep(b, [[x - 1.5, 0], [x + 1.5, 0], [x + 1.25, 0.22], [x - 1.25, 0.22]], { from, to });
    if (b.lod === 2) continue;
    b.mat('steel', '#8d8a86');
    for (const k of [-0.7175, 0.7175]) deck.sweep(b, slab(x + k - 0.035, 0.22, x + k + 0.035, 0.38), { from, to });
    if (b.detail) b.mat(bed === 'slab' ? 'concrete' : 'wood-weathered').instances(deck.places(bed === 'slab' ? 1.3 : 0.65, { from, to, x, y: 0.2 }), () => b.box(2.3, 0.07, 0.24, { skip: 'b' }));
  }
  if (!catenary || b.lod === 2) return;
  const out = Math.max(...middles) + 1.9, hang = 5.1;
  b.instances(deck.places(40, { from, to }), () => {
    b.mat('metal-painted', '#7d868b').box(0.2, 6.8, 0.2, { x: out, skip: 'b' }).box(0.2, 6.8, 0.2, { x: -out, skip: 'b' }).box(out * 2, 0.16, 0.16, { y: 6.5 });
    for (const x of middles) b.box(0.05, 6.5 - hang, 0.05, { x: x + 0.3, y: hang, skip: 'tb' });
  });
  b.mat('black');
  for (const x of middles) {
    const poles = deck.places(40, { from, to, x });
    b.tube(poles.map((p) => [p.x, p.y + hang, p.z] as const), 0.012, { segments: 3 });
    for (let i = 1; i < poles.length; i++) b.cable([poles[i - 1]!.x, poles[i - 1]!.y + 6.3, poles[i - 1]!.z], [poles[i]!.x, poles[i]!.y + 6.3, poles[i]!.z], 0.9, 0.012, 8);
  }
}
