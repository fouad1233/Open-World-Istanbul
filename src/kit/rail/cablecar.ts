import type { ModelBuilderApi } from '@contracts';
import { FAR_GLASS } from './car.ts';
import { doorLeaves, type DoorSpec, type DoorStyle } from './doors.ts';
import { Names } from './names.ts';
import type { Paint } from './paint.ts';
import { seatRow } from './saloon.ts';
import { sheet, type Hole, type Zone } from './sheet.ts';
import { RailShell, type Side } from './shell.ts';

type B = ModelBuilderApi;

export interface CableCabinOptions {
  /** Places: 8 = the round cabins up to the Pierre Loti hill, 6 = the smaller ones over Maçka valley. */
  seats?: 6 | 8;
  body?: Paint;
  accent?: Paint;
  number?: string;
  names?: Names;
}

/** Height of the haul rope over the floor of the cabin. */
export const CABLE_CABIN = { rope: 4.35, floor: 0.12 } as const;

/** Cabin of a cable car, standing on y = 0, travelling to -Z; the rope runs through the anchor `grip`. Benches face each other. */
export function cableCabin(b: B, o: CableCabinOptions = {}): void {
  const { seats = 8, body = 'paint', accent = '#c8202c', number = '7', names = new Names() } = o, k = seats === 8 ? 1 : 0.84, L = 2.1 * k, w = 0.94 * k, top = 2.22, floor = CABLE_CABIN.floor;
  const end = { depth: 0.62 * k, power: 2.9, rake: [[0.06, 0.16], [0.5, 0.02], [1, 0], [1.7, 0.12], [2.1, 0.36], [2.22, 0.55]] as Array<[number, number]> };
  const shell = new RailShell({ length: L, profile: [[w * 0.78, 0.06], [w * 0.96, 0.5, 0.7], [w, 1, 1.4], [w * 0.88, 1.85, 1], [w * 0.7, 2.14, 0.2], [0, top]], front: end, rear: end }, b.lod);
  const [u0, u1] = shell.range, doorW = 0.78 * k, y = [0.72, 1.86] as const;
  const zones: Zone[] = [{ u: [u0, u1], y: [0.56, 0.64], paint: accent }, { u: [u0, u1], y: [1.93, 2.0], paint: accent }];
  const doors: DoorSpec[] = [{ z: 0, w: doorW, side: 1 }], style: DoorStyle = { y: [0.14, 1.92], kind: 'plug', paint: body, zones, glass: { edge: 0.07, y, round: 0.08 }, tint: 'glass#7894a0', inner: '#d5d8d9' };
  const windows = (side: Side): Hole[] => [
    { u: [u0 - 1, shell.atX(w * 0.72)], y, round: 0.16 }, { u: [shell.atX(w * 0.72, 'rear'), u1 + 1], y, round: 0.16 },
    { u: [shell.atX(w * 0.8), -doorW / 2 - 0.06], y, round: 0.09 }, { u: [doorW / 2 + 0.06, shell.atX(w * 0.8, 'rear')], y, round: 0.09 }, ...(side < 0 ? [{ u: [-doorW / 2 + 0.04, doorW / 2 - 0.04] as const, y, round: 0.09 }] : []),
  ];
  for (const side of [1, -1] as Side[]) {
    if (b.lod === 2) {
      sheet(b, shell, side, { u: [u0, u1], y: [0.06, top], paint: body, holes: [{ u: [u0 - 1, u1 + 1], y }], blind: FAR_GLASS });
      continue;
    }
    const gap: Hole[] = side > 0 && b.detail ? [{ u: [-doorW / 2, doorW / 2], y: style.y, glass: null }] : side > 0 ? [{ u: [-doorW / 2 + 0.07, doorW / 2 - 0.07], y }] : [];
    sheet(b, shell, side, { u: [u0, u1], y: [0.06, top], paint: body, zones, holes: [...windows(side), ...gap], thick: 0.04, glass: 'glass#7894a0', blind: FAR_GLASS });
    if (b.detail) sheet(b, shell, side, { u: [u0, u1], y: [0.1, 2.16], paint: '#dfe2e2', holes: [...windows(side), ...gap].map((h) => ({ ...h, glass: null })), inset: 0.04, inside: true });
  }
  doorLeaves(b, names, shell, doors, style);
  if (b.lod < 2) {
    b.mat('metal-plate', '#7d8489').extrude(shell.plan(0.4, 0.05), 0.05, { y: floor - 0.05 }).mat('metal-painted', '#2d3033').extrude(shell.plan(0.06, 0.01), 0.03, { y: 0.05 });
    // Rubber bumper that glides along the platform edge.
    b.mat('rubber').sweep([[0, 0], [0.05, 0.03], [0.05, 0.09], [0, 0.12]], shell.plan(0.5).map(([x, z]): [number, number, number] => [x, 0.42, z]).reverse(), { closed: true });
  }
  for (const s of [1, -1]) b.at({ y: floor, z: s * (L / 2 - 0.47 * k), ry: s > 0 ? 0 : Math.PI }, (r) => seatRow(r, names, { style: 'shell', count: seats === 8 ? 4 : 3, pitch: seats === 8 ? 0.38 : 0.44, paint: '#2c4a63', leg: true }));
  names.mark(b, 'stand', [0.1, floor, 0], Math.PI / 2);
  hanger(b, top);
  if (b.detail) shell.on(b, shell.atX(0), 0.34, 1, (m) => m.sign(number, 0.24, 0.2, { y: -0.1, z: -0.006, background: accent.startsWith('#') ? accent : '#c8202c', color: '#ffffff', glow: 0 }));
  if (b.detail) b.mat('led-white', '#fff0d8').cylinder(0.11, 0.015, { y: 2.13, segments: 16 });
  b.light([0, 1.95, 0], { color: '#ffe6c0', intensity: 5, range: 4, when: 'night' });
  b.collideBox(w * 1.9, 0.12, L * 0.94, { y: 0 }).collideBox(w * 1.7, 0.1, L * 0.8, { y: 2.12 }).collideBox(0.08, 2, L * 0.9, { x: -w + 0.06, y: floor });
  for (const s of [1, -1]) b.collideBox(w * 1.7, 2, 0.08, { y: floor, z: s * (L / 2 - 0.06) }).collideBox(0.08, 2, (L - doorW) / 2 - 0.1, { x: w - 0.06, y: floor, z: (s * (L + doorW)) / 4 });
}

