import type { RailKind } from '@contracts';
import { hash2 } from '@core/math/index.ts';
import { RAIL_FLAGS, TILE_SIZE } from '@kit/world/index.ts';
import { spotAt, type Chain, type Spot } from './chains.ts';
import type { Ground } from './ground.ts';
import { Pen, skin, type P3 } from './pen.ts';
import { HALF_GAUGE, HEAD } from './sizes.ts';

const BALLAST = skin('gravel', '#8b8278'), SLEEPER = skin('concrete', '#a7a196'), SLEEPER_OLD = skin('wood-weathered', '#5d5044'), SLAB = skin('concrete', '#a9a59c'), PLINTH = skin('concrete-dark', '#8d8981');
const TREAD = skin('steel', '#c3c7ca'), WEB = skin('rust', '#5c4738'), GROOVE = skin('steel', '#9aa0a4'), CLIP = skin('metal-painted', '#3a3532'), RED = skin('metal-painted', '#b3261e'), BUFFER = skin('metal-painted', '#2a2b2d'), LIVE = skin('steel', '#8b8f92'), COVER = skin('plastic', '#d8b83a');

/** Heights above the bed. */
const BALLAST_TOP = 0.15, SLEEPER_TOP = 0.2, SLAB_TOP = 0.12;
const SLEEPERS = 0.62;

/** Ballast or slab: what one can walk on. */
export interface Walk { positions: number[]; indices: number[] }

/** Runs of a chain with the same kind of ground below: [first, last) point, on a bridge or not. */
function* runs(c: Chain): Generator<{ a: number; b: number; bridge: boolean }> {
  for (let a = 0; a < c.count - 1; ) {
    let b = a + 1;
    while (b < c.count - 1 && c.flags[b] === c.flags[a]) b++;
    yield { a, b, bridge: (c.flags[a] & RAIL_FLAGS.bridge) !== 0 };
    a = b;
  }
}

const isTram = (k: RailKind): boolean => k === 'tram' || k === 'nostalgic-tram';

function rail(pen: Pen, c: Chain, a: number, b: number, u: number, foot: number, head: number): void {
  // Head 72 mm wide, a waist below it and the foot.
  pen.ribbon(c, a, b, u - 0.036, head, u + 0.036, head, TREAD);
  for (const side of [-1, 1]) {
    const strip = (u0: number, v0: number, u1: number, v1: number): void => (side < 0 ? pen.ribbon(c, a, b, u + side * u0, v0, u + side * u1, v1, WEB) : pen.ribbon(c, a, b, u + side * u1, v1, u + side * u0, v0, WEB));
    strip(0.07, foot, 0.012, foot + 0.03);
    strip(0.012, foot + 0.03, 0.036, head);
  }
}

function walkOn(walk: Walk, c: Chain, a: number, b: number, profile: ReadonlyArray<readonly [u: number, v: number]>): void {
  const n = profile.length, first = walk.positions.length / 3;
  for (let i = a; i <= b; i++) for (const [u, v] of profile) walk.positions.push(c.p[i * 3] - c.dir[i * 2 + 1] * u, c.p[i * 3 + 1] + v, c.p[i * 3 + 2] + c.dir[i * 2] * u);
  for (let i = 0; i < b - a; i++) for (let k = 0; k < n - 1; k++) {
    const q = first + i * n + k;
    walk.indices.push(q, q + 1, q + n + 1, q, q + n + 1, q + n);
  }
}

