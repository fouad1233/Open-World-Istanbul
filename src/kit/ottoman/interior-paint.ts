import { hash2 } from '@core';
import { LAYERS, type Layer } from './interior-skin.ts';

/** Colours of one hall. */
export interface Palette {
  /** Ground of vaults and domes, and the lines and flowers on it. */
  ground: string; line: string; first: string; second: string; gold: string;
  /** Ground of the friezes. */
  band: string;
  tile: { ground: string; blue: string; turquoise: string; red: string };
  carpet: { ground: string; niche: string; line: string };
  stripes: readonly [string, string];
  /** Small glass or stone cubes in the painted ground. */
  mosaic?: boolean;
}

export const SIZE = 512;
const PI = Math.PI, S = SIZE;
type C = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;

const fill = (c: C, color: string, x = 0, y = 0, w = S, h = S): void => { c.fillStyle = color; c.fillRect(x, y, w, h); };

/** Draws `fn` so that it comes in again on the other side of the picture. */
function wrap(c: C, x: number, y: number, fn: () => void, upright = true): void {
  for (const dx of [-S, 0, S]) for (const dy of upright ? [-S, 0, S] : [0]) { c.save(); c.translate(x + dx, y + dy); fn(); c.restore(); }
}

function petals(c: C, n: number, r: number, w: number, color: string, turn = 0): void {
  c.fillStyle = color;
  for (let i = 0; i < n; i++) {
    c.save();
    c.rotate((i / n) * PI * 2 + turn);
    c.beginPath();
    c.moveTo(0, 0);
    c.bezierCurveTo(w, -r * 0.35, w * 0.9, -r * 0.8, 0, -r);
    c.bezierCurveTo(-w * 0.9, -r * 0.8, -w, -r * 0.35, 0, 0);
    c.fill();
    c.restore();
  }
}
const dot = (c: C, x: number, y: number, r: number, color: string): void => { c.fillStyle = color; c.beginPath(); c.arc(x, y, r, 0, PI * 2); c.fill(); };

/** Star flower with a ring round it. */
function rosette(c: C, r: number, p: Palette, ground: string): void {
  dot(c, 0, 0, r, p.gold); dot(c, 0, 0, r * 0.94, ground);
  petals(c, 12, r * 0.88, r * 0.17, p.first); petals(c, 12, r * 0.66, r * 0.1, p.gold, PI / 12); petals(c, 8, r * 0.46, r * 0.15, p.second); dot(c, 0, 0, r * 0.13, p.gold);
}

/** Winding stem with split leaves, as on Ottoman vaults. */
function stem(c: C, r: number, p: Palette, flip: 1 | -1): void {
  c.scale(flip, 1);
  c.lineCap = 'round';
  c.strokeStyle = p.line; c.lineWidth = r * 0.055;
  c.beginPath();
  for (let i = 0; i <= 44; i++) { const a = i * 0.19, q = r * (1 - i / 52); c.lineTo(Math.sin(a) * q, -Math.cos(a) * q); }
  c.stroke();
  for (let i = 1; i < 8; i++) {
    const a = i * 0.95, q = r * (1 - (a / 0.19) / 52);
    c.save(); c.translate(Math.sin(a) * q, -Math.cos(a) * q); c.rotate(a + 1.1);
    c.fillStyle = i % 2 ? p.first : p.second;
    const l = r * 0.36 * (1 - i * 0.07);
    c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(l * 0.55, -l * 0.15, l * 0.4, -l); c.quadraticCurveTo(l * 0.12, -l * 0.55, 0, 0); c.quadraticCurveTo(-l * 0.4, -l * 0.3, -l * 0.42, -l * 0.7); c.quadraticCurveTo(-l * 0.05, -l * 0.35, 0, 0); c.fill();
    c.restore();
  }
}

/** Little cubes of slightly different colour, or the grain of plaster. */
function grain(c: C, step: number, strength: number, seed: number): void {
  for (let y = 0; y < S; y += step) for (let x = 0; x < S; x += step) {
    const h = hash2(x + seed * 911, y - seed * 37) - 0.5;
    c.fillStyle = h > 0 ? `rgba(255,240,205,${h * strength})` : `rgba(20,10,0,${-h * strength})`;
    c.fillRect(x, y, step, step);
  }
}

