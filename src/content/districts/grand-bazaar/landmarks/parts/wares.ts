/**
 * What lies in the show windows of the Grand Bazaar. Trades: 0 gold, 1 carpets, 2 cloth, 3 lamps and ceramics, 4 leather.
 * `farGoods` is the coarse row at the back of every window; `WARES` are sets of 1.2 m for the front, three per trade, seen from near.
 * Frame: the glass is the plane z = 0, the customer stands at −Z, y = 0 is the street.
 */
import type { ModelBuilderApi } from '@contracts';
import { ball, DRY, flakes, GLAZE, lump, pick, SATIN, sheet, TAU } from '@kit/props/market/shapes.ts';
import { rug, scarf } from '@kit/props/market/goods.ts';
import { SET } from './bays.ts';

/** Height of the base below the window. */
export const SILL = [0.85, 0.14, 0.5, 0.5, 0.5] as const;
const TOP = 2.76, W = 1.14;
const GOLD = '#e6aa28', PALE_GOLD = '#f3cf6a';
const VELVET = ['#5a0f1e', '#1c2448', '#efe4cf'] as const;
const CLOTH = ['#a3262a', '#22457a', '#d9c7a0', '#2f6b4f', '#8b2e63', '#c4742a', '#e6b93c', '#1f7a86'] as const;
const LEATHER = ['#6b3a1f', '#8c5a2b', '#3d2517', '#a4713f', '#7a1f1c', '#1f1a18'] as const;
const GLASS = ['#7a1a12', '#143266', '#8a5410', '#12503a', '#4a1f60', '#125a66', '#8a3414'] as const;
const BACK = ['#5e4a38', '#524236', '#75664f', '#625040', '#685844'] as const;

type Draw = (b: ModelBuilderApi) => void;
/** A sheet that only its front shows. */
const card = (b: ModelBuilderApi, w: number, h: number, x: number, y: number, z: number): void => void b.box(w, h, 0.02, { x, y, z, skip: 'tblrk' });

/** Round flat thing that looks to −Z. */
function disc(b: ModelBuilderApi, r: number, x: number, y: number, z: number, n = 9): void {
  const at = [x, y, z], normals = [0, 0, -1], tri: number[] = [];
  for (let i = 0; i < n; i++) { const a = (i / n) * TAU; at.push(x + r * Math.cos(a), y + r * Math.sin(a), z); normals.push(0, 0, -1); tri.push(0, 1 + ((i + 1) % n), 1 + i); }
  b.mesh(at, tri, { normals });
}

export function farGoods(b: ModelBuilderApi, kind: number, open: number, recess: number): void {
  const sill = SILL[kind]!, z = recess - 0.05;
  // The wall behind takes up the light of the strip above.
  b.mat('led-white', BACK[kind]!);
  card(b, open, TOP - sill + 0.04, 0, sill, recess - 0.012);
  // One group per set of fine goods and no wider, so that nothing coarse looks out between two sets.
  const slots = Math.max(1, Math.floor(open / SET)), wide = Math.min(1.12, open);
  for (let s = 0; s < slots; s++) {
    const mid = (s - (slots - 1) / 2) * (open / slots);
    if (kind === 1) {
      b.mat('kilim', pick(['#ffffff', '#e8c8b0', '#c8d0e8'], Math.floor(b.random() * 3)));
      card(b, wide, 2.35, mid, 0.3, z);
      continue;
    }
    const n = kind === 2 || kind === 4 ? 3 : 2, step = (TOP - sill) / 4;
    for (let r = 0; r < 4; r++) {
      const y = sill + r * step;
      if (r) b.mat('wood-light', '#8a623c').box(wide, 0.025, 0.07, { y: y - 0.025, x: mid, z: recess - 0.04, skip: 'klr' });
      for (let i = 0; i < n; i++) {
        const w = wide / n - 0.06, x = mid + (i - (n - 1) / 2) * (wide / n), h = step * (0.55 + b.random() * 0.25);
        if (kind === 0) { b.mat('fabric', pick(VELVET, i + r)); card(b, w, step * 0.8, x, y, z); b.mat(GLAZE, GOLD); card(b, w * 0.8, 0.05, x, y + step * 0.2, z - 0.02); card(b, w * 0.6, 0.04, x, y + step * 0.52, z - 0.02); }
        else if (kind === 3) { b.mat(GLAZE, pick(['#1f5fae', '#f0ece0', '#1f8a8a', '#a8241c', '#d8a030'], Math.floor(b.random() * 5))); disc(b, h * 0.45, x, y + h * 0.5, z, 6); }
        else { b.mat(kind === 4 ? 'leather' : 'fabric', pick(kind === 4 ? LEATHER : CLOTH, Math.floor(b.random() * 8))); card(b, w, h, x, y, z); }
      }
    }
  }
}

