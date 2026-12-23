import type { ModelBuilderApi, Vec2 } from '@contracts';
import { bell, cross, type CrossStyle } from './details.ts';
import { archFrame, face, faces, openingPoints, pediment, type Surface, SURF, use } from './shapes.ts';
import { archDoor, archWindow, roseWindow } from './windows.ts';

/** `lantern` small dome, `spire` slender pyramid, `cone` Armenian conical cap, `onion` bulb, `flat` parapet. */
export type TowerCap = 'lantern' | 'spire' | 'cone' | 'onion' | 'flat';

/** Size and style of a bell tower. */
export interface BellTowerOptions {
  /** Ground to the tip of the cross. */
  h: number;
  /** Side of the square shaft. */
  w?: number;
  cap?: TowerCap;
  surface?: Surface;
  trim?: Surface;
  capSurface?: Surface;
  cross?: CrossStyle;
  door?: boolean;
  head?: 'round' | 'pointed';
  /** Height of the closed shaft below the belfry; default from `h`. */
  shaft?: number;
}

/** Bell tower: shaft with a door and windows, open belfry with a bell, cap and cross. */
export function bellTower(b: ModelBuilderApi, o: BellTowerOptions): void {
  const w = o.w ?? o.h * 0.18, cap = o.cap ?? 'lantern', head = o.head ?? 'round';
  const surface = o.surface ?? SURF.stone, trim = o.trim ?? SURF.pale, capS = o.capSurface ?? SURF.lead;
  const cr = Math.max(0.8, o.h * 0.07), capH = cap === 'spire' ? w * 2.4 : cap === 'cone' ? w * 1.25 : cap === 'flat' ? 0.8 : w * 0.85;
  const belfry = w * 1.35, shaft = o.shaft ?? Math.max(w, o.h - cr - capH - belfry);
  use(b, surface).box(w, shaft, w, { skip: 'b' }).collideBox(w, shaft, w);
  if (b.lod < 2) for (const y of [shaft * 0.55, shaft - 0.25]) use(b, trim).box(w + 0.3, 0.3, w + 0.3, { y });
  faces(b, w, w, (c, len, i) => {
    if (i === 0 && o.door !== false) archDoor(c, w * 0.45, Math.min(w * 0.9, shaft * 0.4), { head, trim });
    else archWindow(c, { w: w * 0.22, h: w * 0.55, head, trim }, 0, shaft * 0.22, 0);
    archWindow(c, { w: w * 0.3, h: w * 0.7, head, trim }, 0, shaft * 0.65, 0);
  });
  // Open belfry: four corner piers carry arches.
  use(b, surface);
  const pier = w * 0.18;
  for (const x of [-1, 1]) for (const z of [-1, 1]) b.box(pier, belfry, pier, { x: (x * (w - pier)) / 2, y: shaft, z: (z * (w - pier)) / 2, skip: 'tb' });
  faces(b, w, w, (c) => {
    const open = w - 2 * pier, spring = belfry * 0.78 - open / 2;
    use(c, surface);
    const n = c.lod === 0 ? 8 : 3;
    const arc = Array.from({ length: n + 1 }, (_, i): Vec2 => [(-open / 2) * Math.cos((Math.PI * i) / n), shaft + spring + (open / 2) * Math.sin((Math.PI * i) / n)]);
    face(c, [[-open / 2, shaft + belfry], [open / 2, shaft + belfry], ...arc.reverse()]);
    use(c, trim);
    archFrame(c, open, spring + open / 2, head, pier * 0.4, 0.1, 0, shaft, 0);
    if (c.detail) use(c, SURF.iron).box(open, 0.08, 0.08, { y: shaft + 1, z: 0.1 });
  });
  if (b.lod === 0) use(b, SURF.wood).box(w, 0.24, 0.2, { y: shaft + belfry * 0.79 });
  b.at(0, shaft + belfry * 0.8, 0, (c) => bell(c, w * 0.2));
  const top = shaft + belfry;
  use(b, trim).box(w + 0.4, 0.3, w + 0.4, { y: top - 0.1 });
  b.at(0, top + 0.14, 0, (c) => towerCap(c, cap, w, capH, capS, surface));
  b.at(0, top + 0.2 + (cap === 'flat' ? 0.6 : capH - 0.1), 0, (c) => cross(c, cr, { style: o.cross }));
}

