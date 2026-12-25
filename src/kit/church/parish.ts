import type { ModelBuilderApi } from '@contracts';
import { byzantineApse, byzantineDrum } from './byzantine.ts';
import { cemetery, cross, type CrossStyle, precinctWall } from './details.ts';
import { bays, faces, type Surface, SURF, use } from './shapes.ts';
import { bellTower, gableFront, towerCap } from './towers.ts';
import { archWindow, windowSet } from './windows.ts';

/** A plain basilica of an old community. */
export interface ParishChurchOptions {
  width: number;
  depth: number;
  h?: number;
  /** `greek`: white render, tiles, Latin cross. `armenian`: tuff stone with a conical lantern. */
  community?: 'greek' | 'armenian';
  surface?: Surface;
}

/** Gabled parish church with a door front, side windows and an apse; door faces -Z, centred. */
export function parishChurch(b: ModelBuilderApi, o: ParishChurchOptions): void {
  const { width: W, depth: D } = o, h = o.h ?? Math.min(9, W * 0.55), armenian = o.community === 'armenian';
  const surface: Surface = o.surface ?? (armenian ? ['limestone', '#b9a488'] : ['plaster', '#e3d3b4']);
  const sign: CrossStyle = armenian ? 'armenian' : 'latin', rise = W * 0.2;
  const roof: Surface = armenian ? SURF.lead : SURF.tile;
  use(b, surface).box(W, h, D, { skip: 'btfk' }).collideBox(W, h, D);
  use(b, roof).roof('gable', W, D, rise, { y: h, overhang: 0.35 });
  b.at({ z: -D / 2 }, (c) => gableFront(c, { w: W, h, rise, surface, cross: sign }));
  b.at({ z: D / 2, ry: Math.PI }, (c) => {
    use(c, surface);
    c.polygon([[W / 2, 0, -0.01], [-W / 2, 0, -0.01], [-W / 2, h, -0.01], [0, h + rise, -0.01], [W / 2, h, -0.01]]);
    byzantineApse(c, { r: W * 0.24, h: h * 0.85, faces: 5, rows: 1, roof: armenian ? 'lead' : 'tile' });
  });
  faces(b, W, D, (c, len) => {
    const n = Math.max(2, Math.round(len / 3.6));
    windowSet(c, { w: 1.15, h: h * 0.45, trim: SURF.pale, bars: [2, 4] }, bays(len, n).map((x) => ({ x, y: h * 0.3 })));
    if (c.lod < 2) use(c, SURF.pale).box(len + 0.2, 0.25, 0.25, { y: h - 0.2, z: -0.05, skip: 'k' });
  }, [1, 3]);
  if (armenian) {
    b.at(0, h + rise - 0.9, D * 0.12, (c) => {
      const r = W * 0.16;
      use(c, surface).cylinder(r, r * 1.3, { segments: 12, flat: true, caps: false });
      for (let i = 0; i < 6; i++) c.at({ ry: (i * Math.PI) / 3 + Math.PI / 12 }, (k) => archWindow(k, { w: r * 0.3, h: r * 0.8, trim: SURF.pale, sill: false }, 0, r * 0.25, -r * 0.97));
      c.at(0, r * 1.3, 0, (k) => towerCap(k, 'cone', r * 2.1, r * 1.8, SURF.lead, surface));
      c.at(0, r * 3.05, 0, (k) => cross(k, 1.1, { style: 'armenian' }));
    });
  } else if (W > 11) {
    b.at(0, h + rise * 0.55, D * 0.18, (c) => byzantineDrum(c, { r: W * 0.17, h: W * 0.16, sides: 8, roof: 'tile' }));
  }
  b.anchor('door.main', [0, 0, -D / 2 - 1.2]);
}

/** A parish church as it shows itself to the street: high wall, gate, court, church, bell tower and graves. */
export function walledChurch(b: ModelBuilderApi, o: { width: number; depth: number; community?: 'greek' | 'armenian'; graves?: boolean; tower?: number; open?: boolean }): void {
  const { width: W, depth: D } = o, front = -D / 2;
  const cw = Math.min(W * 0.62, 18), cd = D * 0.64;
  const armenian = o.community === 'armenian';
  b.at({ z: front }, (c) => precinctWall(c, { length: W, open: o.open ?? true, surface: armenian ? SURF.stone : ['plaster-worn', '#d8c49c'] }));
  for (const s of [-1, 1]) b.at({ x: (s * W) / 2, ry: (-s * Math.PI) / 2 }, (c) => precinctWall(c, { length: D, gate: 0 }));
  b.at({ z: D / 2, ry: Math.PI }, (c) => precinctWall(c, { length: W, gate: 0 }));
  b.at(0, 0, D / 2 - cd / 2 - 3, (c) => parishChurch(c, { width: cw, depth: cd, community: o.community }));
  const side = (W - cw) / 2;
  if ((o.tower ?? 16) > 0 && side > 3) {
    b.at(-(cw / 2 + side / 2), 0, front + D * 0.3, (c) => bellTower(c, {
      h: o.tower ?? 16, w: Math.min(3.2, side - 0.8), cap: armenian ? 'cone' : 'lantern', cross: armenian ? 'armenian' : 'latin',
    }));
  }
  if (o.graves !== false && side > 3) b.at(cw / 2 + side / 2, 0, D * 0.1, (c) => cemetery(c, { width: side - 1, depth: D * 0.55 }));
  use(b, ['paving-slab']).box(W - 1, 0.05, D - 1, { skip: 'b' });
}
