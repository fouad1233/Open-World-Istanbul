/** A whole car from one description: body, face, lamps, wheels, cabin and small parts. */
import type { ModelBuilderApi } from '@contracts';
import { bodyPanels, Panels, type PanelPlan, type Zone } from './body.ts';
import { cabin, cabinPlan, type CabinLook, type CabinPlan } from './cabin.ts';
import { aerial, doorMirror, exhausts, wipers, type MirrorStyle } from './details.ts';
import { bonnet, boot, doors, type HandleStyle } from './doors.ts';
import { badge, bumperSeams, grille, grilleLoop, plateOn, type BadgeShape, type GrilleShape } from './face.ts';
import { headlamps, taillamps, wrapLoop, type LampShape, type WrapPoint } from './lamps.ts';
import { plateNumber } from './lettering.ts';
import { scoop, scoopLoop, type Scoop } from './race.ts';
import { CarBody, type CarShape } from './shape.ts';
import { onSurface } from './surface.ts';
import { wheels, type WheelLook } from './wheels.ts';

/** Everything that makes one car model. Only `shape`, `wheels`, `head` and `tail` are required. */
export interface CarSpec {
  shape: CarShape;
  panels?: Partial<PanelPlan>;
  /** Doors on each side; default 2. */
  doors?: 0 | 1 | 2;
  wheels: WheelLook;
  rearWheels?: Partial<WheelLook>;
  head: readonly LampShape[];
  tail: readonly LampShape[];
  grilles?: readonly GrilleShape[];
  /** Scoops and vents in the flanks. */
  scoops?: readonly Scoop[];
  /** Where the bumper seams meet the lamps, as `[a, y]`; null = none. */
  seams?: { front?: readonly WrapPoint[] | null; rear?: readonly WrapPoint[] | null };
  mirror?: MirrorStyle;
  mirrorPaint?: string;
  handle?: HandleStyle;
  /** Height of the plates; null = none. `rearOnBoot` lets the rear plate swing with the lid. */
  plates?: { front?: number | null; rear?: number | null; rearOnBoot?: boolean; twoLines?: boolean; series?: string };
  badge?: { shape: BadgeShape; front?: number; rear?: number; size?: number; color?: string };
  exhaust?: { x: number; y: number; style?: 'single' | 'pair' | 'twin' | 'square' | 'hidden'; r?: number } | null;
  aerial?: 'fin' | 'whip' | null;
  wipers?: number;
  /** null = black glass and no interior, for closed bodies. */
  cabin?: { rows?: 1 | 2 | 3 | 4; kind?: 'bucket' | 'sport'; look?: CabinLook } | null;
  /** Mid or rear engine: luggage lies under the front lid. */
  engine?: 'front' | 'rear';
  /**
   * Strips, stripes, numbers and lettering on the metal of the right side; the kit mirrors it (`side` = -1 on the left).
   * Runs once for the body and once for every door and lid; `sideStrip`, `stripes`, `wallText` and `doorNumber` then draw only what that part carries.
   */
  decor?: (b: ModelBuilderApi, p: Panels, side: 1 | -1) => void;
  /** Parts in model coordinates, on the body or on what swings with a door or lid. */
  extra?: (b: ModelBuilderApi, p: Panels) => void;
  bonnetExtra?: (b: ModelBuilderApi, p: Panels) => void;
  bootExtra?: (b: ModelBuilderApi, p: Panels) => void;
  doorExtra?: (b: ModelBuilderApi, p: Panels, door: { row: number; side: 1 | -1 }) => void;
}

const bodies = new WeakMap<CarShape, CarBody>();

/** Surfaces of a drawing; computed once per shape. */
export function carBody(shape: CarShape): CarBody {
  let c = bodies.get(shape);
  if (!c) bodies.set(shape, (c = new CarBody(shape)));
  return c;
}

/** Panel division that fits the shape: two doors per side and a boot unless told otherwise. */
export function panelPlan(car: CarBody, change: Partial<PanelPlan> = {}, doorsPerSide: 0 | 1 | 2 = 2): PanelPlan {
  const s = car.shape, c = s.cabin, first = s.frontAxle + car.arch[0] + 0.13;
  const last = Math.min(s.rearAxle - 0.19, c.roofEnd - 0.02, doorsPerSide === 1 ? first + 1.32 : 99);
  const long = change.rear === 'hatch';
  return {
    doors: doorsPerSide === 0 ? [] : doorsPerSide === 1 ? [first, last] : [first, (first + last) / 2 + 0.12, last],
    rear: 'boot', bonnetWidth: s.width * 0.41, bootWidth: s.width * (long ? 0.36 : 0.335), bootSill: s.height * 0.42,
    doorLean: -0.3, glassEnd: long ? [c.roofEnd + 0.14, c.roofEnd - 0.14] : [last + 0.24, last - 0.35], glassBand: [0.06, 0.89], glassSplits: [], blind: 'none',
    frame: 'paint', pillar: 'black', glassTrim: null, cladding: ['black', 0], archTrim: ['black', 0], roof: 'paint', trim: '#4a4844',
    pillars: [0.085, 0.16], frameless: false, open: false, ...change,
  };
}

