import type { LandmarkBuilder, ModelBuilderApi } from '@contracts';
import { classicColumn } from '@kit/palace/index.ts';

type B = ModelBuilderApi;
/** Grey-brown weathered limestone, a little lighter where it is carved, sooty under the vault. */
const WALL = { mat: 'limestone', tint: '#a89e8c' }, CARVED = { mat: 'limestone-smooth', tint: '#b4aa98' }, SOOT = { mat: 'limestone', tint: '#8a7f6e' };

/** Metres. Half of the arch over the street, both pavements, the piers between and outside; depth along the street. */
const MAIN = 4, PIER = 6, WALK = 8.5, END = 10.2, HALF = 6.3;
/** Where the vaults begin, their crowns, the entablature, the deck. */
const SPRING = 3.6, CROWN = 6.3, LOW = 4.85, FRIEZE = 7, DECK = 9.2;
/** The street runs 2 m beside the middle of the footprint. */
const STREET = -2;

/** Wedge stones round an arch of half width `a` and rise `r`, long and short in turn; `inwards` = a rib below the vault. */
function ring(b: B, a: number, r: number, n: number, long: number, out: number, inwards = false): void {
  for (let i = 0; i < n; i++) {
    const t = ((i + 0.5) / n) * Math.PI, x = Math.cos(t) * a, y = Math.sin(t) * r, nx = Math.cos(t) / a, ny = Math.sin(t) / r, l = i % 2 ? long : long * 0.82, w = (Math.PI * Math.sqrt((a * a + r * r) / 2)) / n;
    b.at({ x, y: SPRING + y, z: 0, rz: Math.atan2(ny, nx) - Math.PI / 2 }, () => b.box(w * 0.94, l, out, { y: inwards ? -0.1 : 0, bevel: b.detail ? 0.02 : 0 }));
  }
}

/** Fluted column whose foot is covered with cut diamonds, and the block with a rosette between capital and entablature. */
function column(b: B): void {
  const h = FRIEZE - 1.3 - 0.95;
  classicColumn(b, { h, r: 0.29, order: 'corinthian', fluted: true, shaft: CARVED, trim: CARVED });
  if (b.lod === 2) return;
  b.mat(CARVED.mat, CARVED.tint).box(0.78, 0.95, 0.74, { y: h, bevel: b.detail ? 0.03 : 0 });
  if (!b.detail) return;
  for (let row = 0; row < 4; row++) for (let i = 0; i < 9; i++) {
    const a = ((i + (row % 2) / 2) / 9) * Math.PI * 2;
    b.at({ x: Math.sin(a) * 0.285, y: 0.52 + row * 0.17, z: Math.cos(a) * 0.285, ry: a }, () => b.at({ rz: Math.PI / 4 }, () => b.box(0.125, 0.125, 0.05, { skip: 'k' })));
  }
  for (const y of [h + 0.24, h + 0.7]) b.at({ x: 0, y, z: -0.37, rx: -Math.PI / 2 }, () => b.cylinder(0.15, 0.05, { segments: 8 }));
}

/** Front above an arch of half width `a` and rise `r` around x, and half of the vault behind it. */
function vault(b: B, x: number, a: number, r: number, n: number): void {
  const at = (i: number): [number, number] => [x + Math.cos((i / n) * Math.PI) * a, SPRING + Math.sin((i / n) * Math.PI) * r];
  for (let i = 0; i < n; i++) {
    const [x0, y0] = at(i), [x1, y1] = at(i + 1);
    b.mat(WALL.mat, WALL.tint).quad([x0, y0, -HALF], [x1, y1, -HALF], [x1, FRIEZE, -HALF], [x0, FRIEZE, -HALF]);
    b.mat(SOOT.mat, SOOT.tint).quad([x0, y0, -HALF], [x0, y0, 0], [x1, y1, 0], [x1, y1, -HALF]);
  }
  b.mat(WALL.mat, WALL.tint);
}

