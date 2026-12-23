import type { ModelBuilderApi } from '@contracts';
import { byzantineApse } from './byzantine.ts';
import { cross, ironGate } from './details.ts';
import { archFrame, barrelRoof, bays, face, faces, openingPoints, pediment, type Surface, SURF, use } from './shapes.ts';
import { bellTower, gableFront, towerCap } from './towers.ts';
import { archDoor, type ArchWindow, archWindow, roseWindow, windowSet } from './windows.ts';

/** Neo-Gothic basilica of red brick with white stone (St Anthony of Padua type); door faces -Z, centred. */
export function gothicChurch(b: ModelBuilderApi, o: { width?: number; depth?: number; h?: number; brick?: Surface } = {}): void {
  const W = o.width ?? 24, D = o.depth ?? 40, h = o.h ?? 15, brick = o.brick ?? SURF.redBrick;
  const nave = W * 0.52, aisle = (W - nave) / 2, low = h * 0.58, rise = nave * 0.46;
  use(b, brick).box(nave, h, D, { skip: 'btfk' }).collideBox(nave, h, D);
  use(b, SURF.lead).roof('gable', nave, D, rise, { y: h, overhang: 0.25 });
  const lancet: ArchWindow = { w: 1.3, h: 4, head: 'pointed', glass: 'stained-glass', trim: SURF.pale, bars: [2, 3] };
  const n = Math.max(3, Math.round(D / 5.5));
  for (const s of [-1, 1]) {
    const x = (s * (nave + aisle)) / 2;
    use(b, brick).box(aisle, low, D - 0.6, { x, z: 0.3, skip: 'bt' }).collideBox(aisle, low, D - 0.6, { x, z: 0.3 });
    use(b, SURF.lead).box(aisle + 0.3, 0.25, D - 0.3, { x, y: low, z: 0.3 });
    b.at({ x: (s * W) / 2, ry: (-s * Math.PI) / 2 }, (c) => {
      windowSet(c, lancet, bays(D, n).map((v) => ({ x: v, y: 2.2 })));
      if (c.lod === 2) return;
      for (let i = 0; i <= n; i++) buttressPier(c, -D / 2 + (D * i) / n, low + 0.8, brick);
      use(c, SURF.pale).box(D, 0.3, 0.3, { y: low - 0.15, z: -0.1, skip: 'k' });
    });
    b.at({ x: (s * nave) / 2, ry: (-s * Math.PI) / 2 }, (c) => windowSet(c, { ...lancet, w: 1, h: h - low - 2.2, bars: [1, 2] }, bays(D, n).map((v) => ({ x: v, y: low + 0.9 }))));
  }
  // West front.
  b.at({ z: -D / 2 }, (c) => {
    use(c, brick);
    face(c, openingPoints(nave, h, 'flat', 1));
    pediment(c, nave, rise, 0, h, 0);
    for (const s of [-1, 1]) {
      const x = (s * (nave + aisle)) / 2;
      use(c, brick);
      face(c, openingPoints(aisle, low, 'flat', 1), x, 0, 0);
      pediment(c, aisle, aisle * 0.45, x, low, 0);
      archDoor(c, aisle * 0.4, 3.8, { head: 'pointed', trim: SURF.pale }, x);
      archWindow(c, { ...lancet, w: aisle * 0.22 }, x, 5, 0);
      pinnaclePier(c, (s * nave) / 2, h + 1.5, brick);
      pinnaclePier(c, (s * W) / 2, low + 1.2, brick);
    }
    archDoor(c, nave * 0.3, 6.4, { head: 'pointed', trim: SURF.marble });
    if (c.lod < 2) {
      use(c, SURF.marble), pediment(c, nave * 0.46, 2.6, 0, 6.5, -0.12);
      use(c, brick), pediment(c, nave * 0.3, 1.6, 0, 6.8, -0.16);
      for (const s of [-1, 1]) {
        archDoor(c, nave * 0.14, 3.8, { head: 'pointed', trim: SURF.pale }, s * nave * 0.33);
        c.at({ x: (s * nave) / 4, y: h + rise / 2, z: -0.1, rz: -s * Math.atan2(rise, nave / 2) }, (k) => use(k, SURF.pale).box(Math.hypot(nave / 2, rise), 0.35, 0.5, { y: -0.1 }));
      }
      use(c, SURF.pale);
      for (const y of [8.4, h - 0.1]) c.box(nave, 0.35, 0.3, { y, z: -0.1, skip: 'k' });
      for (const x of bays(nave * 0.8, 7)) archWindow(c, { w: 0.6, h: 1.5, head: 'pointed', trim: SURF.marble, band: 0.12, sill: false }, x, h - 1.6, -0.02);
    }
    roseWindow(c, nave * 0.17, { spokes: 12, trim: SURF.marble }, 0, 11, -0.05);
    c.at(0, h + rise, 0, (k) => cross(k, 2.2));
  });
  b.at({ z: D / 2, ry: Math.PI }, (c) => {
    use(c, brick);
    face(c, openingPoints(nave, h, 'flat', 1), 0, 0, -0.01);
    pediment(c, nave, rise, 0, h, -0.01);
    byzantineApse(c, { r: nave * 0.34, h: h * 0.75, faces: 5, rows: 1 });
  });
  b.anchor('door.main', [0, 0, -D / 2 - 1.5]);
}

