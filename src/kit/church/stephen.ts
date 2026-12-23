import type { ModelBuilderApi, Vec2 } from '@contracts';
import { bell, cross } from './details.ts';
import { archFrame, bays, face, faces, headCurve, openingPoints, pediment, type Surface, SURF, use } from './shapes.ts';
import { bellTower, towerCap } from './towers.ts';
import { archDoor, type ArchWindow, archWindow, windowSet } from './windows.ts';

/** Painted cast iron. */
const PANEL: Surface = ['metal-painted', '#ddd5c3'];
const TRIM: Surface = ['metal-painted', '#efeade'];
const SHADE: Surface = ['metal-painted', '#c3b9a4'];
const ZINC: Surface = ['lead', '#9aa0a0'];

/**
 * The cast-iron church of St Stephen on the Golden Horn: prefabricated panels, pilasters with pinnacles,
 * a forty metre bell tower over the door, transept and polygonal apse. Door faces -Z, centred on the nave.
 */
export function ironChurch(b: ModelBuilderApi, o: { width?: number; depth?: number; towerH?: number } = {}): void {
  const W = o.width ?? 14, D = o.depth ?? 28, H = o.towerH ?? 40, h = 11;
  use(b, PANEL).box(W, h, D, { skip: 'bt' }).collideBox(W, h, D);
  use(b, ZINC).roof('gable', W, D, 3.4, { y: h + 0.2, overhang: 0.2 });
  // Transept.
  use(b, PANEL).box(W + 5, h, 8, { z: 3, skip: 'bt' }).collideBox(W + 5, h, 8, { z: 3 });
  use(b, ZINC).roof('gable', W + 5, 8, 3, { y: h + 0.15, z: 3, overhang: 0.2 });
  for (const s of [-1, 1]) b.at({ x: (s * (W + 5)) / 2, z: 3, ry: (-s * Math.PI) / 2 }, (c) => {
    use(c, PANEL), pediment(c, 8, 3, 0, h, 0);
    ironBays(c, 8, h, 3);
    c.at(0, h + 3, 0.2, (k) => cross(k, 1.2, { style: 'trefoil' }));
  });
  faces(b, W, D, (c) => {
    for (const [from, to] of [[-D / 2, -1], [7, D / 2]] as const) c.at((from + to) / 2, 0, 0, (k) => ironBays(k, to - from, h, Math.max(2, Math.round((to - from) / 3.2))));
  }, [3]);
  faces(b, W, D, (c) => {
    for (const [from, to] of [[-D / 2, -7], [1, D / 2]] as const) c.at((from + to) / 2, 0, 0, (k) => ironBays(k, to - from, h, Math.max(2, Math.round((to - from) / 3.2))));
  }, [1]);
  b.at({ z: D / 2, ry: Math.PI }, (c) => {
    use(c, PANEL), pediment(c, W, 3.4, 0, h, -0.01);
    ironApse(c, W * 0.3, h - 1);
  });
  // West front: narrow side bays with turrets beside the tower.
  b.at({ z: -D / 2 }, (c) => {
    use(c, PANEL), pediment(c, W, 3.4, 0, h, -0.01);
    for (const s of [-1, 1]) {
      const x = s * W * 0.34;
      archDoor(c, 1.7, 3.5, { trim: TRIM, leaf: ['wood-dark', '#5a3d2a'] }, x);
      archWindow(c, { w: 1.5, h: 3.6, trim: TRIM, glass: 'stained-glass', bars: [2, 3] }, x, 5.2, 0);
      turret(c, (s * W) / 2, h);
    }
    band(c, W, 4.6);
    band(c, W, h - 0.2);
  });
  // The tower stands half in front of the west wall.
  b.at(0, 0, -D / 2 - 1.6, (c) => ironTower(c, Math.min(6, W * 0.42), H));
  b.anchor('door.main', [0, 0, -D / 2 - 6]);
}

function band(b: ModelBuilderApi, w: number, y: number): void {
  if (b.lod === 2) return;
  use(b, TRIM).box(w + 0.3, 0.3, 0.3, { y, z: -0.1, skip: 'k' });
  if (b.detail) use(b, SHADE).box(w + 0.15, 0.14, 0.18, { y: y - 0.14, z: -0.06, skip: 'tk' });
}