/** One of the two equal fronts; the wall stands on z = -HALF. */
function front(b: B): void {
  b.mat(WALL.mat, WALL.tint);
  vault(b, 0, MAIN, CROWN - SPRING, b.detail ? 28 : b.lod === 1 ? 14 : 8);
  b.mirrorX(() => {
    vault(b, (PIER + WALK) / 2, (WALK - PIER) / 2, LOW - SPRING, b.detail ? 16 : b.lod === 1 ? 8 : 4);
    for (const [x0, x1] of [[MAIN, PIER], [WALK, END]] as const) b.quad([x1, SPRING, -HALF], [x0, SPRING, -HALF], [x0, FRIEZE, -HALF], [x1, FRIEZE, -HALF]);
  });
  // Piers at the front, broad pedestals with two columns each.
  b.mirrorX(() => {
    for (const [x0, x1] of [[MAIN, PIER], [WALK, END]] as const) {
      const x = (x0 + x1) / 2, w = x1 - x0;
      b.mat(WALL.mat, WALL.tint).box(w, SPRING + 0.8, 1.6, { x, y: -0.8, z: -HALF + 0.8, skip: 'tb' });
      b.collideBox(w, FRIEZE, 2.5, { x, z: -HALF + 0.35 });
      b.mat(CARVED.mat, CARVED.tint).box(w - 0.06, 1.98, 0.95, { x, y: -0.7, z: -HALF - 0.42, bevel: b.detail ? 0.03 : 0 });
      if (b.lod < 2) {
        b.box(w + 0.1, 0.16, 1.1, { x, y: 1.17, z: -HALF - 0.42 }).box(w + 0.1, 0.22, 1.1, { x, y: 0, z: -HALF - 0.42 });
        if (b.detail) for (const s of [-1, 1]) b.box(w / 2 - 0.35, 0.62, 0.06, { x: x + (s * w) / 4.2, y: 0.38, z: -HALF - 0.92, skip: 'k' });
      }
      // Entablature and parapet step forward above the columns.
      b.mat(CARVED.mat, CARVED.tint).box(w + 0.05, 1.3, 0.95, { x, y: FRIEZE, z: -HALF - 0.45 }).box(w + 0.35, 0.42, 1.25, { x, y: FRIEZE + 1.3, z: -HALF - 0.5 });
      for (const s of b.lod < 2 ? [-1, 1] : [0]) b.box(b.lod < 2 ? 0.62 : w, 1.85, 0.62, { x: x + s * 0.46, y: DECK - 0.5, z: -HALF - 0.42 }).box(b.lod < 2 ? 0.74 : w, 0.16, 0.74, { x: x + s * 0.46, y: DECK + 1.35, z: -HALF - 0.42 });
    }
  });
  b.instances([-1, 1].flatMap((s) => [(MAIN + PIER) / 2, (WALK + END) / 2].flatMap((x) => [-0.46, 0.46].map((d) => ({ x: s * x + d, y: 1.3, z: -HALF - 0.42 })))), () => column(b));
  b.mat(CARVED.mat, CARVED.tint).box(END * 2, 1.3, 0.5, { y: FRIEZE, z: -HALF - 0.05 }).box(END * 2 + 0.2, 0.3, 0.75, { y: FRIEZE + 1.42, z: -HALF - 0.1 });
  parapet(b);
  if (b.lod === 2) return;
  b.at(0, 0, -HALF - 0.07, () => {
    b.mat(WALL.mat, '#b0a694');
    ring(b, MAIN, CROWN - SPRING, b.detail ? 33 : 15, 0.86, 0.16);
    b.mirrorX(() => b.at((PIER + WALK) / 2, 0, 0, () => ring(b, (WALK - PIER) / 2, LOW - SPRING, b.detail ? 13 : 7, 0.52, 0.14)));
  });
  if (!b.detail) return;
  // Rows of small corbels like honeycombs under the cornice.
  for (const [y, step, w, out] of [[FRIEZE + 0.35, 0.5, 0.2, 0.42], [FRIEZE + 0.75, 0.5, 0.3, 0.56], [FRIEZE + 1.1, 0.25, 0.14, 0.68]] as const) {
    const n = Math.floor((END * 2 - 0.4) / step);
    b.mat(CARVED.mat, CARVED.tint).instances(Array.from({ length: n }, (_, i) => (i - (n - 1) / 2) * step).filter((x) => ![(MAIN + PIER) / 2, (WALK + END) / 2].some((c) => Math.abs(Math.abs(x) - c) < 1)).map((x) => ({ x, y, z: -HALF - 0.1 - out / 4 })), () => b.box(w, 0.34, out, { taper: [0.7, 1.25] }));
  }
}