const veins = (c: C, n: number, seed: number, color: string): void => {
  c.strokeStyle = color;
  for (let i = 0; i < n; i++) {
    const x0 = hash2(i, seed) * S, y0 = hash2(seed, i + 7) * S, a = 0.9 + hash2(i + 3, seed + 1) * 0.5;
    c.lineWidth = 0.6 + hash2(i, seed + 5) * 2.6; c.globalAlpha = 0.12 + hash2(i + 9, seed) * 0.3;
    for (const ox of [-S, 0, S]) { c.beginPath(); for (let k = 0; k < 12; k++) { const t = k * 24; c.lineTo(x0 + ox + Math.cos(a) * t + Math.sin(k * 1.3 + i) * 9, y0 + Math.sin(a) * t + Math.cos(k * 0.9 + i) * 7); } c.stroke(); }
  }
  c.globalAlpha = 1;
};

function glass(c: C, p: Palette, stained: boolean): void {
  fill(c, stained ? '#3a2f28' : '#4e4a42');
  const colors = stained ? ['#2f6fd0', '#d23a2c', '#e8b13a', '#2f9a62', '#f2ead6'] : ['#eef3f4', '#cfe0ea', '#fbf1d8'];
  if (stained) {
    for (let y = 26; y < S; y += 46) for (let x = 26 + ((y / 46) | 0) % 2 * 23; x < S; x += 46) { dot(c, x, y, 19, colors[Math.floor(hash2(x, y) * 5)]!); dot(c, x + 23, y, 5, '#f2ead6'); }
    c.save(); c.translate(S / 2, S * 0.56); petals(c, 10, 128, 30, '#d23a2c'); petals(c, 10, 88, 22, '#e8b13a', 0.3); petals(c, 6, 54, 18, '#f2ead6'); c.restore();
    c.strokeStyle = p.tile.turquoise; c.lineWidth = 22; c.strokeRect(17, 17, S - 34, S - 34);
    return;
  }
  // Round panes between plaster bars.
  for (let y = 0; y < 9; y++) for (let x = 0; x < 6; x++) { const X = (x + 0.5) * (S / 6), Y = (y + 0.5) * (S / 9); fill(c, colors[Math.floor(hash2(x + 3, y) * 3)]!, X - S / 14.6, Y - S / 22, S / 7.3, S / 11); }
}

/** Marble slabs: joints every half picture. */
function slabs(c: C, seed: number, dark: boolean): void {
  fill(c, dark ? '#b9b3a6' : '#e9e6df');
  for (let i = 0; i < 4; i++) { const h = hash2(i, seed) * 0.12; fill(c, `rgba(60,55,45,${h})`, (i % 2) * 256, i > 1 ? 256 : 0, 256, 256); }
  veins(c, 46, seed, dark ? '#5d564b' : '#7f8287');
  c.strokeStyle = 'rgba(70,62,50,.55)'; c.lineWidth = 2.5;
  for (const k of [0, 256]) { c.beginPath(); c.moveTo(k + 1, 0); c.lineTo(k + 1, S); c.moveTo(0, k + 1); c.lineTo(S, k + 1); c.stroke(); }
}