/** Two storeys of windows between iron pilasters that end in pinnacles. */
function ironBays(b: ModelBuilderApi, len: number, h: number, n: number): void {
  if (b.lod === 2) return;
  const bay = len / n, w = Math.min(1.3, bay * 0.45);
  windowSet(b, { w, h: 3.6, trim: TRIM, glass: 'stained-glass', bars: [2, 3] }, bays(len, n).map((x) => ({ x, y: 5.3 })));
  windowSet(b, { w: w * 0.85, h: 2, trim: TRIM, bars: [2, 2] }, bays(len, n).map((x) => ({ x, y: 1.5 })));
  band(b, len, 4.6);
  band(b, len, h - 0.2);
  for (let i = 0; i <= n; i++) {
    const x = -len / 2 + i * bay;
    use(b, TRIM).box(0.42, h, 0.22, { x, z: -0.1, skip: 'bk' });
    if (b.lod) continue;
    use(b, SHADE).box(0.55, 0.6, 0.32, { x, z: -0.12, skip: 'bk' });
    use(b, TRIM).box(0.34, 0.8, 0.34, { x, y: h, z: -0.05 });
    b.cone(0.22, 0.9, { x, y: h + 0.8, z: -0.05, segments: 4, flat: true });
    use(b, SURF.gold).sphere(0.09, { x, y: h + 1.65, z: -0.05, segments: 6 });
  }
}

/** Corner turret with a gilded little dome. */
function turret(b: ModelBuilderApi, x: number, h: number): void {
  use(b, PANEL).cylinder(0.75, h + 1.6, { x, segments: 8, flat: true, caps: false });
  if (b.lod < 2) for (const y of [4.6, h - 0.2, h + 1.5]) use(b, TRIM).cylinder(0.88, 0.25, { x, y, segments: 8, flat: true });
  use(b, SURF.gold).dome(0.78, { x, y: h + 1.7, rise: 1.2, segments: b.lod ? 6 : 12 });
  b.at(x, h + 2.85, 0, (c) => cross(c, 0.8, { style: 'trefoil' }));
}

function ironApse(b: ModelBuilderApi, r: number, h: number): void {
  const n = 5, s = 2 * r * Math.tan(Math.PI / (2 * n));
  for (let i = 0; i < n; i++) b.at({ ry: -Math.PI / 2 + (Math.PI * (i + 0.5)) / n }, (c) => {
    use(c, PANEL);
    face(c, openingPoints(s, h, 'flat', 1), 0, 0, -r);
    archWindow(c, { w: s * 0.45, h: 4, trim: TRIM, glass: 'stained-glass' }, 0, 4, -r);
    if (c.lod < 2) use(c, TRIM).box(s + 0.2, 0.3, 0.3, { y: h - 0.3, z: -r, skip: 'k' }), c.box(0.25, h, 0.2, { x: s / 2, z: -r, skip: 'bk' });
  });
  b.collideCylinder(r * 0.95, h);
  use(b, ZINC).cone(r * 1.08, 2.4, { y: h, start: 0, sweep: Math.PI * 2, segments: 10, flat: true, caps: false });
}