/* ---------------------------------------------------------------- gold */

/** Chain that hangs in a bow of width w and drop h in front of z = 0, top at y = 0. */
function necklace(b: ModelBuilderApi, w: number, h: number, thick: number, stone?: string): void {
  b.mat(GLAZE, GOLD);
  sheet(b, 10, 1, (u, v) => { const a = Math.PI * u, k = 1 - (v * thick) / w; return [-Math.cos(a) * w * 0.5 * k, -(Math.max(0, Math.sin(a)) ** 0.8) * (h - v * thick), -0.004 - Math.sin(a) * 0.008]; });
  if (stone) { b.mat(GLAZE, stone); ball(b, 0.013, { y: -h - 0.012, z: -0.014, seg: 6, rings: 3 }); }
}

/** Velvet rolls full of bangles, the picture everybody has of these windows. */
const bangles: Draw = (b) => {
  for (let r = 0; r < 4; r++) b.at({ y: 0.95 + r * 0.2, z: 0.13 + r * 0.075 }, () => {
    b.mat('fabric', VELVET[r % 2]!).box(W, 0.1, 0.09, { y: -0.1, z: 0.02, skip: 'bklr' });
    b.at({ x: W / 2, rz: Math.PI / 2 }, () => {
      b.mat('fabric', '#efe4cf').cylinder(0.048, W, { segments: 8 });
      for (let i = 0; i < 24; i++) if ((i + r * 3) % 9 !== 8) b.mat(i % 3 ? GLAZE : 'gold', i % 4 ? GOLD : PALE_GOLD).cylinder(0.062 - (i % 3) * 0.003, 0.028, { y: 0.03 + i * ((W - 0.06) / 24), segments: 9, caps: false });
    });
  });
  for (let i = 0; i < 3; i++) b.at({ x: (i - 1) * 0.38, y: 1.84, z: 0.42, rx: 0.12 }, () => {
    b.mat('fabric', VELVET[(i + 1) % 2]!).box(0.34, 0.72, 0.03, { skip: 'b', z: 0.02 });
    for (let k = 0; k < 4; k++) b.at({ y: 0.68, z: 0.002 - k * 0.001 }, () => necklace(b, 0.12 + k * 0.05, 0.16 + k * 0.13, 0.014 + k * 0.004, pick(['#b5122a', '#0f7a4a', GOLD], i + k)));
  });
};

/** Busts with necklaces on two steps. */
const busts: Draw = (b) => {
  for (let r = 0; r < 2; r++) {
    b.mat('fabric', '#efe4cf').box(W, 0.12 + r * 0.72, 0.2, { y: 0.86, z: 0.14 + r * 0.22, skip: 'bklr' });
    for (let i = 0; i < 4; i++) b.at({ x: (i - 1.5) * 0.28, y: 0.98 + r * 0.72, z: 0.14 + r * 0.22 }, () => {
      const dark = (i + r) % 2 === 0;
      b.at({ s: [1, 1, 0.5] }, () => void b.mat('fabric', dark ? '#1c1418' : '#f1e8d8').lathe([[0.09, 0], [0.075, 0.05], [0.115, 0.24], [0.105, 0.33], [0.042, 0.39], [0.038, 0.47], [0, 0.48]], { segments: 10, caps: false }));
      for (let k = 0; k < 3; k++) b.at({ y: 0.4 - k * 0.012, z: -0.034 - k * 0.012, rx: 0.1 }, () => necklace(b, 0.1 + k * 0.035, 0.1 + k * 0.055, 0.012 + k * 0.006, pick(['#b5122a', '#0f7a4a', '#dfeaf4'], i + k + r)));
    });
  }
  b.mat(GLAZE, PALE_GOLD);
  flakes(b, 60, 0.022, () => [b.random(-0.52, 0.52), 0.985, b.random(0.03, 0.08)], { slim: 0.6 });
  for (let i = 0; i < 5; i++) b.at({ x: (i - 2) * 0.22, y: 2.7, z: 0.3 }, () => necklace(b, 0.14, 0.36, 0.02, pick(['#b5122a', GOLD], i)));
};

