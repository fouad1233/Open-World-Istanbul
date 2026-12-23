/** Small equipment of facades and roofs in few triangles; `s.frame` decides where it stands. */
import { roll, shade } from '@kit/facade/dice.ts';
import { SIDE, type Frame, type Soup } from '../shell/soup.ts';

/** Upright round body with a flat top around (u, d) of the frame. */
export function drum(s: Soup, f: Frame, u: number, d: number, r: number, v0: number, v1: number, sides = 9, top = r): void {
  const x = f.x + f.tx * u + f.nx * d, z = f.z + f.tz * u + f.nz * d, low: number[] = [], high: number[] = [];
  for (let k = 0; k <= sides; k++) {
    const a = (k / sides) * Math.PI * 2, c = Math.cos(a), n = Math.sin(a), l = r * a;
    low.push(s.vertex(x + c * r, f.y + v0, z + n * r, c, 0, n, l, 0));
    high.push(s.vertex(x + c * top, f.y + v1, z + n * top, c, 0.2, n, l, v1 - v0));
  }
  const hub = s.vertex(x, f.y + v1 + (r - top) * 0.3 + 0.03, z, 0, 1, 0, 0, 0), rim: number[] = [];
  for (let k = 0; k <= sides; k++) {
    const a = (k / sides) * Math.PI * 2;
    rim.push(s.vertex(x + Math.cos(a) * top, f.y + v1, z + Math.sin(a) * top, 0, 1, 0, 0, 0));
  }
  for (let k = 0; k < sides; k++) {
    s.tri(low[k], high[k], low[k + 1]);
    s.tri(low[k + 1], high[k], high[k + 1]);
    s.tri(rim[k], hub, rim[k + 1]);
  }
}

/** Flat disc that looks along (nx, ny, nz). */
function disc(s: Soup, x: number, y: number, z: number, r: number, nx: number, ny: number, nz: number, hollow: number, sides = 9): void {
  const l = Math.hypot(nx, nz) || 1, ax = nz / l, az = -nx / l, bx = ny * az, by = nz * ax - nx * az, bz = -ny * ax, hub = s.vertex(x - nx * hollow, y - ny * hollow, z - nz * hollow, nx, ny, nz, 0, 0), rim: number[] = [];
  for (let k = 0; k <= sides; k++) {
    const a = (k / sides) * Math.PI * 2, c = Math.cos(a) * r, n = Math.sin(a) * r;
    rim.push(s.vertex(x + ax * c + bx * n, y + by * n, z + az * c + bz * n, nx, ny, nz, c, n));
  }
  for (let k = 0; k < sides; k++) s.tri(hub, rim[k], rim[k + 1]);
}

/** Outdoor unit of an air conditioner hanging on a wall. */
export function airConditioner(s: Soup, f: Frame, u: number, v: number, seed: number): void {
  s.frame(f).paint('plastic', shade(0xdedcd2, 0.82 + roll(seed, 1) * 0.2, 0.6)).box(u - 0.4, u + 0.4, v, v + 0.55, 0.1, 0.4, 63 - SIDE.back);
  s.paint('rubber', 0x2b2d2f);
  disc(s, f.x + f.tx * (u - 0.1) + f.nx * 0.405, f.y + v + 0.28, f.z + f.tz * (u - 0.1) + f.nz * 0.405, 0.21, f.nx, 0, f.nz, 0, 8);
}

/** Satellite dish: they all look at the same place in the southern sky. */
export function dish(s: Soup, x: number, y: number, z: number, r: number, seed: number): void {
  const nx = 0.24, ny = 0.62, nz = 0.75, k = roll(seed, 2), c = k < 0.75 ? shade(0xd9d8d2, 0.85 + k * 0.2) : 0x8d9296;
  s.paint('metal-painted', c);
  disc(s, x, y, z, r, nx, ny, nz, r * 0.16);
  disc(s, x - nx * 0.01, y - ny * 0.01, z - nz * 0.01, r, -nx, -ny, -nz, -r * 0.16);
  s.paint('steel', 0x8f9499).frame({ x, y, z, tx: 1, tz: 0, nx: 0, nz: 1 }).box(-0.02, 0.02, -r - 0.35, 0, -0.12, -0.08, 15).box(-0.012, 0.012, -r * 0.75, -r * 0.72, -r * 0.4, r * 0.85, 48).box(-0.04, 0.04, -r * 0.8, -r * 0.5, r * 0.8, r * 0.92, 63);
}