/** Cap of a tower of side `w`, standing on y = 0. */
export function towerCap(b: ModelBuilderApi, kind: TowerCap, w: number, h: number, surface: Surface = SURF.lead, wall: Surface = SURF.stone): void {
  const seg = b.lod === 0 ? 16 : 8;
  use(b, surface);
  if (kind === 'spire') {
    b.cone(w * 0.55, h, { segments: b.lod === 2 ? 4 : 8, flat: true, caps: false });
    if (b.lod === 0) for (const x of [-1, 1]) for (const z of [-1, 1]) use(b, wall).box(w * 0.14, w * 0.4, w * 0.14, { x: x * w * 0.46, z: z * w * 0.46 }), use(b, surface).cone(w * 0.11, w * 0.45, { x: x * w * 0.46, y: w * 0.4, z: z * w * 0.46, segments: 4, flat: true });
  } else if (kind === 'cone') {
    use(b, wall).cylinder(w * 0.44, h * 0.38, { segments: seg, flat: true, caps: false, top: w * 0.54 });
    use(b, surface).cone(w * 0.56, h * 0.64, { y: h * 0.36, segments: seg, flat: true, caps: false });
  } else if (kind === 'onion') {
    b.lathe([[w * 0.4, 0], [w * 0.52, h * 0.22], [w * 0.45, h * 0.45], [w * 0.2, h * 0.65], [w * 0.06, h * 0.85], [0, h]], { segments: seg, caps: false });
  } else if (kind === 'lantern') {
    use(b, wall).cylinder(w * 0.42, h * 0.36, { segments: 8, flat: true, caps: false, top: w * 0.48 });
    use(b, surface).dome(w * 0.48, { y: h * 0.35, rise: h * 0.45, segments: seg });
    b.cylinder(w * 0.09, h * 0.2, { y: h * 0.77, segments: 8 });
  } else {
    use(b, wall).box(w * 0.95, 0.6, w * 0.95);
  }
}

/** Gabled front of a chapel or church: wall with gable, door, rose window and cross. Front on z = 0. */
export function gableFront(b: ModelBuilderApi, o: { w: number; h: number; rise?: number; surface?: Surface; trim?: Surface; head?: 'round' | 'pointed'; rose?: boolean; cross?: CrossStyle }): void {
  const rise = o.rise ?? o.w * 0.22, surface = o.surface ?? SURF.stone, trim = o.trim ?? SURF.pale, head = o.head ?? 'round';
  use(b, surface);
  face(b, openingPoints(o.w, o.h, 'flat', 1), 0, 0, 0);
  pediment(b, o.w, rise, 0, o.h, 0);
  if (b.lod < 2) {
    use(b, trim);
    for (const s of [-1, 1]) b.at({ x: (s * o.w) / 4, y: o.h + rise / 2, rz: -s * Math.atan2(rise, o.w / 2) }, (c) => c.box(Math.hypot(o.w / 2, rise) + 0.2, 0.3, 0.45, { y: -0.05, z: -0.05 }));
    b.box(o.w + 0.2, 0.22, 0.3, { y: o.h - 0.11, z: -0.05 });
    for (const s of [-1, 1]) b.box(0.55, o.h, 0.3, { x: s * (o.w / 2 - 0.27), z: -0.1, skip: 'bk' });
  }
  archDoor(b, Math.min(2.4, o.w * 0.24), Math.min(4.2, o.h * 0.52), { head, trim });
  if (o.rose !== false) roseWindow(b, Math.min(o.w * 0.12, o.h * 0.14), { trim }, 0, o.h * 0.78, 0);
  for (const s of [-1, 1]) archWindow(b, { w: o.w * 0.11, h: o.h * 0.34, head, trim, glass: 'stained-glass' }, s * o.w * 0.3, o.h * 0.22, 0);
  b.at(0, o.h + rise, 0, (c) => cross(c, Math.max(0.9, o.w * 0.09), { style: o.cross }));
}