/** Trays of rings, and coins with their red ribbon on a board. */
const coins: Draw = (b) => {
  for (let r = 0; r < 3; r++) b.at({ y: 0.88 + r * 0.17, z: 0.1 + r * 0.14, rx: -0.45 }, () => {
    b.mat('wood-dark').box(W, 0.03, 0.17).mat('fabric', VELVET[(r + 1) % 2]!).box(W - 0.04, 0.012, 0.14, { y: 0.03, skip: 'b' });
    for (let i = 0; i < 16; i++) for (const z of [-0.035, 0.035]) b.at({ x: (i - 7.5) * 0.067, y: 0.042, z }, () => { b.mat(GLAZE, GOLD).cylinder(0.017, 0.012, { segments: 7, caps: false }); if ((i + r) % 2) b.mat(GLAZE, pick(['#e8f2fa', '#b5122a', '#1f5fae', '#0f7a4a'], i * 3 + r)).cone(0.008, 0.012, { y: 0.012, segments: 4 }); });
  });
  b.mat('fabric', '#5a0f1e').box(W, 1.15, 0.03, { y: 1.52, z: 0.5, skip: 'bk' }).mat('brass').box(W, 0.03, 0.05, { y: 2.67, z: 0.49 });
  for (let r = 0; r < 4; r++) for (let i = 0; i < 7; i++) b.at({ x: (i - 3) * 0.155, y: 1.68 + r * 0.265, z: 0.482 }, () => {
    b.mat('fabric', '#c8141e'); card(b, 0.045, 0.07, 0, 0.035, -0.002);
    b.mat(GLAZE, (i + r) % 3 ? GOLD : PALE_GOLD); disc(b, 0.05 - (r % 2) * 0.012, 0, 0, -0.008, 12);
    b.mat(GLAZE, '#c98a1a'); disc(b, 0.036 - (r % 2) * 0.008, 0, 0, -0.0095, 10);
    b.mat(GLAZE, PALE_GOLD); disc(b, 0.026 - (r % 2) * 0.006, 0, 0, -0.011, 8);
  });
};

/* ---------------------------------------------------------------- carpets */

/** Carpet with its picture to the street, lower edge at y. */
const hung = (b: ModelBuilderApi, w: number, h: number, y: number, z: number, i: number): void => void b.at({ y: y + h / 2, z, rx: -Math.PI / 2 }, () => rug(b, w, h, i));

const carpetPile: Draw = (b) => {
  hung(b, 0.98, 1.6, 1.06, 0.42, 1);
  for (let i = 0; i < 9; i++) {
    const w = 0.98 + ((i * 7) % 5) * 0.03, c = pick(['#8f1f24', '#1f3a5f', '#a8482a', '#5a1a2a', '#d0b070', '#2f4a3a'], i);
    b.mat('carpet', c).box(w, 0.085, 0.4, { x: ((i * 3) % 4 - 1.5) * 0.015, y: 0.15 + i * 0.09, z: 0.24, bevel: 0.03 });
    b.mat('fabric', '#efe2c4').box(w * 0.94, 0.012, 0.005, { y: 0.187 + i * 0.09, z: 0.038 });
  }
};

