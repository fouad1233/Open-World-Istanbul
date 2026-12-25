import type { ModelBuilderApi, Vec2 } from '@contracts';
import {
  bellows, bogie, carDoors, coupler, destinationDisplay, dip, footboard, grabPole, handrail, handStraps, lineMap, pantograph,
  passage, railCar, railMirror, roofFairing, roofUnit, seatRow, underfloor,
  type CabSpec, type CarKind, type DoorStyle, type Names, type ProfileCorner, type RailCarSpec, type Zone,
} from '@kit/rail/index.ts';

type B = ModelBuilderApi;

/** Half unit over the couplers, bogie centres, and the floor above the rail: the line has raised platforms. */
const CAR = 14.8, GAP = 0.5, L = CAR - GAP, H = L / 2, FLOOR = 1, CEILING = 3.12;
const RED = '#c4202b', NAVY = '#1d2a4a';
const SECTION: readonly ProfileCorner[] = [[1.22, 0.56], [1.3, 0.85, 0.3], [1.325, 1.7, 2.2], [1.3, 2.95, 1.6], [1.17, 3.34, 0.35], [0.7, 3.52, 0.6], [0, 3.56]];
const GLASS: Vec2 = [FLOOR + 0.92, 2.9];
const STOPS = ['Topkapı', 'Fetihkapı', 'Vatan', 'Edirnekapı', 'Şehitlik', 'Demirkapı', 'Topçular', 'Sultançiftliği', 'Mescid-i Selam'];
const DOORS = [-2.7, 3.5];
const BOGIES = [-4.6, 4.9];

const doorStyle: DoorStyle = { y: [FLOOR - 0.02, FLOOR + 2.02], kind: 'plug', paint: RED, zones: [], glass: { edge: 0.1, y: [FLOOR + 0.35, FLOOR + 1.86], round: 0.08 }, inner: '#dfe2e3' };

const zones = (from: number): Zone[] => [
  { u: [-H - 9, H], y: [0, FLOOR - 0.1], paint: '#3a4046' },
  { u: [-H - 9, H], y: [FLOOR - 0.1, FLOOR + 0.34], paint: RED },
  { u: [-H - 9, H], y: [FLOOR + 0.4, FLOOR + 0.48], paint: NAVY },
  { u: [from, H], y: [GLASS[0] - 0.08, GLASS[1] + 0.07], paint: '#14171a' },
];

const cab: CabSpec = {
  screen: { x: 1.04, y: [FLOOR + 0.82, 3.02], round: 0.18 },
  fields: [{ x: [0, 1.22], y: [FLOOR + 0.7, 3.2], paint: '#14171a' }, { x: [0, 1.4], y: [FLOOR - 0.1, FLOOR + 0.34], paint: RED }],
  lamps: [{ at: [0.9, FLOOR + 0.53], size: [0.44, 0.17], lamps: ['head', 'tail'], brow: true }],
  display: { text: 'T4 MESCİD-İ SELAM', w: 1.4, h: 0.17, y: 2.9 }, wall: 1.65, seat: [0, 1.15], desk: { w: 1.75, at: 0.92, h: 0.8 },
  wipers: [{ x: 0.42, y: FLOOR + 0.83, long: 0.9, angle: 1.1 }],
};

function saloon(b: B, names: Names): void {
  const bays: Vec2[] = [[-H + 1.75, DOORS[0]! - 0.7], [DOORS[0]! + 0.7, DOORS[1]! - 0.7], [DOORS[1]! + 0.7, H - 0.15]];
  for (const [a, c] of bays) {
    const n = Math.floor((c - a) / 0.85);
    for (let i = 0; i < n; i++) for (const s of [1, -1]) b.at({ x: s * 0.78, y: FLOOR, z: a + (i + 0.55) * ((c - a) / n), ry: i % 2 ? Math.PI : 0 }, (r) => seatRow(r, names, { style: 'cloth', count: 2, pitch: 0.46, paint: '#39455c', pad: 'fabric#8a1f2a' }));
  }
  for (const z of DOORS) for (const s of [1, -1]) {
    grabPole(b, [s * 0.42, FLOOR, z - 0.72], CEILING - FLOOR, { paint: '#e8b321' });
    names.mark(b, 'stand', [s * 0.4, FLOOR, z + 0.2 * s], (s * Math.PI) / 2);
  }
  for (const s of [1, -1]) {
    handrail(b, [[s * 0.62, CEILING - 0.18, -H + 1.9], [s * 0.62, CEILING - 0.18, H - 0.2]]);
    handStraps(b, [s * 0.62, CEILING - 0.19], -H + 2.2, H - 0.5, { step: 0.55 });
    b.at({ x: s * 1.08, y: CEILING - 0.3, z: 0.4, ry: (s * Math.PI) / 2 }, (m) => lineMap(m, 2.4, STOPS, { color: RED, title: 'T4', h: 0.2 }));
  }
  b.at({ y: CEILING - 0.32, z: -H + 1.72, ry: Math.PI }, (d) => destinationDisplay(d, 'T4 · TOPKAPI', 0.9, 0.13));
}

