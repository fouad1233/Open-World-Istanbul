import { clamp, SeededRng, smoothstep, TAU } from '@core';
import { CELL, COLUMNS, ROWS } from './cells.ts';
import { fbm, noise } from './noise.ts';

/** One texel: density 0..1, second value 0..1 (heat, brightness), surface normal x and y -1..1 (y up). */
type Texel = [density: number, value: number, nx: number, ny: number];
/** Paints one cell; x and y run -1..1, y up. */
type Painter = (x: number, y: number, out: Texel) => void;

export interface Sheet {
  sprites: Uint8Array<ArrayBuffer>;
  width: number;
  height: number;
  noise: Uint8Array<ArrayBuffer>;
  noiseSize: number;
}

const NOISE_SIZE = 256;

export function paintSheet(cell: number): Sheet {
  const width = COLUMNS * cell, height = ROWS * cell;
  const sprites = new Uint8Array(width * height * 4);
  for (const [index, paint] of painters()) {
    const x0 = (index % COLUMNS) * cell, y0 = Math.floor(index / COLUMNS) * cell;
    const t: Texel = [0, 0, 0, 0];
    for (let j = 0; j < cell; j++) for (let i = 0; i < cell; i++) {
      const x = ((i + 0.5) / cell) * 2 - 1, y = ((j + 0.5) / cell) * 2 - 1;
      t[0] = t[1] = t[2] = t[3] = 0;
      paint(x, y, t);
      // Every sprite is empty at its border, otherwise neighbours leak in through the mipmaps.
      const border = smoothstep(1, 0.93, Math.max(Math.abs(x), Math.abs(y)));
      const o = ((y0 + j) * width + x0 + i) * 4;
      sprites[o] = clamp(t[0] * border, 0, 1) * 255;
      sprites[o + 1] = clamp(t[1], 0, 1) * 255;
      sprites[o + 2] = clamp(t[2] * 0.5 + 0.5, 0, 1) * 255;
      sprites[o + 3] = clamp(t[3] * 0.5 + 0.5, 0, 1) * 255;
    }
  }
  return { sprites, width, height, noise: paintNoise(NOISE_SIZE), noiseSize: NOISE_SIZE };
}

/** r, g: two independent warps, b: fine erosion pattern, a: large cells. All tile. */
function paintNoise(n: number): Uint8Array<ArrayBuffer> {
  const out = new Uint8Array(n * n * 4);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const x = i / n, y = j / n, o = (j * n + i) * 4;
    out[o] = clamp(0.5 + fbm(x * 4, y * 4, 1, 4, 4) * 0.75, 0, 1) * 255;
    out[o + 1] = clamp(0.5 + fbm(x * 4, y * 4, 2, 4, 4) * 0.75, 0, 1) * 255;
    out[o + 2] = clamp(0.5 + fbm(x * 8, y * 8, 3, 5, 8) * 0.8, 0, 1) * 255;
    out[o + 3] = clamp(0.5 + noise(x * 3, y * 3, 4, 3) * 0.7, 0, 1) * 255;
  }
  return out;
}

function painters(): Array<[number, Painter]> {
  const list: Array<[number, Painter]> = [];
  const many = (first: number, count: number, make: (k: number) => Painter): void => {
    for (let k = 0; k < count; k++) list.push([first + k, make(k)]);
  };
  many(CELL.billow, CELL.billowCount, billow);
  many(CELL.wisp, CELL.wispCount, wisp);
  many(CELL.flame, CELL.flameCount, flame);
  many(CELL.splash, CELL.splashCount, splash);
  many(CELL.blood, CELL.bloodCount, blood);
  list.push([CELL.glow, glow], [CELL.muzzle, muzzle], [CELL.streak, streak], [CELL.dot, dot], [CELL.drop, drop], [CELL.droplets, droplets()]);
  list.push([CELL.leaf, planeLeaf], [CELL.leaf + 1, ovalLeaf], [CELL.paper, paper], [CELL.shard, shard], [CELL.rubble, rubble], [CELL.star, star]);
  list.push([CELL.bullet, bullet], [CELL.scorch, scorch], [CELL.oil, oil]);
  return list;
}

