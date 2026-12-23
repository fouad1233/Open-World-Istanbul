import type { ModelBuilderApi, Vec2 } from '@contracts';
import { carDoors, railCar, type CabSpec, type RailCarSpec } from './car.ts';
import type { DoorStyle } from './doors.ts';
import type { Names } from './names.ts';
import type { Paint } from './paint.ts';
import type { ProfileCorner } from './profile.ts';
import { wheelset } from './running-gear.ts';
import { grabPole, handrail, handStraps, lineMap, seatRow } from './saloon.ts';
import { couple, type RailSet } from './set.ts';

type B = ModelBuilderApi;

export interface FunicularOptions {
  /** Rise per metre of track. The floor steps are level on this slope. */
  slope?: number;
  /** Length of one car and number of its landings, each with a doorway. */
  length?: number;
  landings?: number;
  cars?: number;
  body?: Paint;
  accent?: Paint;
  dark?: Paint;
  seat?: Paint;
  name?: string;
  stops?: readonly string[];
}

const SECTION: readonly ProfileCorner[] = [[1.2, 0.5], [1.27, 0.85, 0.6], [1.28, 1.4, 3], [1.24, 2.7, 2], [1.08, 3.16, 0.4], [0.6, 3.32, 0.8], [0, 3.35]];
const FLOOR = 0.86, CEILING = 3.02;

/**
 * Car of a cable railway. In the model the track is level: the posts lean and the landings tilt so that everything is upright once the
 * car is pitched up by `atan(slope)`, front uphill. A carrying wheel set stands under each end, the cable clamp in the middle.
 */
export function funicular(o: FunicularOptions = {}): RailSet {
  const { slope = 0.13, length = 16, landings = 4, cars = 1, body = 'paint', accent = '#b3161d', dark = '#26282c', seat = '#8a2a2a', name = 'TÜNEL', stops = ['Karaköy', 'Beyoğlu'] } = o;
  const h = length / 2, usable = length - 3, step = usable / landings, centre = (i: number): number => -usable / 2 + (i + 0.5) * step, tilt = Math.atan(slope), door = Math.min(1.3, step * 0.45);
  const lift = (step / 2) * slope, doorStyle: DoorStyle = { y: [FLOOR - 0.02, FLOOR + 1.94], kind: 'plug', paint: accent, zones: [], glass: { edge: 0.1, y: [FLOOR + 0.5, FLOOR + 1.78], round: 0.08 }, inner: '#dfe0dd' };
  const cab = (y: number): CabSpec => ({
    floor: y,
    screen: { x: 1.02, y: [1.72, 2.88], round: 0.16 }, fields: [{ x: [0, 1.4], y: [1.6, 3], paint: '#111316' }],
    lamps: [{ at: [0.86, 1.2], size: [0.4, 0.16], lamps: ['tail', 'head'], brow: true }], display: { text: name, w: 1.1, h: 0.18, y: 2.76 }, wall: 1.35, seat: [0.55, 0.95], desk: { w: 1.7, at: 0.8, h: 0.8 },
  });
  const nose = { depth: 0.8, power: 3, rake: [[0.5, 0.14], [0.95, 0], [1.6, 0.05], [2.4, 0.2], [3, 0.42], [3.35, 0.78]] as Vec2[] };
  const spec: RailCarSpec = {
    shell: { length, profile: SECTION, front: nose, rear: nose, lean: -slope }, floor: FLOOR - lift - 0.02, ceiling: CEILING, ownFloor: true, paint: body, doorStyle,
    zones: [{ u: [-h - 5, h + 5], y: [0, 0.78], paint: dark }, { u: [-h - 5, h + 5], y: [1.44, 1.52], paint: accent }, { u: [-h + 0.8, h - 0.8], y: [1.6, 2.82], paint: '#15181b' }],
    front: cab(FLOOR - lift), rear: cab(FLOOR + lift), inner: '#ecebe6', dado: '#d5d3cb', doors: Array.from({ length: landings }, (_, i) => ({ z: centre(i), w: door })),
    windows: Array.from({ length: landings + 1 }, (_, i) => {
      const a = i === 0 ? -h + 1.45 : centre(i - 1) + door / 2 + 0.12, c = i === landings ? h - 1.45 : centre(i) - door / 2 - 0.12;
      return { u: [a, c] as const, y: [1.68, 2.74] as const, round: 0.09 };
    }),
    furnish: (b, names) => {
      for (let i = 0; i < landings; i++) landing(b, names, { z: centre(i), step, tilt, slope, seat, door, last: i === 0 });
      // Level pieces in the cabs.
      for (const [z, y] of [[-h + 0.88, FLOOR - lift], [h - 0.88, FLOOR + lift]] as const) {
        if (b.detail) b.mat('rubber', '#3a3d41').box(1.9, 0.06, 1.24, { y: y - 0.06, z: z - y * slope });
        b.collideBox(2.4, 0.2, 1.4, { y: y - 0.2, z: z - y * slope });
      }
      handrail(b, [[0, CEILING - 0.14, -usable / 2], [0, CEILING - 0.14, usable / 2 + 0.3]], '#e8b321');
      handStraps(b, [0, CEILING - 0.15], -usable / 2 + 0.2, usable / 2, { step: 0.5 });
      for (const s of [1, -1]) b.at({ x: s * 1.08, y: 2.8, z: centre(1) - 2.8 * slope, ry: (s * Math.PI) / 2 }, (m) => lineMap(m, 0.9, stops, { color: accent, title: 'F', h: 0.18 }));
    },
    dress: (b) => {
      for (const z of [-h + 2.4, h - 2.4]) b.at(0, 0, z, (w) => {
        wheelset(w, { r: 0.34 });
        if (w.lod < 2) w.mat('metal-painted', '#2c2e31').mirrorX((s) => s.box(0.14, 0.3, 0.9, { x: 0.9, y: 0.3 }));
      });
      if (b.lod < 2) b.mat('metal-painted', '#36393d').box(1.4, 0.34, length * 0.62, { y: 0.2 }).mat('steel').box(0.18, 0.16, 1.3, { y: 0.06 });
    },
  };
  return couple(`funicular ${name} ${length} ${cars} ${body} ${accent}`, Array.from({ length: cars }, () => ({ kind: 'car', length: length + 0.3, pivots: [-h + 2.4, h - 2.4] as const, doors: carDoors(spec), draw: (b, names) => railCar(b, names, spec) })));
}