const carpetRolls: Draw = (b) => {
  hung(b, 1.04, 0.95, 1.72, 0.5, 2);
  for (let i = 0; i < 6; i++) b.at({ x: (i - 2.5) * 0.185, y: 0.14, z: 0.16 + (i % 2) * 0.12, rz: ((i * 5) % 3 - 1) * 0.03, rx: 0.07 }, () => {
    const h = 1.3 + ((i * 3) % 4) * 0.08, c = pick(['#1f3a5f', '#8f1f24', '#c89a3c', '#5a1a2a', '#2f4a3a', '#a8482a'], i);
    b.mat('carpet', c).cylinder(0.083, h, { segments: 10 });
    for (const [y, t, k] of [[0.06, 0.05, '#e2c48a'], [0.16, 0.14, pick(CLOTH, i + 3)], [h * 0.5, 0.2, '#e2c48a'], [h * 0.5 + 0.05, 0.1, pick(CLOTH, i)], [h - 0.3, 0.14, pick(CLOTH, i + 3)], [h - 0.1, 0.05, '#e2c48a']] as const) b.mat('carpet', k).cylinder(0.085 + (t === 0.1 ? 0.002 : 0), t, { y, segments: 10, caps: false });
    b.mat('fabric', '#e8d8b0').cylinder(0.05, 0.012, { y: h, segments: 8 });
  });
};

const kilims: Draw = (b) => {
  for (const [i, x] of [-0.29, 0.29].entries()) b.at({ x }, () => hung(b, 0.52, 1.75, 0.92, 0.4 - i * 0.04, i * 2));
  b.mat('wood-dark').box(W, 0.3, 0.4, { y: 0.14, z: 0.25, skip: 'bk' });
  for (let r = 0; r < 2; r++) for (let i = 0; i < 3 - r; i++) b.at({ x: (i - (2 - r) / 2) * 0.37, y: 0.45 + r * 0.2, z: 0.2 + r * 0.06, rx: -0.25 }, () => void b.mat('kilim', pick(['#ffffff', '#ffd8b8', '#c8d8f0', '#f0c0b8'], i + r * 3)).box(0.35, 0.34, 0.13, { round: 0.055 }));
};

/* ---------------------------------------------------------------- cloth */

const scarves: Draw = (b) => {
  for (let r = 0; r < 2; r++) {
    const y = 2.62 - r * 1.02, z = 0.34 - r * 0.16;
    b.mat('brass').at({ x: W / 2, y, z, rz: Math.PI / 2 }, () => void b.cylinder(0.01, W, { segments: 6 }));
    for (let i = 0; i < 5; i++) b.at({ x: (i - 2) * 0.225, y, z }, () => scarf(b, i * 2 + r * 5, 0.24, 0.84 + ((i * 3 + r) % 3) * 0.05));
  }
};

const folded: Draw = (b) => {
  for (let r = 0; r < 4; r++) {
    const y = 0.52 + r * 0.55;
    if (r) b.mat('wood-light', '#a87b4c').box(W + 0.04, 0.025, 0.36, { y: y - 0.025, z: 0.32, skip: 'k' });
    for (let i = 0; i < 3; i++) for (let k = 0; k < 4 + ((i + r) % 3); k++) {
      const c = pick(CLOTH, i * 3 + k * 2 + r * 5), x = (i - 1) * 0.38 + (((k * 5) % 3) - 1) * 0.007, at = y + k * 0.056;
      b.mat('fabric', c).box(0.33, 0.052, 0.28, { x, y: at, z: 0.32, bevel: 0.014 });
      // The fold shows a stripe of the pattern.
      b.mat('fabric', pick(CLOTH, k + i + 2)); card(b, 0.31, 0.012, x, at + 0.02, 0.178);
    }
  }
};

const bolts: Draw = (b) => {
  for (let i = 0; i < 7; i++) b.at({ x: (i - 3) * 0.155, y: 0.5, z: 0.16 + (i % 2) * 0.1, rx: 0.1 }, () => {
    b.mat('fabric', pick(CLOTH, i * 3 + 1)).cylinder(0.068, 0.95 + (i % 3) * 0.07, { segments: 9 });
    b.mat('fabric', pick(CLOTH, i + 2)).cylinder(0.07, 0.03, { y: 0.8, segments: 9, caps: false });
  });
  // Peshtemals: flat cloths with stripes at the hem.
  for (let i = 0; i < 4; i++) b.at({ x: (i - 1.5) * 0.28, y: 2.66, z: 0.42 }, () => {
    const c = pick(['#e9e0cc', '#1f7a86', '#c84a3a', '#e6b93c'], i);
    b.mat('fabric', c); sheet(b, 6, 2, (u, v) => [(u - 0.5) * 0.26, -v * 1.05, 0.014 * Math.sin(u * 14 + i)]);
    for (const [y, t] of [[0.7, 0.05], [0.8, 0.02], [0.86, 0.09]] as const) { b.mat('fabric', pick(['#1f3a6a', '#f2e6cc', '#f2e6cc', '#8a1f2a'], i)); sheet(b, 6, 1, (u, v) => [(u - 0.5) * 0.26, -y - v * t, 0.014 * Math.sin(u * 14 + i) - 0.004]); }
  });
};