export function waterTank(s: Soup, f: Frame, u: number, d: number, seed: number): void {
  const r = 0.45 + roll(seed, 3) * 0.2, h = 0.9 + roll(seed, 4) * 0.5;
  s.paint('steel', 0x7c7f80).frame(f).box(u - r * 0.8, u + r * 0.8, 0, 0.3, d - r * 0.8, d + r * 0.8, 15);
  s.paint('plastic', roll(seed, 5) < 0.6 ? 0x3d6f9e : 0xdfddd4);
  drum(s, f, u, d, r, 0.3, 0.3 + h, 10, r * 0.86);
}

/** Collector that looks south with its lying tank. */
export function solarHeater(s: Soup, x: number, y: number, z: number): void {
  const w = 0.95, f: Frame = { x, y, z, tx: 1, tz: 0, nx: 0, nz: 1 };
  s.paint('window', 0x1d2a3a).quad([x - w, y + 0.2, z + 0.75, x + w, y + 0.2, z + 0.75, x + w, y + 1.25, z - 0.5, x - w, y + 1.25, z - 0.5], 0, 0.766, 0.643);
  s.paint('steel', 0xa4a9ac).quad([x + w, y + 0.14, z + 0.75, x - w, y + 0.14, z + 0.75, x - w, y + 1.19, z - 0.5, x + w, y + 1.19, z - 0.5], 0, -0.766, -0.643);
  s.frame(f).box(-w, w, 1.2, 1.68, -0.98, -0.5, 63).box(-w + 0.1, -w + 0.16, 0, 1.2, -0.8, -0.74, 15).box(w - 0.16, w - 0.1, 0, 1.2, -0.8, -0.74, 15);
}

export function chimney(s: Soup, f: Frame, u: number, d: number, low: number, high: number, seed: number, wall: number): void {
  const w = 0.28 + roll(seed, 6) * 0.3, brick = roll(seed, 7) < 0.4;
  s.paint(brick ? 'brick-old' : 'plaster', brick ? undefined : shade(wall, 0.88)).frame(f).box(u - w, u + w, low, high, d - 0.27, d + 0.27, 15);
  s.paint('concrete', 0x9a968d).box(u - w - 0.07, u + w + 0.07, high, high + 0.08, d - 0.34, d + 0.34, 63);
  for (const k of w > 0.4 ? [-0.5, 0.5] : [0]) {
    s.paint('roof-tile', 0xa8604a);
    drum(s, f, u + k * w, d, 0.1, high + 0.08, high + 0.42, 6, 0.08);
  }
}

/** Washing between two points of the frame, seen from both sides. */
export function laundry(s: Soup, f: Frame, u0: number, u1: number, v: number, d: number, seed: number): void {
  const colors = [0xf2efe8, 0xf2efe8, 0xe6dfd0, 0x6f93b5, 0xc25b55, 0xe2b84f, 0x5c6f55, 0x3b4356, 0xd98fa0, 0x9cc0c4];
  s.paint('white', 0xcfcabd).frame(f).box(u0, u1, v - 0.008, v, d - 0.004, d + 0.004, SIDE.front | SIDE.back | SIDE.top);
  for (let u = u0 + 0.08, k = 0; u < u1 - 0.3 && k < 12; k++) {
    const w = 0.24 + roll(seed, 100 + k) * 0.5, h = 0.35 + roll(seed, 120 + k) * 0.5;
    if (u + w > u1) break;
    if (roll(seed, 140 + k) < 0.85) s.paint('fabric', colors[Math.floor(roll(seed, 160 + k) * colors.length)]).box(u, u + w, v - h, v, d - 0.006, d + 0.006, SIDE.front | SIDE.back);
    u += w + 0.06;
  }
}

/** Two or three pots with something green, on a floor or a sill. */
export function plants(s: Soup, f: Frame, u0: number, u1: number, v: number, d: number, seed: number): void {
  const n = Math.min(3, Math.max(1, Math.floor((u1 - u0) / 0.5)));
  for (let k = 0; k < n; k++) {
    if (roll(seed, 200 + k) < 0.3) continue;
    const u = u0 + ((k + 0.5) * (u1 - u0)) / n, h = 0.2 + roll(seed, 210 + k) * 0.35;
    s.frame(f).paint('roof-tile', 0xb0694a).box(u - 0.11, u + 0.11, v, v + 0.2, d - 0.1, d + 0.1, 31 - SIDE.back);
    s.paint('hedge', roll(seed, 220 + k) < 0.25 ? 0xb8404a : 0x4f7a3a);
    drum(s, f, u, d, 0.16, v + 0.2, v + 0.2 + h, 5, 0.07);
  }
}
