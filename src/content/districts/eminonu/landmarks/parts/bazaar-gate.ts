import type { ModelBuilderApi } from '@contracts';
import { drum, facade, leadDome, littleDome, moulding, Parts, rectOutline } from '@kit/ottoman/index.ts';

const BRICK = 'brick-byzantine', FLOOR = 'paving-slab';

export interface GateBlockOptions {
  width: number;
  depth: number;
  /** Height that the floor of the passage gains from front to back. */
  rise?: number;
  /** Arches of the open hall in front; the middle one leads into the bazaar. */
  arches?: number;
  /** Lead domes across and in depth. */
  domes: readonly [number, number];
  anchor: string;
}

/**
 * Two-storey head of an arm: open hall of pointed arches on the ground, rooms with a row of windows above (the famous restaurant of the main gate), lead domes.
 * Front in the plane z = 0 looking to −Z, passage in the middle.
 */
export function gateBlock(b: ModelBuilderApi, parts: Parts, { width, depth, rise = 0, arches = 5, domes: [nx, nz], anchor }: GateBlockOptions): void {
  const hall = 4.4, low = 6.6, top = 12.7, open = 5.4, bay = width / arches, W = width / 2;
  if (b.lod === 2) {
    b.mat(BRICK).box(width, top + 1.6, depth, { y: -1.6, z: depth / 2, skip: 'b' });
  } else {
    // Arches of the hall.
    for (let i = 0; i < arches; i++) b.at({ x: (i - (arches - 1) / 2) * bay }, () => {
      b.mat(BRICK).arch(bay - 1.5, 5.3, 1.1, { z: 0.55, shape: 'pointed', pier: 0.75, top: low - 5.3 });
      b.mat('limestone').box(1.6, 0.35, 1.2, { x: bay / 2, y: 2.9, z: 0.55 }).box(1.7, 0.9, 1.25, { x: bay / 2, z: 0.55 });
      b.collideBox(1.5, 5, 1.1, { x: bay / 2, z: 0.55 });
    });
    for (const s of [1, -1]) {
      const solid = W - open / 2, x = s * (open / 2 + solid / 2);
      b.mat(BRICK).box(0.8, low, hall, { x: s * (W - 0.4), z: hall / 2 }).box(solid, low, depth - hall, { x, z: hall + (depth - hall) / 2, skip: 'b' });
      b.collideBox(solid, top, depth - hall, { x, z: hall + (depth - hall) / 2 }).collideBox(1.5, 5, hall, { x: s * (W - 0.4), z: hall / 2 });
      // Shops at the back of the hall.
      for (let k = 0; k < (arches - 1) / 2; k++) b.at({ x: s * (k + 1) * bay, z: hall }, () => {
        b.mat('wood-dark').box(bay - 1.8, 3.4, 0.12, { z: -0.06, skip: 'k' }).mat('led-white', '#6a5540').box(bay - 2.4, 1.6, 0.06, { y: 1.1, z: -0.12 }).mat('canvas-awning', k ? '#2f5f4a' : '#a3312a').box(bay - 1.4, 0.12, 1.1, { y: 3.4, z: -0.6 });
        if (b.detail) for (let j = 0; j < 14; j++) b.mat('sand', ['#c8281e', '#e0a01c', '#5f6f2a', '#efe3c2', '#8b3a62', '#b5521b'][j % 6]!).lathe([[0.24, 0], [0, 0.3]], { x: (j % 7 - 3) * 0.55, y: 0.75 - Math.floor(j / 7) * 0.3, z: -0.55 - Math.floor(j / 7) * 0.5, segments: 9, caps: false });
        b.mat('wood-light', '#8f6238').box(bay - 2, 0.75, 0.6, { z: -0.5 }).box(bay - 2, 0.45, 0.5, { z: -1.05 });
      });
    }
    b.mat('plaster', '#e9dcc0').box(width - 1.4, 0.3, hall - 0.6, { y: low - 0.3, z: hall / 2 + 0.4 });
    b.mat(BRICK).box(open, low - 5.6, depth - hall, { y: 5.6, z: hall + (depth - hall) / 2 });
    b.mat('limestone').arch(open - 0.5, 5.2, 0.6, { z: hall, shape: 'pointed', pier: 0.6, top: 0.7 });
    b.mat('plaster', '#f1e7d2').arch(open, 5.6, 0.3, { z: depth + 0.1, shape: 'pointed', pier: 1.1, top: 5 });
    if (!b.detail) b.mat('glass-dark').box(open, 5.2, 0.1, { z: hall + 1.5 });
    // Upper storey: limestone frames in striped masonry.
    const rows = (length: number, windows = true): Parameters<typeof facade>[1] => ({
      length, h: top - low, thickness: 0.8, stone: BRICK, collide: false,
      rows: windows ? [{ kind: 'grille', w: 1.15, h: 2, y: 1.7, count: Math.round(length / 3.1) }] : [],
    });
    parts.at(b, { x: 0, y: low, z: 0 }, () => facade(b, rows(width), parts));
    for (const s of [1, -1]) parts.at(b, { x: s * W, y: low, z: depth / 2, ry: -s * Math.PI / 2 }, () => facade(b, rows(depth), parts));
    parts.at(b, { x: 0, y: low, z: depth, ry: Math.PI }, () => facade(b, rows(width, false), parts));
    b.mat('limestone');
    b.at(0, 0, depth / 2, () => { moulding(b, rectOutline(width, depth), low - 0.1, 0.5); moulding(b, rectOutline(width, depth), top - 0.4, 0.9); });
    b.mat('ashlar-rough', '#a99f8b').box(width, 1.6, depth, { y: -1.62, z: depth / 2, skip: 'b' });
    b.solid(() => void b.mat(FLOOR, '#b9b0a2').quad([W, 0.02, 0], [-W, 0.02, 0], [-W, 0.02, hall], [W, 0.02, hall])
      .quad([open / 2 + 0.6, 0.02, hall], [-open / 2 - 0.6, 0.02, hall], [-open / 2 - 0.6, rise + 0.02, depth + 0.4], [open / 2 + 0.6, rise + 0.02, depth + 0.4]));
    b.sign('MISIR ÇARŞISI', 5.4, 0.95, { y: 5.45, z: -0.09, background: '#1f4436', color: '#f2dfae', glow: 0.5 });
    b.sign('1664', 1.2, 0.5, { y: 6.6, z: -0.1, background: '#1f4436', color: '#f2dfae' });
    b.light([0, 5, hall / 2], { color: '#ffd9a0', intensity: 260, range: 18 }).light([0, 4.6, depth * 0.7], { color: '#ffd9a0', intensity: 160, range: 14 });
  }
  b.mat('lead').box(width + 0.5, 0.25, depth + 0.5, { y: top, z: depth / 2, skip: 'b' });
  const r = Math.min(width / nx, depth / nz) * 0.42;
  for (let i = 0; i < nx; i++) for (let k = 0; k < nz; k++) parts.at(b, { x: (i - (nx - 1) / 2) * (width / nx) * 0.94, y: top + 0.2, z: depth / 2 + (k - (nz - 1) / 2) * (depth / nz) * 0.96 }, () => {
    b.mat('limestone').cylinder(r + 0.1, 0.8, { segments: b.lod === 2 ? 6 : 8, flat: true, caps: false });
    b.at(0, 0.75, 0, () => (b.lod === 2 ? littleDome(b, r, { alem: false }) : leadDome(b, { r: r + 0.12, rise: r * 0.72, alem: 1.1 })));
  });
  b.anchor(anchor, [0, 0, -1.5]);
}