/* ---------------------------------------------------------------- lamps and ceramics */

/** Round lamp of glass mosaic on a chain that hangs from (0, 0, 0): a dark glowing ball with rows of paler stones. */
function glassLamp(b: ModelBuilderApi, r: number, drop: number, i: number): void {
  const y = -drop - r, tone = pick(GLASS, i), stones = [pick(['#d09a48', '#c8b080', '#5a9cb0'], i), pick(['#b8602c', '#b8b498', '#c07c28'], i)] as const;
  b.mat('led-white', tone); ball(b, r, { y, seg: 11, rings: 6, squash: 0.94 });
  for (let j = 0; j < 5; j++) {
    const a = 0.72 + j * 0.36, n = 11, s = Math.sin(a) * r * 1.03, h = Math.cos(a) * r * 0.98, k = r * 0.13;
    b.mat('led-white', stones[j % 2]!);
    b.at({ y: y + h }, () => void b.ring(n, s, () => void b.at({ rx: Math.PI / 2 - a }, () => void b.quad([k, 0, 0], [0, -k, 0], [-k, 0, 0], [0, k, 0])), { start: (j % 2) * (Math.PI / n) }));
  }
  b.mat('brass').lathe([[r * 0.42, y + r * 0.84], [r * 0.34, y + r * 0.98], [r * 0.1, y + r * 1.2], [0.006, y + r * 1.36]], { segments: 9, caps: false }).lathe([[0, y - r * 1.3], [r * 0.07, y - r * 1.12], [r * 0.32, y - r * 0.86]], { segments: 9, caps: false });
  b.cylinder(0.004, drop, { y: -drop, segments: 3, caps: false });
}

/** The same ball on a brass foot, 0.4 m. */
function standLamp(b: ModelBuilderApi, i: number): void {
  b.at({ y: 0.42 }, () => glassLamp(b, 0.085, 0.02, i));
  b.mat('brass').lathe([[0.075, 0], [0.07, 0.015], [0.018, 0.04], [0.014, 0.16], [0.04, 0.23]], { segments: 9, caps: false });
}

/** Painted plate, picture to the street, foot at y = 0. */
function plate(b: ModelBuilderApi, r: number, i: number): void {
  const [ground, ink, dot] = pick([['#f7f5ee', '#1f4fa8', '#c8281c'], ['#1f5fae', '#f7f5ee', '#3fb6c0'], ['#f7f5ee', '#1f8a8a', '#c8281c'], ['#a8241c', '#f7f5ee', '#1f4fa8']] as const, i);
  b.mat(GLAZE, ink); disc(b, r, 0, r, -0.01, 18);
  b.mat(GLAZE, ground); disc(b, r * 0.92, 0, r, -0.012, 18);
  b.mat(GLAZE, ink); disc(b, r * 0.56, 0, r, -0.0135, 14);
  b.mat(GLAZE, ground); disc(b, r * 0.52, 0, r, -0.015, 14);
  const leaf = (n: number, at: number, w: number, h: number, z: number, turn = 0): void => {
    for (let k = 0; k < n; k++) b.at({ y: r, rz: (k / n) * TAU + turn }, () => void b.quad([w, at, z], [0, at - h, z], [-w, at, z], [0, at + h, z]));
  };
  b.mat(GLAZE, ink); leaf(11, r * 0.74, r * 0.09, r * 0.14, -0.0135); leaf(6, r * 0.28, r * 0.09, r * 0.2, -0.017);
  b.mat(GLAZE, dot); leaf(11, r * 0.74, r * 0.05, r * 0.05, -0.0135, Math.PI / 11); leaf(6, r * 0.34, r * 0.05, r * 0.07, -0.017, Math.PI / 6); disc(b, r * 0.1, 0, r, -0.0185, 7);
}