/** Pierced stone: circles and stars between posts. */
function parapet(b: B): void {
  const z = -HALF - 0.18, parts = [[0, MAIN * 2 + 0.1], [(PIER + WALK) / 2, WALK - PIER + 0.1], [-(PIER + WALK) / 2, WALK - PIER + 0.1]] as const;
  for (const [x, w] of parts) {
    b.mat(CARVED.mat, CARVED.tint).box(w, 0.24, 0.4, { x, y: DECK, z }).box(w, 0.2, 0.46, { x, y: DECK + 1.2, z });
    if (!b.detail) b.box(w, 0.96, 0.16, { x, y: DECK + 0.24, z });
    else b.at(x, DECK + 0.24, z, () => b.lattice(w, 0.96, { pattern: 'diamond', step: 0.48, bar: 0.1, depth: 0.16, border: 0.06 }).lattice(w, 0.96, { pattern: 'grid', step: 0.48, bar: 0.07, depth: 0.13, border: 0 }));
    b.collideBox(w, 1.4, 0.4, { x, y: DECK, z });
  }
}

/** Arcade between street and pavement, walls behind the pavements, ribs of the vault. */
function inside(b: B): void {
  const rows = [-1.95, 1.95], wide = 1.1, gaps = [[-(1.95 + HALF - 1.6 + wide / 2) / 2, HALF - 1.6 - 1.95 - wide / 2], [0, 3.9 - wide], [(1.95 + HALF - 1.6 + wide / 2) / 2, HALF - 1.6 - 1.95 - wide / 2]] as const;
  b.mirrorX(() => {
    for (const z of rows) {
      b.mat(SOOT.mat, SOOT.tint).box(PIER - MAIN, SPRING + 0.8, wide, { x: (MAIN + PIER) / 2, y: -0.8, z, skip: 'tb' });
      b.collideBox(PIER - MAIN, SPRING, wide, { x: (MAIN + PIER) / 2, z });
    }
    if (b.lod < 2) for (const [z, w] of gaps) b.at({ x: (MAIN + PIER) / 2, y: 0, z, ry: Math.PI / 2 }, () => b.arch(w - 0.1, SPRING - 0.12, PIER - MAIN, { shape: 'round', pier: 0.06, top: 0.13 }));
    // The wall behind the pavement.
    b.box(END - WALK, SPRING + 0.8, HALF * 2 - 3.2, { x: (WALK + END) / 2, y: -0.8, skip: 'tb' });
    b.collideBox(END - WALK, SPRING, HALF * 2 - 3.2, { x: (WALK + END) / 2 });
    if (!b.detail) return;
    b.mat(CARVED.mat, '#9c917f');
    b.instances([...rows, -HALF + 1.2, HALF - 1.2].flatMap((z) => [-0.3, 0, 0.3].map((d) => ({ x: MAIN - 0.02, z: z + d }))), () => b.box(0.34, 0.6, 0.3, { y: 0 }).cylinder(0.12, SPRING - 1.1, { y: 0.6, segments: 8 }).box(0.36, 0.36, 0.32, { y: SPRING - 0.5, taper: 1.15 }));
    b.instances([...rows, -HALF + 1.2, HALF - 1.2].map((z) => ({ x: WALK + 0.02, z })), () => b.box(0.3, 0.6, 0.6).box(0.24, SPRING - 1, 0.44, { y: 0.6 }).box(0.36, 0.34, 0.6, { y: SPRING - 0.42 }));
  });
  if (b.lod === 2) return;
  b.mat(SOOT.mat, '#968b79');
  for (const z of [-4.1, -1.95, 1.95, 4.1]) b.at(0, 0, z, () => ring(b, MAIN, CROWN - SPRING, b.detail ? 27 : 11, 0.1 + 0.02, 0.62, true));
}