/** Square where both streets meet: high ceiling with a dome, side gates to −X and +Z. Origin = crossing of the two axes on the floor. */
export function crossing(b: ModelBuilderApi, parts: Parts, street: number, core: number, outside: number): void {
  const wall = 8.4;
  for (const [x0, x1] of [[-outside, -street], [street, core]] as const) for (const [z0, z1] of [[-core, -street], [street, outside]] as const) {
    const w = x1 - x0, d = z1 - z0, at = { x: (x0 + x1) / 2, z: (z0 + z1) / 2 };
    b.mat(BRICK).box(w, wall + 1.6, d, { ...at, y: -1.6, skip: 'b' }).collideBox(w, wall, d, at);
    if (!b.detail) continue;
    // Plastered inside, with a lit show window to each street.
    const ix = x0 > 0 ? x0 - 0.03 : x1 + 0.03, iz = z0 > 0 ? z0 - 0.03 : z1 + 0.03;
    b.mat('plaster', '#f1e7d2').box(0.06, wall, d, { x: ix, z: at.z }).box(w, wall, 0.06, { x: at.x, z: iz });
    b.mat('led-white', '#6a5540').box(0.08, 2, d - 1.4, { x: ix, y: 0.9, z: at.z }).box(w - 1.4, 2, 0.08, { x: at.x, y: 0.9, z: iz });
    // Lokum boxes and tins on three shelves in each window.
    for (const [x, z, ry, long] of [[ix, at.z, ix < at.x ? Math.PI / 2 : -Math.PI / 2, d - 1.4], [at.x, iz, iz < at.z ? 0 : Math.PI, w - 1.4]] as const) b.at({ x, z, ry }, () => {
      for (let r = 0; r < 3; r++) {
        b.mat('wood-light', '#8a623c').box(long, 0.03, 0.14, { y: 0.95 + r * 0.62, z: -0.1, skip: 'klr' });
        for (let i = 0, n = Math.round(long / 0.3); i < n; i++) b.mat('plastic', ['#8a1f3a', '#d9b45c', '#2f5f4a', '#efe0c4', '#b5521b', '#3a5a8a'][(i * 5 + r * 2) % 6]!).box(0.2 + ((i + r) % 3) * 0.03, 0.24 + ((i * 3 + r) % 4) * 0.05, 0.1, { x: (i - (n - 1) / 2) * (long / n), y: 0.98 + r * 0.62, z: -0.1, skip: 'bktlr' });
      }
    });
    b.mat('wood-dark').box(0.12, 0.8, d - 1, { x: ix, z: at.z }).box(w - 1, 0.8, 0.12, { x: at.x, z: iz }).box(0.14, 0.2, d - 1, { x: ix, y: 2.9, z: at.z }).box(w - 1, 0.2, 0.14, { x: at.x, y: 2.9, z: iz });
  }
  const mid = (core - outside) / 2, size = core + outside, r = 4.6;
  const ring = Array.from({ length: 16 }, (_, i) => [Math.cos(i * Math.PI / 8) * (r - 0.6), Math.sin(i * Math.PI / 8) * (r - 0.6)] as [number, number]);
  const square: Array<[number, number]> = [[core, -core], [core, outside], [-outside, outside], [-outside, -core]];
  if (b.detail) {
    b.mat('plaster', '#f1e7d2').extrude(square, 0.3, { y: wall - 0.3, holes: [ring] });
    b.mat('plaster', '#e8d3a8').lathe([[0, wall + 4.4], [2.2, wall + 3.9], [3.6, wall + 2.6], [r - 0.6, wall + 0.6], [r - 0.6, wall - 0.3]]);
    b.solid(() => void b.mat(FLOOR, '#b9b0a2').quad([street + 0.2, 0.02, -core - 0.5], [-street - 0.2, 0.02, -core - 0.5], [-street - 0.2, 0.02, outside + 0.8], [street + 0.2, 0.02, outside + 0.8])
      .quad([core + 0.5, 0.025, -street - 0.2], [-outside - 0.8, 0.025, -street - 0.2], [-outside - 0.8, 0.025, street + 0.2], [core + 0.5, 0.025, street + 0.2]));
    b.mat('iron-black').cylinder(0.02, 6, { y: 5.6, segments: 4 }).mat('brass').torus(1.1, 0.04, { y: 5.6 });
    b.mat('lamp').ring(12, 1.1, () => void b.sphere(0.09, { y: 5.66, segments: 6 }));
    b.light([0, 5, 0], { color: '#ffd9a0', intensity: 420, range: 20 });
    for (const [x, z, ry] of [[0, -core, 0], [core, 0, Math.PI / 2]] as const) b.at({ x, z, ry }, () => void b.mat('plaster', '#f1e7d2').arch(street * 2 - 0.5, 7.2, 0.4, { shape: 'pointed', pier: 0.5, top: 3.3 }));
  }
  b.mat('lead').box(size + 0.5, 0.2, size + 0.5, { x: mid, y: wall, z: -mid, skip: 'b' });
  if (b.lod < 2) parts.at(b, { x: 0, y: wall + 0.2, z: 0 }, () => drum(b, { r, h: 1.3, windows: 12, buttresses: false }, parts));
  b.at(0, wall + (b.lod === 2 ? 0.2 : 1.5), 0, () => leadDome(b, { r: r + 0.15, rise: b.lod === 2 ? 4.8 : 3.5, alem: 1.4 }));
  // Gates to the outside.
  for (const [x, z, ry] of [[-outside, 0, Math.PI / 2], [0, outside, Math.PI]] as const) b.at({ x, z, ry }, () => {
    if (b.lod === 2) return void b.mat(BRICK).box(street * 2, wall, 1);
    b.mat('limestone').arch(4.6, 5.4, 1, { z: 0.2, shape: 'pointed', pier: 1.5, top: wall - 5.4 });
    b.collideBox(1.5, 5, 1, { x: 3.05, z: 0.2 }).collideBox(1.5, 5, 1, { x: -3.05, z: 0.2 });
    if (!b.detail) b.mat('glass-dark').box(4.6, 5, 0.1, { z: 0.6 });
    b.sign('MISIR ÇARŞISI', 4, 0.75, { y: 6.1, z: -0.33, background: '#1f4436', color: '#f2dfae' });
  });
}