/** Arm from the roof to the rope, bent to one side so that it clears the towers, with spring grip and running wheels. */
function hanger(b: B, top: number): void {
  const rope = CABLE_CABIN.rope;
  b.mat('metal-painted', '#8d959a').tube([[0, top - 0.05, 0], [0, top + 0.35, 0], [0.42, top + 0.75, 0], [0.42, rope - 0.35, 0], [0.12, rope - 0.02, 0]], 0.05, { segments: 8, elbow: 0.2 });
  b.anchor('grip', [0, rope, 0]);
  if (b.lod === 2) return;
  b.box(0.5, 0.05, 0.9, { y: top - 0.02 }).mirrorX((s) => s.box(0.05, 0.12, 0.05, { x: 0.2, y: top }));
  if (!b.detail) return;
  b.mat('steel').box(0.16, 0.12, 0.5, { x: 0.06, y: rope - 0.06, bevel: 0.02 }).mat('metal-painted', '#c9a227').at({ x: 0.2, y: rope - 0.02, z: 0.1, rx: Math.PI / 2 }, (c) => c.cylinder(0.055, 0.3, { y: -0.15, segments: 10 }));
  b.mat('rubber');
  for (const z of [-0.22, 0.22]) b.at({ x: 0.16, y: rope + 0.09, z, rz: Math.PI / 2 }, (r) => r.cylinder(0.07, 0.05, { segments: 12 }));
}