function buttressPier(b: ModelBuilderApi, x: number, h: number, brick: Surface): void {
  use(b, brick).box(0.7, h, 0.55, { x, z: -0.27, skip: 'bk' });
  if (b.detail) use(b, SURF.pale).box(0.8, 0.2, 0.65, { x, y: h * 0.55, z: -0.3 }), use(b, SURF.pale).cone(0.42, 0.9, { x, y: h, z: -0.27, segments: 4, flat: true });
}

function pinnaclePier(b: ModelBuilderApi, x: number, h: number, brick: Surface): void {
  use(b, brick).box(0.9, h, 0.6, { x, z: -0.2, skip: 'b' });
  if (b.lod === 2) return;
  use(b, SURF.pale).box(1, 0.3, 0.7, { x, y: h, z: -0.2 }).box(0.5, 0.9, 0.5, { x, y: h + 0.3, z: -0.2 });
  b.cone(0.34, 1.4, { x, y: h + 1.2, z: -0.2, segments: 4, flat: true });
}

/** Brick gatehouse block on the street with an open arched passage, as before St Anthony on Istiklal. */
export function courtGate(b: ModelBuilderApi, o: { width?: number; h?: number; depth?: number; gate?: number; brick?: Surface } = {}): void {
  const W = o.width ?? 30, H = o.h ?? 19, D = o.depth ?? 9, gw = o.gate ?? 5, brick = o.brick ?? SURF.redBrick;
  const wing = (W - gw) / 2, gh = 6.6;
  for (const s of [-1, 1]) {
    const x = (s * (gw + wing)) / 2;
    use(b, brick).box(wing, H, D, { x, skip: 'b' }).collideBox(wing, H, D, { x });
    b.at({ x, z: -D / 2 }, (c) => storeys(c, wing, H, brick));
    b.at({ x, z: D / 2, ry: Math.PI }, (c) => storeys(c, wing, H, brick));
  }
  use(b, brick).box(gw, H - gh, D, { y: gh }).collideBox(gw, H - gh, D, { y: gh });
  for (const ry of [0, Math.PI]) b.at({ ry }, (c) => {
    c.at(0, 0, -D / 2, (f) => {
      use(f, SURF.pale);
      archFrame(f, gw, gh, 'pointed', 0.7, 0.3);
      for (const y of [gh + 1.2, gh + 5]) for (const x of [-1.1, 1.1]) archWindow(f, { w: 1.2, h: 2.6, head: 'pointed', trim: SURF.pale }, x, y, 0);
      if (f.lod < 2) use(f, brick), pediment(f, gw + 2, 2.4, 0, H, -0.05);
      f.at(0, H + 2.4, 0, (k) => cross(k, 1.4));
    });
  });
  b.at(0, 0, -D / 2 + 0.2, (c) => ironGate(c, gw - 0.2, 4.6, { open: true, gilded: true }));
}

function storeys(b: ModelBuilderApi, w: number, H: number, brick: Surface): void {
  if (b.lod === 2) return;
  const floor = (H - 1) / 4, n = Math.max(2, Math.round(w / 2.8));
  for (let f = 0; f < 4; f++) {
    const spec: ArchWindow = { w: 1.2, h: floor * 0.62, head: f === 3 ? 'pointed' : f === 0 ? 'flat' : 'segmental', trim: SURF.pale, bars: [2, 2] };
    windowSet(b, spec, bays(w, n).map((x) => ({ x, y: f * floor + floor * 0.2 })));
    use(b, SURF.pale).box(w + 0.1, f === 0 ? 0.4 : 0.22, 0.25, { y: (f + 1) * floor - 0.1, z: -0.06, skip: 'k' });
  }
  if (b.detail) for (const x of bays(w, Math.round(w / 0.9))) use(b, brick).box(0.35, 0.5, 0.35, { x, y: H, z: 0.15 });
  use(b, SURF.pale).box(w + 0.3, 0.3, 0.5, { y: H - 0.2, z: -0.1, skip: 'k' });
}