/** Everything below the wheels. `number` keeps the ballast of crossing tracks from flickering. */
export function layTrack(c: Chain, number: number, solid: Pen, detail: Pen, walk: Walk, third: (x: number, z: number) => boolean): void {
  const g = HALF_GAUGE[c.kind], head = HEAD[c.kind], spot: Spot = { x: 0, y: 0, z: 0, dx: 0, dz: 1, flags: 0 };
  for (const { a, b, bridge } of runs(c)) {
    if (isTram(c.kind)) {
      // In streets the paving and its rails belong to the `streets` module; bridge decks have only the bare surface.
      if (!bridge) continue;
      solid.ribbon(c, a, b, -g - 0.35, 0.036, g + 0.35, 0.036, SLAB);
      for (const u of [-g, g]) solid.ribbon(c, a, b, u - 0.055, head + 0.004, u + 0.055, head + 0.004, GROOVE);
      continue;
    }
    if (c.kind === 'rail') {
      const top = BALLAST_TOP + (number % 5) * 0.004;
      solid.ribbon(c, a, b, -2.15, -0.06, -1.55, top, BALLAST);
      solid.ribbon(c, a, b, -1.55, top, 1.55, top, BALLAST);
      solid.ribbon(c, a, b, 1.55, top, 2.15, -0.06, BALLAST);
      walkOn(walk, c, a, b, [[-2.15, -0.06], [-1.55, SLEEPER_TOP], [1.55, SLEEPER_TOP], [2.15, -0.06]]);
      const wood = hash2(Math.round(c.p[0]), Math.round(c.p[2]), 31) < 0.12;
      for (let s = c.s[a] + SLEEPERS / 2; s < c.s[b]; s += SLEEPERS) {
        spotAt(c, s, spot);
        detail.box(spot.x, spot.z, spot.y + BALLAST_TOP - 0.02, spot.y + SLEEPER_TOP, spot.dx, spot.dz, 0.13, 1.28, wood ? SLEEPER_OLD : SLEEPER);
        for (const u of [-g, g]) detail.box(spot.x - spot.dz * u, spot.z + spot.dx * u, spot.y + SLEEPER_TOP, spot.y + SLEEPER_TOP + 0.035, spot.dx, spot.dz, 0.05, 0.12, CLIP);
      }
    } else {
      solid.ribbon(c, a, b, -1.3, 0, -1.3, SLAB_TOP, SLAB);
      solid.ribbon(c, a, b, -1.3, SLAB_TOP, 1.3, SLAB_TOP, SLAB);
      solid.ribbon(c, a, b, 1.3, SLAB_TOP, 1.3, 0, SLAB);
      walkOn(walk, c, a, b, [[-1.3, 0], [-1.3, SLAB_TOP], [1.3, SLAB_TOP], [1.3, 0]]);
      for (const u of [-g, g]) {
        solid.ribbon(c, a, b, u - 0.19, SLAB_TOP, u - 0.19, SLEEPER_TOP, PLINTH);
        solid.ribbon(c, a, b, u - 0.19, SLEEPER_TOP, u + 0.19, SLEEPER_TOP, PLINTH);
        solid.ribbon(c, a, b, u + 0.19, SLEEPER_TOP, u + 0.19, SLAB_TOP, PLINTH);
      }
      for (let s = c.s[a] + 0.35; s < c.s[b]; s += 0.7) {
        spotAt(c, s, spot);
        for (const u of [-g, g]) detail.box(spot.x - spot.dz * u, spot.z + spot.dx * u, spot.y + SLEEPER_TOP, spot.y + SLEEPER_TOP + 0.04, spot.dx, spot.dz, 0.08, 0.16, CLIP);
      }
      if (third(c.p[a * 3], c.p[a * 3 + 2])) liveRail(c, a, b, solid);
    }
    for (const u of [-g, g]) rail(solid, c, a, b, u, SLEEPER_TOP, head);
  }
}

/** Current rail beside the track under a yellow cover. */
function liveRail(c: Chain, a: number, b: number, pen: Pen): void {
  pen.ribbon(c, a, b, 1.36, 0.2, 1.36, 0.5, LIVE);
  pen.ribbon(c, a, b, 1.33, 0.52, 1.5, 0.52, COVER);
  pen.ribbon(c, a, b, 1.5, 0.52, 1.5, 0.3, COVER);
}

/** Stops at dead ends inside the tile: a red beam with two buffers on a frame. */
export function bufferStops(chains: readonly Chain[], ground: Ground, solid: Pen, masts: number[]): void {
  for (const c of chains) {
    if (c.kind !== 'rail' && c.kind !== 'metro') continue;
    for (const end of [0, c.count - 1]) {
      const x = c.p[end * 3], y = c.p[end * 3 + 1], z = c.p[end * 3 + 2];
      if (x < 4 || z < 4 || x > TILE_SIZE - 4 || z > TILE_SIZE - 4 || c.s[c.count - 1] < 25 || c.flags[Math.min(end, c.count - 2)]) continue;
      if (chains.some((o) => touches(o, x, z, o === c ? (end ? 0 : o.count - 1) : -1, o === c))) continue;
      if (ground.at(x, z)?.drive) continue;
      // Looks back along the track, one metre before its end.
      const k = end ? 1 : -1, dx = c.dir[end * 2] * k, dz = c.dir[end * 2 + 1] * k, at = (f: number, u: number, h: number): P3 => [x + dx * f - dz * u, y + h, z + dz * f + dx * u];
      for (const u of [-0.75, 0.75]) {
        solid.tube(at(-0.9, u, 0.3), at(-0.9, u, 1.35), 0.07, BUFFER);
        solid.tube(at(-0.95, u, 1.05), at(0.5, u, 0.25), 0.06, BUFFER);
        solid.tube(at(-0.95, u * 1.15, 1.06), at(-1.45, u * 1.15, 1.06), 0.08, BUFFER, 8);
        solid.tube(at(-1.45, u * 1.15, 1.06), at(-1.5, u * 1.15, 1.06), 0.2, BUFFER, 12, 0.19);
      }
      const [mx, , mz] = at(-0.95, 0, 0);
      solid.box(mx, mz, y + 0.88, y + 1.24, dx, dz, 0.08, 1.25, RED);
      masts.push(mx, y, mz, 0.6, 1.3);
    }
  }
}

/** Another track (or the other end of this one) passes within 2 m. */
function touches(c: Chain, x: number, z: number, onlyPoint: number, self: boolean): boolean {
  if (self) return Math.hypot(c.p[onlyPoint * 3] - x, c.p[onlyPoint * 3 + 2] - z) < 2;
  for (let i = 0; i < c.count - 1; i++) {
    const ax = c.p[i * 3], az = c.p[i * 3 + 2], dx = c.p[i * 3 + 3] - ax, dz = c.p[i * 3 + 5] - az, t = Math.min(Math.max(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1), 0), 1);
    if (Math.hypot(x - ax - dx * t, z - az - dz * t) < 2) return true;
  }
  return false;
}