/** A cauliflower of smoke: many overlapping balls, each with its own light side. */
function billow(k: number): Painter {
  const rng = new SeededRng(`billow ${k}`);
  const balls: Array<[number, number, number, number]> = [[0, 0, 0.1, 0.44]];
  for (let i = 0; i < 46; i++) {
    const a = rng.next() * TAU, d = Math.sqrt(rng.next()) * 0.56, r = rng.range(0.13, 0.27) * (1.15 - d * 0.55);
    balls.push([Math.cos(a) * d, Math.sin(a) * d, rng.range(-0.1, 0.42) * (1 - d), r]);
  }
  return (cx, cy, out) => {
    // Let the cloud fill its cell.
    const px = cx * 0.76, py = cy * 0.76;
    const x = px + fbm(px * 3 + 9, py * 3, 40 + k, 4) * 0.13, y = py + fbm(px * 3, py * 3 + 5, 60 + k, 4) * 0.13;
    let top = 0, thickness = 0, nx = 0, ny = 0, weights = 0;
    for (const [bx, by, bz, r] of balls) {
      const dx = x - bx, dy = y - by, left = r * r - dx * dx - dy * dy;
      if (left <= 0) continue;
      const h = Math.sqrt(left), z = bz + h, w = Math.exp(z * 16);
      nx += (dx / r) * w;
      ny += (dy / r) * w;
      weights += w;
      top = Math.max(top, z);
      thickness += h;
    }
    if (!weights) return;
    const crease = fbm(px * 7, py * 7, 80 + k, 4);
    // Thin at the rim, dense in the middle: puffs that overlap melt into one cloud instead of showing their outlines.
    out[0] = smoothstep(0, 1.25, thickness * (1 + crease * 0.6)) * smoothstep(0.76, 0.3, Math.hypot(px, py));
    out[1] = clamp(0.25 + top * 1.1 + crease * 0.3, 0, 1);
    // Rough large form plus the balls: light wraps around the whole cloud, not only around each ball.
    out[2] = (nx / weights) * 0.62 + px * 0.6 + crease * 0.15;
    out[3] = (ny / weights) * 0.62 + py * 0.6 + crease * 0.15;
  };
}

/** Thin torn veil: steam, spray mist, exhaust. */
function wisp(k: number): Painter {
  return (x, y, out) => {
    const wx = fbm(x * 1.6 + 3, y * 1.6, 100 + k, 4), wy = fbm(x * 1.6, y * 1.6 + 7, 120 + k, 4);
    const f = fbm(x * 2.2 + wx * 1.8, y * 2.2 + wy * 1.8, 140 + k, 5);
    const r = Math.hypot(x + wx * 0.25, y + wy * 0.25);
    out[0] = smoothstep(0.92, 0.05, r) * clamp(0.5 + f * 1.1, 0, 1);
    out[1] = clamp(0.5 + f, 0, 1);
    out[2] = x * 0.7 + wx * 0.5;
    out[3] = y * 0.7 + wy * 0.5;
  };
}

/** Tongues that rise from the lower third. The second value is how hot the gas is. */
function flame(k: number): Painter {
  return (x, y, out) => {
    const up = (y + 1) / 2;
    const sway = noise(up * 2.4, k * 9 + 0.5, 160) * 0.5 * up + fbm(x * 2, y * 1.6 + k * 5, 170, 3) * 0.4 * up;
    const width = 0.52 * Math.sin(Math.PI * clamp(up * 0.9 + 0.12, 0, 1)) ** 0.8 * (1.08 - up * 0.72);
    const d = Math.abs(x + sway) / Math.max(width, 0.02);
    const tongues = 0.75 + fbm(x * 4.5, y * 1.8 - k * 3, 180, 4) * 1.1;
    const body = smoothstep(1.15, 0.15, d) * tongues * smoothstep(1, 0.72, up) * smoothstep(0.02, 0.16, up);
    out[0] = clamp(body, 0, 1);
    out[1] = clamp(body * (1.25 - up * 0.85), 0, 1);
    out[2] = x;
    out[3] = y * 0.5;
  };
}

/** Sheet of water that tears into drops at its upper edge. */
function splash(k: number): Painter {
  const beads = scatter(`splash ${k}`, 260, (rng) => {
    const a = rng.range(-1.05, 1.05), d = rng.range(0.55, 1.75);
    return [Math.sin(a) * d * 0.8, -0.9 + Math.cos(a) * d, rng.range(0.006, 0.02)];
  });
  return (x, y, out) => {
    const dx = x, dy = y + 1, r = Math.hypot(dx, dy) / 1.8, a = Math.atan2(dx, dy);
    const rays = fbm(a * 5, r * 1.3 + k * 9, 200, 4), holes = fbm(x * 5, y * 5 + k * 4, 210, 4);
    const edge = 0.62 + rays * 0.5;
    const sheet = smoothstep(edge + 0.06, edge - 0.3, r) * smoothstep(0.95, 0.5, Math.abs(a)) * clamp(0.55 + holes * 1.6 + rays, 0, 1);
    const b = bead(beads, x, y, out);
    out[0] = clamp(Math.max(sheet, b), 0, 1);
    out[1] = clamp(0.55 + holes * 0.8 + b * 0.4, 0, 1);
    if (b < sheet) {
      out[2] = clamp(rays * 2.2, -1, 1);
      out[3] = clamp(holes * 1.6 + 0.2, -1, 1);
    }
  };
}

