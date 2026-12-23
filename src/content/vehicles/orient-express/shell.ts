import type { ModelBuilderApi, Vec2 } from '@contracts';
import {
  bellows, bogie, buffers, carDoors, coupler, footboard, passage, railCar, torpedoVents, underfloor,
  type CarKind, type DoorSpec, type DoorStyle, type Hole, type Names, type ProfileCorner, type RailCarSpec, type Zone,
} from '@kit/rail/index.ts';

type B = ModelBuilderApi;

/** Over the bellows, body without them, and heights above the rail. */
export const CAR = 19.4, GAP = 0.6, L = CAR - GAP, H = L / 2, FLOOR = 1.3, CEILING = 3.34;
export const CREAM = '#eaddb8';

const SECTION: readonly ProfileCorner[] = [[1.38, 1.05], [1.45, 1.45, 0.4], [1.45, 3.05, 1], [1.39, 3.37, 0.2], [1.14, 3.72, 0.8], [0.6, 3.96, 0.8], [0, 4.02]];
export const WINDOW_Y: Vec2 = [2.22, 3];

const lines: Zone[] = [1.38, 2.04, 3.16].map((y) => ({ u: [-H - 2, H + 2], y: [y, y + 0.035], paint: 'brass' }));
const zones: Zone[] = [
  { u: [-H - 2, H + 2], y: [0, 1.14], paint: '#17181b' },
  { u: [-H - 2, H + 2], y: [2.09, 3.13], paint: CREAM },
  { u: [-H - 2, H + 2], y: [3.37, 9], paint: '#8a8d8f' },
  ...lines,
];
const doorStyle: DoorStyle = { y: [FLOOR - 0.02, 3.12], kind: 'plug', paint: 'paint', zones: [{ u: [-H - 2, H + 2], y: [2.09, 3.13], paint: CREAM }, ...lines], glass: { edge: 0.17, y: [2.24, 2.98], round: 0.12 }, inner: 'wood-dark#6b3a22' };

export interface CarOptions {
  id: string;
  /** Painted over the side: kind of the car and its number. */
  title: string;
  number: string;
  windows: ReadonlyArray<Hole>;
  /** Doorways besides the two at the ends. */
  doors?: readonly DoorSpec[];
  joins: { front?: boolean; rear?: boolean };
  furnish: (b: B, names: Names) => void;
}

/** Raised brass letters, medallions and numbers on both sides. */
function lettering(b: B, o: CarOptions): void {
  if (!b.detail) return;
  for (const s of [1, -1]) {
    const side = { ry: (-s * Math.PI) / 2 };
    b.mat('brass').text('ŞARK EKSPRESİ', 0.34, { x: s * 1.456, y: 1.56, ...side, depth: 0.014, weight: 0.17, spacing: 0.12 });
    b.text(o.title, 0.13, { x: s * 1.446, y: 3.215, ...side, depth: 0.01, weight: 0.2, spacing: 0.2 });
    for (const z of [-6.6, 6.6]) b.text(o.number, 0.17, { x: s * 1.456, y: 1.65, z, ...side, depth: 0.012, weight: 0.2 });
    for (const z of [-4.6, 4.6]) if (!o.doors) b.at({ x: s * 1.458, y: 1.73, z, rz: (-s * Math.PI) / 2 }, (m) => {
      m.torus(0.23, 0.022, { segments: 24 });
      for (let i = 0; i < 4; i++) m.at({ ry: (i * Math.PI) / 4 }, (q) => q.box(0.34, 0.014, 0.035));
    });
  }
}

function dress(b: B, o: CarOptions): void {
  for (const z of [-6.5, 6.5]) b.at(0, 0, z, (g) => bogie(g, { kind: 'freight', base: 2.4, r: 0.46 }));
  if (b.lod === 2) {
    // The far train keeps the length of its buffers.
    for (const [end, open] of [[-1, o.joins.front], [1, o.joins.rear]] as const) if (!open) b.mat('metal-painted', '#1d1e20').box(2.1, 0.3, 0.7, { y: 0.9, z: end * (H + 0.25) });
    return;
  }
  underfloor(b, { from: -3.6, to: 3.6, y: 1.05, w: 2.5, low: 0.4, paint: '#1d1e20' });
  torpedoVents(b, [-7, -4.2, -1.4, 1.4, 4.2, 7], 4.0, '#5f6263');
  for (const [end, open] of [[-1, o.joins.front], [1, o.joins.rear]] as const) b.at({ z: end * H, ry: end > 0 ? Math.PI : 0 }, (e) => {
    buffers(e, { y: 1.05 });
    coupler(e, 'hook', { y: 1.0 });
    if (!open && e.detail) e.mat('taillight').mirrorX((s) => s.box(0.16, 0.16, 0.03, { x: 1, y: 1.6, z: -0.04 }));
  });
  for (const s of [1, -1]) for (const e of [1, -1]) footboard(b, [s * 1.42, FLOOR - 0.06, e * (H - 0.6)], 0.9, { depth: 0.18, drop: 0.55 });
}

/** One carriage of the set: navy below, cream round the windows, brass lines, vestibules at both ends. */
export function carriage(o: CarOptions): CarKind {
  const spec: RailCarSpec = {
    shell: { length: L, profile: SECTION }, floor: FLOOR, ceiling: CEILING, paint: 'paint', zones,
    windows: o.windows, doors: [{ z: -H + 0.6, w: 0.8, leaves: 1 }, { z: H - 0.6, w: 0.8, leaves: 1 }, ...(o.doors ?? [])], doorStyle,
    gangway: { w: 1, h: 2, ...o.joins }, floorPaint: 'carpet#6e1f26', inner: 'wood-light#a86d3e', dado: 'wood-dark#6b3a22', glass: 'glass#8796a0',
    ceilingLook: { light: 'spots', color: '#ffd9a0', paint: 'wood-painted#ece2c8' },
    furnish: o.furnish,
    dress: (b) => {
      lettering(b, o);
      dress(b, o);
    },
  };
  return {
    kind: o.id, length: CAR, pivots: [-6.5, 6.5], doors: carDoors(spec),
    draw: (b, names) => {
      railCar(b, names, spec);
      if (b.lod === 2) return;
      for (const [end, open] of [[-1, o.joins.front], [1, o.joins.rear]] as const) if (open) b.at({ z: end * (H + GAP / 4) }, (m) => {
        bellows(m, { w: 1.7, h: 2.45, l: GAP / 2 + 0.04, y: FLOOR - 0.15, ribs: 3 });
        passage(m, { w: 1, h: 2, l: GAP / 2 + 0.02, y: FLOOR });
      });
    },
  };
}