const lamps: Draw = (b) => {
  for (let i = 0; i < 8; i++) b.at({ x: ((i % 5) - 2 + (i > 4 ? 0.5 : 0)) * 0.235, y: TOP, z: i > 4 ? 0.36 : 0.02 }, () => glassLamp(b, pick([0.1, 0.125, 0.085, 0.115], i), 0.1 + ((i * 7) % 5) * 0.17, i * 5 + 1));
  for (let i = 0; i < 3; i++) b.at({ x: (i - 1) * 0.36, y: 0.5, z: 0.26 }, () => standLamp(b, i * 2));
};

const plates: Draw = (b) => {
  for (let r = 0; r < 3; r++) {
    const y = 1.12 + r * 0.54;
    b.mat('wood-light', '#8a623c').box(W + 0.04, 0.025, 0.22, { y: y - 0.025, z: 0.42, skip: 'k' });
    for (let i = 0; i < 3; i++) b.at({ x: (i - 1) * 0.38, y, z: 0.42, rx: 0.12 }, () => plate(b, 0.175, i + r * 2));
  }
  // Bowls stand on the sill, piled into each other.
  for (let i = 0; i < 4; i++) for (let k = 0; k < 3; k++) b.at({ x: (i - 1.5) * 0.28, y: 0.5 + k * 0.045, z: 0.2 }, () => {
    b.mat(GLAZE, pick(['#1f5fae', '#1f8a8a', '#a8241c', '#e0a02c'], i + k)).lathe([[0.05, 0], [0.09, 0.03], [0.125, 0.095]], { segments: 12, caps: false });
    b.mat(GLAZE, '#f5f1e6').lathe([[0.125, 0.095], [0.118, 0.095], [0.06, 0.03], [0, 0.026]], { segments: 12, caps: false });
  });
};

const eyes: Draw = (b) => {
  for (let i = 0; i < 4; i++) b.at({ x: (i - 1.5) * 0.28, y: 0.5, z: 0.18 }, () => standLamp(b, i * 3 + 1));
  for (let i = 0; i < 9; i++) {
    const x = (i - 4) * 0.125;
    b.mat('iron-black').cylinder(0.003, 1.5, { x, y: TOP - 1.5, z: 0.14, segments: 3, caps: false });
    for (let k = 0; k < 6; k++) {
      const r = 0.026 + ((i + k * 2) % 3) * 0.012, y = TOP - 0.2 - k * 0.22 - (i % 2) * 0.1;
      ([[1, '#123f9a'], [0.62, '#f4f7fa'], [0.4, '#4aa8dc'], [0.18, '#0c1018']] as const).forEach(([q, c], n) => { b.mat(GLAZE, c); disc(b, r * q, x, y, 0.134 - n * 0.0015, n < 2 ? 10 : 7); });
    }
  }
};

/* ---------------------------------------------------------------- leather */

function bag(b: ModelBuilderApi, i: number): void {
  const c = pick(LEATHER, i), w = 0.27 + (i % 3) * 0.02, h = 0.2 + (i % 2) * 0.04;
  b.mat('leather', c).box(w, h, 0.1, { bevel: 0.022 });
  b.mat('leather', pick(LEATHER, i + 2)).box(w * 0.9, h * 0.5, 0.012, { y: h * 0.48, z: -0.052, bevel: 0.004 });
  b.mat('brass').box(0.03, 0.035, 0.012, { y: h * 0.46, z: -0.062 });
  b.mat('leather', c).tube([[-w * 0.3, h * 0.96, 0], [-w * 0.26, h + 0.1, 0], [0, h + 0.15, 0], [w * 0.26, h + 0.1, 0], [w * 0.3, h * 0.96, 0]], 0.009, { segments: 4 });
}