/** Square door storey, window storey, clock storey, octagonal belfry, dome, lantern and gilded cross. */
function ironTower(b: ModelBuilderApi, w: number, H: number): void {
  const k = H / 40;
  const y1 = 11.5 * k, y2 = 19.5 * k, y3 = 25 * k, y4 = 31.5 * k;
  use(b, PANEL).box(w, y1, w, { skip: 'b' }).collideBox(w, y1, w);
  use(b, PANEL).box(w * 0.9, y2 - y1, w * 0.9, { y: y1, skip: 'b' }).box(w * 0.82, y3 - y2, w * 0.82, { y: y2, skip: 'b' });
  const tier = (y: number, side: number) => {
    if (b.lod === 2) return;
    use(b, TRIM).box(side + 0.55, 0.35, side + 0.55, { y: y - 0.2 });
    use(b, SHADE).box(side + 0.3, 0.2, side + 0.3, { y: y - 0.4, skip: 't' });
    if (b.lod === 0) for (const x of [-1, 1]) for (const z of [-1, 1]) {
      use(b, TRIM).box(0.3, 0.7, 0.3, { x: (x * side) / 2, y: y + 0.15, z: (z * side) / 2 });
      use(b, SURF.gold).cone(0.18, 0.8, { x: (x * side) / 2, y: y + 0.85, z: (z * side) / 2, segments: 4, flat: true });
    }
  };
  tier(y1, w);
  tier(y2, w * 0.9);
  tier(y3, w * 0.82);
  const corner = (c: ModelBuilderApi, side: number, from: number, to: number) => {
    if (c.lod === 2) return;
    use(c, TRIM);
    for (const s of [-1, 1]) c.box(0.45, to - from - 0.4, 0.2, { x: (s * (side - 0.5)) / 2, y: from, z: -0.08, skip: 'bk' });
  };
  faces(b, w, w, (c, _len, i) => {
    corner(c, w, 0, y1);
    if (i === 0) {
      archDoor(c, w * 0.42, 4.8 * k, { trim: TRIM, leaf: ['wood-dark', '#5a3d2a'] });
      if (c.lod < 2) {
        use(c, TRIM), pediment(c, w * 0.72, 1.5, 0, 5.7 * k, -0.3);
        c.box(w * 0.75, 0.25, 0.4, { y: 5.5 * k, z: -0.2 });
        for (const s of [-1, 1]) c.cylinder(0.18, 5.5 * k, { x: s * w * 0.33, z: -0.28, segments: 8 });
        use(c, SURF.gold);
        c.at(0, 7.2 * k, -0.3, (g) => cross(g, 0.9, { style: 'trefoil' }));
      }
      archWindow(c, { w: w * 0.3, h: 2.6 * k, trim: TRIM, glass: 'stained-glass' }, 0, 8 * k, 0);
    } else if (i !== 2) archWindow(c, { w: w * 0.3, h: 5 * k, trim: TRIM, glass: 'stained-glass', bars: [2, 3] }, 0, 3.5 * k, 0);
  });
  faces(b, w * 0.9, w * 0.9, (c) => {
    corner(c, w * 0.9, y1, y2);
    for (const s of [-1, 1]) archWindow(c, { w: w * 0.17, h: 5 * k, trim: TRIM, bars: [1, 3] }, s * w * 0.13, y1 + 1.4 * k, 0);
  });
  faces(b, w * 0.82, w * 0.82, (c) => {
    corner(c, w * 0.82, y2, y3);
    clockDial(c, w * 0.19, (y2 + y3) / 2);
  });
  // Octagonal belfry with open round arches.
  const r = w * 0.34, s = 2 * r * Math.tan(Math.PI / 8), open = s * 0.66, spring = (y4 - y3) * 0.72 - open / 2;
  b.collideCylinder(r, y4 - y3, { y: y3 });
  b.ring(8, 0, (c) => {
    use(c, PANEL);
    const arc: Vec2[] = headCurve(open, 'round', c.lod ? 3 : 8).map(([x, y]): Vec2 => [x, y3 + spring + y]);
    face(c, [[-s / 2, y3], [-s / 2, y4], [s / 2, y4], [s / 2, y3], [open / 2, y3], ...arc.slice(1).reverse(), [-open / 2, y3]].reverse() as Vec2[], 0, 0, -r);
    use(c, TRIM);
    archFrame(c, open, spring + open / 2, 'round', s * 0.08, 0.1, 0, y3, -r);
    if (c.lod < 2) c.box(0.22, y4 - y3, 0.22, { x: -s / 2, y: y3, z: -r });
  });
  if (b.detail) {
    use(b, SURF.wood).box(r * 2, 0.26, 0.22, { y: y3 + (y4 - y3) * 0.74 });
    b.at(0, y3 + (y4 - y3) * 0.75, 0, (c) => bell(c, r * 0.4));
  }
  if (b.lod < 2) use(b, TRIM).cylinder(r * 1.2, 0.35, { y: y4 - 0.2, segments: 8, flat: true });
  b.at(0, y4 + 0.15, 0, (c) => {
    use(c, ZINC).dome(r * 1.05, { rise: 4.2 * k, segments: c.lod ? 8 : 16, ribs: c.lod ? 0 : 8 });
    c.at(0, 4 * k, 0, (t) => towerCap(t, 'lantern', w * 0.28, 2.2 * k, SURF.gold, PANEL));
    c.at(0, 6.1 * k, 0, (t) => cross(t, H - y4 - 6.1 * k - 0.15, { style: 'trefoil' }));
  });
}

function clockDial(b: ModelBuilderApi, r: number, y: number): void {
  if (b.lod === 2) return;
  const n = b.lod ? 8 : 20;
  b.mat('white');
  face(b, Array.from({ length: n }, (_, i): Vec2 => [-r * Math.cos((i / n) * Math.PI * 2), r * Math.sin((i / n) * Math.PI * 2)]), 0, y, -0.05);
  use(b, SURF.gold);
  b.at({ y, rx: -Math.PI / 2 }, (c) => c.torus(r + 0.08, 0.11, { segments: n }));
  use(b, SURF.iron);
  b.box(0.09, r * 0.7, 0.04, { y, z: -0.08 });
  b.at({ y, z: -0.09, rz: 1.2 }, (c) => c.box(0.1, r * 0.55, 0.03));
}

/** A slender bell tower in the manner of the iron church, for other chapels of the same community. */
export function ironBellTower(b: ModelBuilderApi, o: { h?: number } = {}): void {
  bellTower(b, { h: o.h ?? 18, surface: PANEL, trim: TRIM, cap: 'onion', capSurface: SURF.gold, cross: 'trefoil' });
}