const PAINT: Record<Layer, (c: C, p: Palette) => void> = {
  plain: (c) => { fill(c, '#f4f2ee'); grain(c, 8, 0.1, 1); veins(c, 8, 3, '#b9b2a4'); },
  marble: (c) => slabs(c, 5, false),
  // Revetment: framed panels of book-matched stone.
  veneer: (c) => {
    slabs(c, 11, true);
    for (const [x, w, t] of [[20, 216, 'rgba(128,84,74,.42)'], [276, 216, 'rgba(92,112,100,.42)']] as const) { fill(c, '#e4dcc8', x, 20, w, 472); fill(c, '#8d8371', x + 9, 29, w - 18, 454); fill(c, t, x + 9, 29, w - 18, 454); c.save(); c.beginPath(); c.rect(x + 9, 29, w - 18, 454); c.clip(); c.lineWidth = 7; for (let i = 0; i < 9; i++) for (const s of [-1, 1]) { c.strokeStyle = i % 2 ? 'rgba(240,230,210,.2)' : 'rgba(40,30,24,.17)'; c.beginPath(); c.ellipse(x + w / 2 + s * w * 0.25, 256, 14 + i * 13, 50 + i * 26, s * 0.12, 0, PI * 2); c.stroke(); } c.restore(); }
  },
  vault: (c, p) => {
    fill(c, p.ground);
    for (const [x, y, f] of [[128, 128, 1], [384, 128, -1], [128, 384, -1], [384, 384, 1]] as const) wrap(c, x, y, () => stem(c, 118, p, f));
    for (const [x, y] of [[0, 0], [256, 256]] as const) wrap(c, x, y, () => rosette(c, 74, p, p.band));
    for (const [x, y] of [[256, 0], [0, 256]] as const) wrap(c, x, y, () => { petals(c, 8, 44, 11, p.second); dot(c, 0, 0, 9, p.gold); });
    grain(c, p.mosaic ? 4 : 8, p.mosaic ? 0.5 : 0.08, 2);
  },
  // One slice of a dome: foot at the bottom, crown at the top.
  sector: (c, p) => {
    fill(c, p.ground);
    fill(c, p.band, 0, 452, S, 60); fill(c, p.gold, 0, 446, S, 7);
    for (let i = 0; i < 4; i++) wrap(c, 64 + i * 128, 482, () => { petals(c, 8, 26, 8, p.gold); dot(c, 0, 0, 6, p.second); }, false);
    // Tall leaf in the middle, half leaves at the edges.
    for (const [x, h, a, b] of [[0, 372, p.band, p.first], [256, 286, p.first, p.band]] as const) wrap(c, x, 446, () => {
      const leaf = (w: number, k: number, color: string): void => { c.fillStyle = color; c.beginPath(); c.moveTo(-w * 0.55, 0); c.bezierCurveTo(-w * 1.25, -k * 0.35, -w * 0.85, -k * 0.62, 0, -k); c.bezierCurveTo(w * 0.85, -k * 0.62, w * 1.25, -k * 0.35, w * 0.55, 0); c.fill(); };
      leaf(108, h, p.gold); leaf(98, h - 14, a); leaf(72, h - 66, p.ground); leaf(62, h - 82, b);
      c.translate(0, -h * 0.32); rosette(c, 44, p, p.ground); c.translate(0, -h * 0.27); petals(c, 6, 32, 10, p.gold);
    }, false);
    for (const [x, f] of [[128, 1], [384, -1]] as const) wrap(c, x, 92, () => stem(c, 74, p, f), false);
    fill(c, p.gold, 0, 0, S, 8);
    grain(c, p.mosaic ? 4 : 8, p.mosaic ? 0.45 : 0.07, 3);
  },
  frieze: (c, p) => {
    fill(c, p.band); fill(c, p.gold, 0, 14, S, 12); fill(c, p.gold, 0, S - 26, S, 12); fill(c, p.first, 0, 38, S, 10); fill(c, p.first, 0, S - 48, S, 10);
    for (const [x, f] of [[128, 1], [384, -1]] as const) wrap(c, x, 256, () => stem(c, 150, { ...p, line: p.gold, first: p.gold }, f), false);
    for (const x of [0, 256]) wrap(c, x, 256, () => { petals(c, 8, 92, 24, p.second); petals(c, 8, 62, 15, p.gold, PI / 8); dot(c, 0, 0, 16, p.band); }, false);
  },
  tile: (c, p) => {
    const t = p.tile;
    fill(c, t.ground);
    const spray = (f: 1 | -1): void => {
      c.scale(f, 1); c.strokeStyle = t.blue; c.lineWidth = 5; c.lineCap = 'round';
      c.beginPath(); c.moveTo(0, 116); c.bezierCurveTo(70, 70, 86, -10, 44, -92); c.stroke();
      c.beginPath(); c.moveTo(0, 116); c.bezierCurveTo(24, 60, 30, 10, 8, -40); c.stroke();
      for (const [x, y, a] of [[60, 50, 0.9], [74, 0, 0.3], [66, -44, -0.2], [18, 34, -0.7]] as const) { c.save(); c.translate(x, y); c.rotate(a); petals(c, 1, 46, 11, t.turquoise); petals(c, 1, 34, 6, t.blue); c.restore(); }
      c.save(); c.translate(44, -88); c.rotate(-0.25); petals(c, 3, 46, 17, t.red, -0.35 * PI * 2); petals(c, 1, 52, 13, t.red); dot(c, 0, 0, 8, t.blue); c.restore();
    };
    for (const [x, y] of [[128, 130], [384, 386]] as const) wrap(c, x, y, () => { c.save(); spray(1); c.restore(); c.save(); spray(-1); c.restore(); dot(c, 0, -44, 27, t.blue); petals(c, 9, 31, 10, t.turquoise); petals(c, 9, 18, 6, t.ground, 0.3); dot(c, 0, -44, 7, t.red); });
    for (const [x, y] of [[384, 130], [128, 386]] as const) wrap(c, x, y, () => { petals(c, 12, 92, 21, t.blue); petals(c, 12, 74, 14, t.turquoise, PI / 12); petals(c, 8, 48, 14, t.ground); petals(c, 8, 34, 8, t.red); dot(c, 0, 0, 9, t.blue); });
    for (const [x, y] of [[0, 0], [256, 0], [0, 256], [256, 256]] as const) wrap(c, x, y, () => { petals(c, 4, 58, 13, t.blue, PI / 4); petals(c, 8, 36, 10, t.turquoise); petals(c, 4, 22, 7, t.red); dot(c, 0, 0, 6, t.ground); });
    for (const [x, y] of [[128, 256], [384, 256], [128, 0], [384, 0], [256, 130], [0, 386], [256, 386], [0, 130]] as const) wrap(c, x, y, () => { petals(c, 6, 21, 6, t.blue); dot(c, 0, 0, 5, t.red); });
    c.strokeStyle = 'rgba(40,60,70,.4)'; c.lineWidth = 2;
    for (let k = 0; k < S; k += 128) { c.beginPath(); c.moveTo(k + 1, 0); c.lineTo(k + 1, S); c.moveTo(0, k + 1); c.lineTo(S, k + 1); c.stroke(); }
  },
  // Two places of prayer side by side; Mecca is at the top.
  carpet: (c, p) => {
    const k = p.carpet;
    fill(c, k.ground);
    for (const x of [128, 384]) {
      const niche = (w: number, top: number, color: string): void => { c.fillStyle = color; c.beginPath(); c.moveTo(x - w, 470); c.lineTo(x - w, top + 110); c.bezierCurveTo(x - w, top + 60, x - w * 0.4, top + 46, x, top); c.bezierCurveTo(x + w * 0.4, top + 46, x + w, top + 60, x + w, top + 110); c.lineTo(x + w, 470); c.fill(); };
      niche(106, 46, k.line); niche(100, 56, k.niche);
      for (const [y, r] of [[250, 44], [385, 28]] as const) { c.save(); c.translate(x, y); petals(c, 8, r, r * 0.26, k.line); petals(c, 8, r * 0.6, r * 0.16, k.ground, 0.4); c.restore(); }
    }
    fill(c, k.line, 0, 0, S, 13); fill(c, k.ground, 0, 13, S, 9); fill(c, k.line, 0, 22, S, 4);
    grain(c, 4, 0.16, 6);
  },
  window: (c, p) => glass(c, p, false),
  stained: (c, p) => glass(c, p, true),
  stripes: (c, p) => { fill(c, p.stripes[0]); fill(c, p.stripes[1], 256, 0, 256, S); grain(c, 8, 0.12, 8); for (const x of [0, 256]) fill(c, 'rgba(50,40,30,.45)', x, 0, 5, S); },
  // Six wings and a golden star where the face is covered.
  seraph: (c, p) => {
    fill(c, p.ground); grain(c, 4, 0.4, 9);
    c.translate(256, 262);
    for (const [a, l, n] of [[0.5, 236, 9], [-0.5, 236, 9], [1.75, 226, 9], [-1.75, 226, 9], [2.75, 238, 8], [-2.75, 238, 8]] as const) for (let i = 0; i < n; i++) { c.save(); c.rotate(a + (i / n - 0.5) * 0.85 * Math.sign(a)); petals(c, 1, l * (1 - Math.abs(i / n - 0.35) * 0.35), 17, i % 2 ? '#5b4a63' : '#8c7a5c'); petals(c, 1, l * 0.72, 7, '#c9b182'); c.restore(); }
    petals(c, 12, 66, 17, p.gold); dot(c, 0, 0, 38, '#e2bd62'); petals(c, 6, 30, 9, '#8a6420');
    c.resetTransform();
  },
};

/** All pictures of a hall, one below the other: `LAYERS.length` times 512 x 512 RGBA. Needs a canvas, so it runs in the page. */
export function paintLayers(p: Palette): Uint8Array<ArrayBuffer> {
  const canvas = new OffscreenCanvas(S, S), c = canvas.getContext('2d', { willReadFrequently: true })!, bytes = S * S * 4, out = new Uint8Array(bytes * LAYERS.length);
  LAYERS.forEach((id, i) => {
    c.resetTransform(); c.globalAlpha = 1;
    PAINT[id](c, p);
    out.set(c.getImageData(0, 0, S, S).data, i * bytes);
  });
  return out;
}