/** Loose drops of all sizes. */
function droplets(): Painter {
  const beads = scatter('droplets', 260, (rng) => {
    const a = rng.next() * TAU, d = Math.sqrt(rng.next()) * 0.85;
    return [Math.cos(a) * d, Math.sin(a) * d, rng.range(0.005, 0.017)];
  });
  return (x, y, out) => {
    out[0] = bead(beads, x, y, out) * 0.8;
    out[1] = 1;
    // Nearly flat: shaded as balls, water looks like plaster.
    out[2] *= 0.3;
    out[3] *= 0.3;
  };
}

const glow: Painter = (x, y, out) => {
  const r = Math.hypot(x, y);
  out[0] = (Math.exp(-r * r * 5.5) - 0.004) * smoothstep(1, 0.7, r);
  out[1] = Math.exp(-r * r * 26);
};

const muzzle: Painter = (x, y, out) => {
  const r = Math.hypot(x, y), a = Math.atan2(y, x);
  const rays = 0.3 + (0.42 + 0.35 * noise(Math.cos(a) * 2, Math.sin(a) * 2, 222)) * Math.abs(Math.cos(a * 2.5 + noise(Math.cos(a) * 2, Math.sin(a) * 2, 220) * 1.6)) ** 3;
  const f = smoothstep(rays, rays * 0.05, r) * (0.8 + fbm(x * 5, y * 5, 230, 3) * 0.7);
  out[0] = clamp(f, 0, 1);
  out[1] = smoothstep(0.42, 0, r);
};

/** Hot line. x runs from the tail (-1) to the head (+1). It fills its cell: on the screen it is often only two pixels wide. */
const streak: Painter = (x, y, out) => {
  const along = smoothstep(-0.98, 0.7, x) * smoothstep(1, 0.8, x), w = 0.3 + 0.35 * along;
  out[0] = along * Math.exp(-((y / w) ** 2));
  out[1] = along * Math.exp(-((y / (w * 0.75)) ** 2));
};

const dot: Painter = (x, y, out) => {
  const r = Math.hypot(x, y);
  out[1] = smoothstep(0.75, 0.3, r);
  out[0] = clamp(out[1] + 0.3 * smoothstep(1, 0.4, r), 0, 1);
};

const drop: Painter = (x, y, out) => {
  const r = Math.hypot(x * 0.75, y) / 0.62;
  out[0] = smoothstep(1, 0.75, r) * (0.55 + 0.45 * r);
  out[1] = 1;
  out[2] = x;
  out[3] = y;
};

const star: Painter = (x, y, out) => {
  const r = Math.hypot(x, y), cross = Math.exp(-Math.abs(x * y) * 160) * smoothstep(0.95, 0, r) ** 2;
  out[1] = Math.exp(-r * r * 60);
  out[0] = clamp(out[1] + cross * 0.6 + 0.25 * Math.exp(-r * r * 9), 0, 1);
};

/** Leaf of the plane tree (çınar) that covers the pavements of the city in November: five pointed lobes. */
const planeLeaf: Painter = (x, y, out) => {
  const px = x, py = y + 0.12, r = Math.hypot(px, py), a = Math.atan2(px, py);
  let edge = 0.3;
  for (const [at, reach, narrow] of [[0, 0.86, 9], [1.05, 0.8, 9], [-1.05, 0.8, 9], [2.05, 0.6, 8], [-2.05, 0.6, 8]] as const) edge = Math.max(edge, reach * Math.exp(-((a - at) ** 2) * narrow * 0.6));
  edge *= 1 + 0.09 * Math.sin(a * 34);
  const stalk = Math.abs(px + py * 0.04) < 0.028 && py < 0 && py > -0.8;
  veins(Math.min(...[0, 1.05, -1.05, 2.05, -2.05].map((at) => (Math.abs(a - at) < 1 ? Math.abs(Math.sin(a - at)) * r : 1))), r < edge || stalk, x, y, out);
};

const ovalLeaf: Painter = (x, y, out) => {
  const w = 0.42 * Math.cos((clamp(y / 0.8, -1, 1) * Math.PI) / 2) ** 0.8 * (1 - y * 0.25);
  const side = Math.abs((((y * 5 - Math.abs(x) * 5) % 1) + 1) % 1 - 0.5) * 0.18;
  veins(Math.min(Math.abs(x), side), (Math.abs(x) < w && Math.abs(y) < 0.8) || (Math.abs(x) < 0.03 && y < 0 && y > -0.92), x, y, out);
};