/** One level landing with a step down to the next one, seats and poles; everything upright on the slope. */
function landing(b: B, names: Names, o: { z: number; step: number; tilt: number; slope: number; seat: Paint; door: number; last: boolean }): void {
  const long = o.step / Math.cos(o.tilt), rise = o.step * o.slope;
  b.at({ y: FLOOR, z: o.z - FLOOR * o.slope, rx: -o.tilt }, (f) => {
    f.collideBox(2.44, 0.2, long, { y: -0.2 });
    if (f.detail) {
      f.mat('metal-plate', '#7f868b').box(2.4, 0.05, long, { y: -0.05 });
      // The riser belongs to the upper edge of the landing below: the front of a landing is the lower side of the next step.
      if (!o.last) f.mat('metal-painted', '#5b6167').box(2.4, rise, 0.03, { y: 0, z: -long / 2 }).mat('line-yellow').box(2.4, 0.014, 0.07, { y: rise - 0.008, z: -long / 2 - 0.02 });
    }
    const bay = (o.step - o.door) / 2;
    for (const s of [1, -1]) for (const e of [1, -1]) if (bay > 0.5) f.at({ x: s * 0.92, z: e * (o.door / 2 + bay * 0.55), ry: (s * Math.PI) / 2 }, (r) => seatRow(r, names, { style: 'shell', paint: o.seat, count: Math.max(1, Math.floor((bay - 0.05) / 0.45)), pitch: 0.45, leg: false }));
    grabPole(f, [0.35, 0, 0], CEILING - FLOOR - 0.02, { paint: '#e8b321' });
    grabPole(f, [-0.35, 0, 0], CEILING - FLOOR - 0.02, { paint: '#e8b321' });
    for (const s of [1, -1]) names.mark(f, 'stand', [s * 0.55, 0, 0.3 * s], (s * Math.PI) / 2);
  });
}

/** The old underground funicular between Karaköy and Beyoğlu: one 16 m car. */
export const tunelCar = (o: FunicularOptions = {}): RailSet => funicular({ slope: 0.13, length: 16, landings: 4, name: 'TÜNEL', ...o });

/** The steeper funicular between Kabataş and Taksim: two coupled cars. */
export const kabatasCar = (o: FunicularOptions = {}): RailSet => funicular({ slope: 0.22, length: 13.5, landings: 4, cars: 2, accent: '#1f5fa8', dark: '#22324a', seat: '#2f5f9e', name: 'TAKSİM', stops: ['Kabataş', 'Taksim'], ...o });