/** Bogies in the open, steps under the high doors, equipment on the roof. */
function dress(b: B, collector: boolean): void {
  for (const z of BOGIES) b.at(0, 0, z, (g) => bogie(g, { base: 1.8, r: 0.36 }));
  if (b.lod < 2) underfloor(b, { from: -2.9, to: 3.2, y: 0.56, w: 2.3, low: 0.22 });
  b.at(0, 0, -H + 0.12, (c) => coupler(c, 'auto', { y: 0.62, reach: 0.34 }));
  if (b.lod === 2) return;
  dip(b, '#2b2f33').box(2.2, 0.3, 0.45, { y: 0.4, z: -H + 0.45, bevel: b.detail ? 0.07 : 0 });
  for (const s of [1, -1]) for (const z of DOORS) footboard(b, [s * 1.3, FLOOR - 0.04, z], 1.3, { depth: 0.14, drop: 0.3 });
  b.at(0, 3.5, 0.6, (r) => roofUnit(r, 1.7, 3, 0.24, { fans: 2, paint: '#b6bcc0' }));
  b.at(0, 3.5, 0, (r) => roofFairing(r, 1.5, 2.6, 0.2, '#dfe2e3', 4.6));
  if (collector) b.at({ y: 3.54, z: -3.4 }, (p) => pantograph(p, { up: 1.3, w: 1.5, paint: '#3b3f44' }));
  if (!b.detail) return;
  for (const s of [1, -1]) {
    b.at({ x: s * 1.28, y: 2.35, z: -H + 1.05 }, (m) => m.at({ ry: s > 0 ? 0 : Math.PI }, (q) => railMirror(q)));
    b.sign('T4', 0.34, 0.26, { x: s * 1.335, y: 1.52, z: -H + 1.6, ry: (-s * Math.PI) / 2, background: NAVY, color: '#ffffff', glow: 0.3 });
  }
}

/** One half of an articulated unit: cab to -Z, bellows to the other half behind. `collector` carries the pantograph. */
export function halfUnit(collector: boolean): CarKind {
  const windows = [[-H + 1.78, DOORS[0]! - 0.82], [DOORS[0]! + 0.82, -0.12], [0.02, DOORS[1]! - 0.82], [DOORS[1]! + 0.82, H - 0.2]] as const;
  const spec: RailCarSpec = {
    shell: { length: L, profile: SECTION, front: { depth: 0.95, power: 3.6, rake: [[0.56, 0.22], [1.1, 0.02], [1.9, 0], [2.6, 0.2], [3.2, 0.48], [3.56, 0.85]] } },
    floor: FLOOR, ceiling: CEILING, paint: 'paint', zones: zones(-H + 0.95), front: cab, gangway: { w: 1.4, h: 2, rear: true },
    windows: windows.map(([a, c]) => ({ u: [a, c] as const, y: GLASS, round: 0.1 })),
    doors: DOORS.map((z) => ({ z, w: 1.3 })), doorStyle, floorPaint: 'terrazzo#6c737a', inner: '#e8eaea', dado: '#d3d7d9',
    furnish: saloon, dress: (b) => dress(b, collector),
  };
  return {
    kind: collector ? 'powered' : 'plain', length: CAR, pivots: [BOGIES[0]!, BOGIES[1]!], doors: carDoors(spec),
    draw: (b, names) => {
      railCar(b, names, spec);
      if (b.lod < 2) b.at({ z: H + GAP / 4 }, (m) => {
        bellows(m, { w: 2.2, h: 2.5, l: GAP / 2 + 0.04, y: FLOOR - 0.2, ribs: 3 });
        passage(m, { w: 1.4, h: 2, l: GAP / 2 + 0.02, y: FLOOR });
      });
    },
  };
}