/**
 * Bridge of the Çırağan Palace (1870s): it carried the sultan from the palace to the grove of Yıldız, over the street. A triumphal arch of
 * three vaults with paired columns on both fronts and an arcade between street and pavements inside. Looked at: eighteen photographs of the
 * passage on Wikimedia Commons (2026); measured from the footprint, the 7 m street and the height limit of 4.3 m beside it.
 * Origin: middle of the footprint at street level, -Z to the south-west, +X to the grove.
 */
export default {
  build(b) {
    b.at(STREET, 0, 0, () => {
      for (const ry of [0, Math.PI]) b.at({ ry }, () => front(b));
      inside(b);
      b.mat(WALL.mat, WALL.tint).box(END * 2, 0.4, HALF * 2, { y: DECK - 0.42, skip: 'b' });
      // Both ends of the bridge.
      for (const s of [-1, 1]) b.box(0.3, FRIEZE + 2, HALF * 2, { x: s * (END - 0.15), y: -0.8 }).box(0.3, DECK - FRIEZE, HALF * 2, { x: s * (END - 0.15), y: FRIEZE });
      b.collideBox(END * 2, DECK - CROWN, HALF * 2, { y: CROWN }).collideBox(END * 2 + 0.4, 0.4, HALF * 2 + 1.6, { y: DECK - 0.4 });
      b.mirrorX(() => b.collideBox(WALK - PIER, CROWN - LOW, HALF * 2, { x: (PIER + WALK) / 2, y: LOW }).collideBox(PIER - MAIN + 0.7, CROWN - 5, HALF * 2, { x: (MAIN + PIER) / 2 - 0.35, y: 5 }).collideBox(PIER - MAIN, CROWN - SPRING, HALF * 2, { x: (MAIN + PIER) / 2, y: SPRING }).collideBox(END - WALK, CROWN - SPRING, HALF * 2, { x: (WALK + END) / 2, y: SPRING }));
      // Towards the palace the bridge ends at its garden wall.
      b.mat(CARVED.mat, CARVED.tint).box(0.4, 1.4, HALF * 2, { x: -END + 0.2, y: DECK });
      b.collideBox(0.4, 1.4, HALF * 2, { x: -END + 0.2, y: DECK });
      // Lamps on the ribs over the street and on the walls behind the pavements.
      if (b.lod < 2) for (const [x, z] of [[0, -1.95], [0, 1.95], [-WALK, 0], [WALK, 0]] as const) {
        const y = x ? 3.1 : CROWN - 0.55, at = x - Math.sign(x) * 0.3;
        b.mat('iron-black').box(x ? 0.4 : 0.06, x ? 0.06 : 0.6, 0.06, { x: x ? x - Math.sign(x) * 0.16 : 0, y: x ? y + 0.2 : y, z }).mat('lamp', '#ffdca4').cylinder(0.13, 0.24, { x: at, y: x ? y - 0.02 : y - 0.12, z, top: 0.08, segments: 8 });
        b.light([at, y - 0.3, z], { color: '#ffd39a', intensity: x ? 45 : 120, range: x ? 9 : 15, when: 'night' });
      }
    });
    // The slope of the grove leans against the bridge.
    b.mat('limestone', '#8f8a7d').box(3, DECK - 0.1, HALF * 2 - 0.2, { x: STREET + END + 1.4, y: -0.8, skip: 'b' });
    b.collideBox(3, DECK - 0.9, HALF * 2 - 0.2, { x: STREET + END + 1.4 });
    b.anchor('photo.1', [STREET, 0, -26], Math.PI).anchor('photo.2', [STREET, 0, 26], 0);
  },
} satisfies LandmarkBuilder;