const bags: Draw = (b) => {
  for (let r = 0; r < 4; r++) {
    const y = 0.51 + r * 0.55;
    if (r) b.mat('wood-light', '#a87b4c').box(W + 0.04, 0.025, 0.34, { y: y - 0.025, z: 0.34, skip: 'k' });
    for (let i = 0; i < 3; i++) b.at({ x: (i - 1) * 0.38, y, z: 0.3, ry: ((i + r) % 3 - 1) * 0.12 }, () => bag(b, i * 2 + r * 3));
  }
};

const jackets: Draw = (b) => {
  b.mat('steel').at({ x: W / 2, y: 2.6, z: 0.3, rz: Math.PI / 2 }, () => void b.cylinder(0.012, W, { segments: 6 }));
  for (let i = 0; i < 4; i++) b.at({ x: (i - 1.5) * 0.25, y: 1.72, z: 0.28, ry: 0.55 }, () => {
    const c = pick(LEATHER, i * 5 + 1);
    b.mat('steel').tube([[-0.12, 0.76, 0], [0, 0.83, 0], [0.12, 0.76, 0]], 0.006, { segments: 4 });
    b.mat('leather', c).at({ s: [1, 1, 0.45] }, () => void b.lathe([[0.17, 0], [0.18, 0.1], [0.165, 0.35], [0.19, 0.62], [0.16, 0.72], [0.07, 0.78]], { segments: 10, caps: false }));
    for (const s of [1, -1]) b.tube([[s * 0.17, 0.69, 0], [s * 0.215, 0.4, -0.02], [s * 0.2, 0.08, -0.05]], 0.05, { segments: 6 });
    b.mat('steel').box(0.008, 0.7, 0.006, { y: 0.03, z: -0.085 });
    b.mat('leather', c); for (const s of [1, -1]) b.at({ x: s * 0.05, y: 0.56, z: -0.082, rz: -s * 0.3 }, () => void b.box(0.07, 0.2, 0.012));
  });
  slippers(b, 2);
};

/** Yemeni: flat bright shoes with a pointed toe, pair by pair on sloping shelves. */
function slippers(b: ModelBuilderApi, rows: number): void {
  for (let r = 0; r < rows; r++) b.at({ y: 0.54 + r * 0.32, z: 0.22 + r * 0.05, rx: -0.4 }, () => {
    b.mat('wood-light', '#a87b4c').box(W, 0.02, 0.3, { y: -0.02 });
    for (let i = 0; i < 10; i++) b.at({ x: (i - 4.5) * 0.112 + (i % 2 ? -0.012 : 0.012) }, () => {
      const c = pick(['#a3262a', '#1f1a18', '#c4742a', '#22457a', '#7a1f4a', '#d8b46a', '#2f6b4f'], (i >> 1) + r * 3);
      b.mat('leather', c); lump(b, 0.085, 0.06, 0.24, { seg: 8, rings: 3 });
      b.mat(DRY, '#2a1a12').at({ y: 0.05, z: 0.045, s: [1, 0.3, 1] }, () => ball(b, 0.031, { seg: 7, rings: 2, squash: 1 }));
    });
  });
}

const shoes: Draw = (b) => {
  slippers(b, 5);
  for (let i = 0; i < 8; i++) { b.mat('leather', pick(LEATHER, i)); card(b, 0.04, 0.62, (i - 3.5) * 0.14, 2.1, 0.5); b.mat('brass').box(0.05, 0.05, 0.012, { x: (i - 3.5) * 0.14, y: 2.69, z: 0.49 }); }
  b.mat(SATIN, '#8a623c').box(W, 0.03, 0.04, { y: 2.73, z: 0.5 });
};

/** By `<trade>-<variant>`, as `setsOf` asks for them. */
export const WARES: Readonly<Record<string, Draw>> = Object.fromEntries(
  [[bangles, busts, coins], [carpetPile, carpetRolls, kilims], [scarves, folded, bolts], [lamps, plates, eyes], [bags, jackets, shoes]].flatMap((set, k) => set.map((draw, i): [string, Draw] => [`${k}-${i}`, (b) => {
    // Hides the coarse goods behind.
    b.mat('led-white', BACK[k]!); card(b, 1.24, TOP - SILL[k]! + 0.03, 0, SILL[k]!, 0.52);
    draw(b);
  }])),
);
/** Triangles of one set at most. */
export const SET_BUDGET = 3600;