function veins(distance: number, inside: boolean, x: number, y: number, out: Texel): void {
  out[0] = inside ? 1 : 0;
  out[1] = clamp(0.72 + smoothstep(0.035, 0, distance) * 0.28 + fbm(x * 4, y * 4, 240, 3) * 0.45, 0, 1);
}

const paper: Painter = (x, y, out) => {
  out[0] = Math.abs(x) < 0.5 && Math.abs(y) < 0.85 ? 1 : 0;
  out[1] = 0.92 + fbm(x * 3, y * 3, 250, 2) * 0.1;
};

const shard: Painter = (x, y, out) => {
  out[0] = y > -0.7 + x * 0.25 && y < 0.8 + x * 1.9 && y < 0.75 - x * 1.5 ? 1 : 0;
  out[1] = 0.85 + noise(x * 2, y * 2, 260) * 0.3;
};

const rubble: Painter = (x, y, out) => {
  out[0] = 1;
  out[1] = clamp(0.72 + fbm(x * 5, y * 5, 270, 4) * 0.7, 0, 1);
};

const bullet: Painter = (x, y, out) => {
  const a = Math.atan2(y, x), r = Math.hypot(x, y) / (1 + noise(Math.cos(a) * 3, Math.sin(a) * 3, 280) * 0.45);
  const cracks = smoothstep(0.93, 1, 1 - Math.abs(noise(Math.cos(a) * 4.5, Math.sin(a) * 4.5, 285))) * smoothstep(0.85, 0.3, r) * 0.75;
  out[0] = Math.max(smoothstep(0.46, 0.38, r), cracks);
  // Dark hole, bright broken rim.
  out[1] = r < 0.17 ? 0.02 : r < 0.42 ? 0.55 + fbm(x * 9, y * 9, 290, 3) * 0.5 : 0.12;
  const rim = smoothstep(0.12, 0.2, r) * smoothstep(0.46, 0.3, r);
  out[2] = -Math.cos(a) * rim;
  out[3] = -Math.sin(a) * rim;
};

const scorch: Painter = (x, y, out) => {
  const a = Math.atan2(y, x), r = Math.hypot(x, y);
  const rays = noise(Math.cos(a) * 5, Math.sin(a) * 5, 300) * 0.4 + noise(Math.cos(a) * 11, Math.sin(a) * 11, 305) * 0.2, f = fbm(x * 4, y * 4, 310, 5);
  out[0] = clamp(smoothstep(0.95 + rays * 0.4, 0.15, r) * (1.05 + f * 0.9), 0, 0.96);
  // Ash in the middle is lighter than the soot around it.
  out[1] = clamp(0.1 + smoothstep(0.35, 0, r) * 0.22 + f * 0.22, 0, 1);
};

function blood(k: number): Painter {
  const beads = scatter(`blood ${k}`, 42, (rng) => {
    const a = rng.next() * TAU, d = rng.next() ** 0.6 * 0.82;
    return [Math.cos(a) * d, Math.sin(a) * d, rng.range(0.015, 0.09) * (1.15 - d)];
  });
  return (x, y, out) => {
    const r = Math.hypot(x, y) + fbm(x * 3 + k * 7, y * 3, 320, 4) * 0.62;
    const pool = smoothstep(0.5, 0.42, r), b = bead(beads, x, y, out);
    out[0] = Math.max(pool, smoothstep(0.1, 0.5, b));
    out[1] = clamp(0.75 - pool * 0.25 + fbm(x * 5, y * 5, 330, 3) * 0.3, 0, 1);
    if (pool > b) out[2] = out[3] = 0;
  };
}

const oil: Painter = (x, y, out) => {
  const r = Math.hypot(x, y) + fbm(x * 2, y * 2, 340, 4) * 0.55;
  out[0] = smoothstep(0.72, 0.5, r) * 0.94;
  out[1] = clamp(0.4 + fbm(x * 1.5, y * 1.5, 350, 3), 0, 1);
};

type Bead = readonly [x: number, y: number, radius: number];

function scatter(seed: string, count: number, make: (rng: SeededRng) => Bead): Bead[] {
  const rng = new SeededRng(seed);
  return Array.from({ length: count }, () => make(rng)).filter(([x, y, r]) => Math.max(Math.abs(x), Math.abs(y)) + r < 0.92);
}

/** Coverage of the bead under a point; writes its normal. */
function bead(beads: readonly Bead[], x: number, y: number, out: Texel): number {
  let best = 0;
  for (const [bx, by, r] of beads) {
    const dx = (x - bx) / r, dy = (y - by) / r, d = dx * dx + dy * dy;
    if (d >= 1) continue;
    const cover = smoothstep(1, 0.45, d);
    if (cover <= best) continue;
    best = cover;
    out[2] = dx;
    out[3] = dy;
  }
  return best;
}