/** Neo-Byzantine church of pale stone with a great dome and two bell towers (Hagia Triada type); door faces -Z. */
export function neoByzantineChurch(b: ModelBuilderApi, o: { width?: number; depth?: number; domeR?: number; surface?: Surface } = {}): void {
  const W = o.width ?? 24, D = o.depth ?? 30, r = o.domeR ?? 6, h = 13, surface = o.surface ?? (['limestone', '#cfc6b4'] as Surface);
  const tw = 5.2, arm = r * 2 + 1;
  use(b, surface).box(W, h, D, { skip: 'b' }).collideBox(W, h, D);
  if (b.lod < 2) use(b, SURF.pale).box(W + 0.5, 0.4, D + 0.5, { y: h - 0.2 });
  // Cross arms with round gables.
  for (const [ry, len] of [[0, D], [Math.PI / 2, W]] as const) b.at({ y: h, ry }, (c) => {
    use(c, surface).box(arm, 2.4, len, { skip: 'bt' });
    c.at(0, 2.4, 0, (k) => barrelRoof(k, arm, len, arm * 0.3, SURF.lead, surface));
    for (const end of [0, Math.PI]) c.at({ ry: end }, (k) => roseWindow(k, arm * 0.14, { spokes: 10 }, 0, 2.6, -len / 2 - 0.02));
  });
  const base = h + 2.4 + arm * 0.22;
  b.at(0, base, 0, (c) => {
    use(c, surface).box(arm, 1, arm, { skip: 'b' }).cylinder(r, 4.2, { y: 1, segments: 16, flat: true, caps: false });
    c.ring(16, 0, (k) => {
      archWindow(k, { w: r * 0.22, h: 3, trim: SURF.pale, sill: false }, 0, 1.6, -r);
      if (k.lod === 0) use(k, SURF.pale).cylinder(0.2, 4.2, { x: r * Math.tan(Math.PI / 16), y: 1, z: -r, segments: 6 });
    }, { start: Math.PI / 16 });
    use(c, SURF.pale).cylinder(r * 1.08, 0.4, { y: 5.1, segments: 16, flat: true });
    use(c, SURF.lead).dome(r * 1.04, { y: 5.5, rise: r * 0.95, segments: c.lod ? 16 : 40, ribs: c.lod ? 0 : 16 });
    c.at(0, 5.5 + r * 0.9, 0, (k) => towerCap(k, 'lantern', r * 0.34, r * 0.4, SURF.lead, SURF.pale));
    c.at(0, 5.5 + r * 1.28, 0, (k) => cross(k, 2.2));
  });
  // Bell towers at the front corners.
  for (const s of [-1, 1]) b.at((s * (W - tw)) / 2, 0, -D / 2 + tw / 2 - 1.2, (c) => bellTower(c, { h: 30, w: tw, cap: 'lantern', surface, door: true, shaft: 19 }));
  b.at({ z: -D / 2 }, (c) => {
    const mid = W - tw * 2;
    use(c, surface);
    face(c, openingPoints(mid, h + 1, 'flat', 1), 0, 0, -0.4);
    pediment(c, mid, 2.8, 0, h + 1, -0.4);
    for (const x of bays(mid - 1, 3)) archDoor(c, mid * 0.18, x === 0 ? 5.6 : 4.6, { trim: SURF.marble }, x, 0, -0.42);
    for (const x of bays(mid - 1.4, 5)) archWindow(c, { w: mid * 0.1, h: 2.6, trim: SURF.pale, glass: 'stained-glass' }, x, 6.4, -0.42);
    roseWindow(c, mid * 0.13, { spokes: 12, trim: SURF.marble }, 0, 11.4, -0.45);
    if (c.lod < 2) for (const y of [6, h + 0.9]) use(c, SURF.pale).box(mid, 0.35, 0.3, { y, z: -0.5, skip: 'k' });
    c.at(0, h + 3.8, -0.2, (k) => cross(k, 1.6));
    c.collideBox(mid, h, 0.4, { z: -0.2 });
  });
  faces(b, W, D, (c, len) => {
    const n = Math.round(len / 4);
    windowSet(c, { w: 1.4, h: 3.4, trim: SURF.pale, bars: [2, 3] }, bays(len, n).map((x) => ({ x, y: 1.8 })));
    windowSet(c, { w: 1.2, h: 2.6, trim: SURF.pale, glass: 'stained-glass' }, bays(len, n).map((x) => ({ x, y: 7.6 })));
  }, [1, 3]);
  b.at({ z: D / 2, ry: Math.PI }, (c) => byzantineApse(c, { r: W * 0.22, h: h * 0.85, faces: 5 }));
  b.anchor('door.main', [0, 0, -D / 2 - 1.8]);
}

/** Small memorial chapel front for side streets: gable, door, rose and cross. */
export function chapelFront(b: ModelBuilderApi, o: { w?: number; h?: number; surface?: Surface } = {}): void {
  const w = o.w ?? 7, h = o.h ?? 6;
  use(b, o.surface ?? SURF.stone).box(w, h, 1, { z: 0.5, skip: 'bf' }).collideBox(w, h, 1, { z: 0.5 });
  gableFront(b, { w, h, surface: o.surface });
}