/** Draws a car. `plate` overrides the number made from the seed. */
export function car(b: ModelBuilderApi, spec: CarSpec, opts: { plate?: string } = {}): Panels {
  const body = carBody(spec.shape), p = new Panels(b, body, panelPlan(body, spec.panels, spec.doors));
  const S = body.wall.plan.length;
  const grilles = spec.grilles ?? [];
  const openings = b.detail ? [
    ...spec.head.map((l) => wrapLoop(p, 'nose', l.shape, l.round)), ...spec.tail.map((l) => wrapLoop(p, 'tail', l.shape, l.round)), ...grilles.map((g) => grilleLoop(p, g)), ...(spec.scoops ?? []).map((q) => scoopLoop(p, q)),
  ] : [];
  bodyPanels(b, p, openings);
  for (const g of grilles) grille(b, p, g);
  for (const q of spec.scoops ?? []) scoop(b, p, q);
  for (const l of spec.head) headlamps(b, p, l);
  for (const l of spec.tail) taillamps(b, p, l, 'body');
  const plates = spec.plates ?? {}, number = opts.plate ?? plateNumber(b, { series: plates.series });
  if (plates.front !== null) plateOn(b, p, 'nose', plates.front ?? 0.4, number);
  const rearPlate = (c: ModelBuilderApi): void => {
    if (plates.rear !== null) plateOn(c, p, 'tail', plates.rear ?? spec.shape.height * 0.5, number, { twoLines: plates.twoLines });
  };
  if (!plates.rearOnBoot) rearPlate(b);
  const mark = (c: ModelBuilderApi, u: number, y: number): void => {
    if (!spec.badge) return;
    const { wall } = body, [uu, v] = u === 0 ? wall.nose(0, y) : wall.tail(0, y);
    onSurface(c, wall, uu, v, (d) => d.at({ y: 0 }, (e) => badge(e, spec.badge!.shape, spec.badge!.size, spec.badge!.color)), 0.002);
  };
  if (spec.badge?.front) mark(b, 0, spec.badge.front);
  const decor = (c: ModelBuilderApi, zone: Zone, on?: 1 | -1): void => {
    p.zone = zone;
    // Doors are drawn side by side already.
    if (on) spec.decor?.(c, p, on);
    else c.mirrorX((d, side) => spec.decor?.(d, p, side));
    p.zone = 'all';
  };
  doors(b, p, {
    handle: spec.handle,
    extra: (c, door) => {
      if (door.row === 0) doorMirror(c, p, spec.mirror ?? 'modern', spec.mirrorPaint);
      decor(c, door.row, door.side);
      spec.doorExtra?.(c, p, door);
    },
  });
  if (!b.detail || p.plan.doors.length < 2) b.mirrorX((c) => doorMirror(c, p, spec.mirror ?? 'modern', spec.mirrorPaint));
  bonnet(b, p, { engine: spec.engine === 'rear' ? 'luggage' : 'block', extra: (c) => {
    decor(c, 'bonnet');
    spec.bonnetExtra?.(c, p);
  } });
  boot(b, p, openings, (c) => {
    for (const l of spec.tail) taillamps(c, p, l, 'boot');
    if (plates.rearOnBoot) rearPlate(c);
    if (spec.badge?.rear) mark(c, S, spec.badge.rear);
    if (b.detail) decor(c, 'boot');
    spec.bootExtra?.(c, p);
  });
  bumperSeams(b, p, spec.seams?.front ?? null, spec.seams?.rear ?? null);
  wheels(b, spec.shape, spec.wheels, spec.rearWheels);
  if (spec.wipers !== 0) wipers(b, p, undefined, spec.wipers ?? 2);
  if (spec.exhaust) exhausts(b, p, spec.exhaust, spec.exhaust.style, spec.exhaust.r);
  if (spec.aerial !== null && !p.plan.open) aerial(b, p, spec.shape.cabin.roofEnd - 0.12, spec.aerial ?? 'fin');
  if (spec.cabin !== null) cabin(b, p, specCabin(spec), spec.cabin?.look);
  decor(b, b.detail ? 'body' : 'all');
  spec.extra?.(b, p);
  return p;
}

/** Seating of a car description; the vehicle definition uses the same one. */
export function specCabin(spec: CarSpec): CabinPlan {
  return cabinPlan(carBody(spec.shape), spec.cabin?.rows ?? 2, spec.cabin?.kind);
}
