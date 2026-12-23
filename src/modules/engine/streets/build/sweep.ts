import type { MeshWriter, Skin, SolidWriter, V3 } from './buffers.ts';
import { mitres, stations } from './line.ts';
import type { Relief } from './relief.ts';

/** A line in space with its sideways directions; `s` = metres from the start. */
export interface Path { x: number[]; y: number[]; z: number[]; s: number[]; side: Float64Array; length: number }

export function pathOf(x: number[], y: number[], z: number[], closed = false): Path {
  const xz: number[] = [], s = [0];
  for (let i = 0; i < x.length; i++) {
    xz.push(x[i], z[i]);
    if (i) s.push(s[i - 1] + Math.hypot(x[i] - x[i - 1], z[i] - z[i - 1]));
  }
  return { x, y, z, s, side: mitres(xz, closed), length: s[s.length - 1] };
}

/** Line of x, z pairs laid on the terrain, with a point wherever the ground bends by more than `tolerance`. */
export function groundPath(points: ArrayLike<number>, relief: Relief, tolerance: number): Path {
  const x: number[] = [], y: number[] = [], z: number[] = [], add = (px: number, pz: number): void => {
    if (x.length && Math.hypot(px - x[x.length - 1], pz - z[z.length - 1]) < 0.02) return;
    x.push(px), y.push(relief.height(px, pz)), z.push(pz);
  };
  for (let i = 0; i + 3 < points.length; i += 2) {
    const [ax, az, bx, bz] = [points[i], points[i + 1], points[i + 2], points[i + 3]];
    for (const t of stations(ax, az, bx, bz, relief, tolerance)) add(ax + (bx - ax) * t, az + (bz - az) * t);
  }
  return pathOf(x, y, z);
}

/** Point on a path. */
export function pointAt(p: Path, s: number): { x: number; y: number; z: number; yaw: number } {
  let i = 0;
  while (i < p.s.length - 2 && p.s[i + 1] < s) i++;
  const t = (s - p.s[i]) / (p.s[i + 1] - p.s[i] || 1), dx = p.x[i + 1] - p.x[i], dz = p.z[i + 1] - p.z[i];
  return { x: p.x[i] + dx * t, y: p.y[i] + (p.y[i + 1] - p.y[i]) * t, z: p.z[i] + dz * t, yaw: Math.atan2(-dx, -dz) };
}

/** Cross-section: metres to the right and up, drawn up the right side, over the top and down the left side. */
export type Profile = ReadonlyArray<readonly [right: number, up: number]>;

/** Pulls a cross-section along a path. `skins` = one for all faces or one per face. */
export function sweep(out: SolidWriter, path: Path, profile: Profile, skins: Skin | readonly Skin[], caps = true, ao: readonly number[] = []): void {
  const at = (i: number, k: number): V3 => [path.x[i] + path.side[i * 2] * profile[k][0], path.y[i] + profile[k][1], path.z[i] + path.side[i * 2 + 1] * profile[k][0]];
  const skinOf = (k: number): Skin => (Array.isArray(skins) ? (skins[Math.min(k, skins.length - 1)] as Skin) : (skins as Skin));
  let v = profile[0][1];
  for (let k = 0; k + 1 < profile.length; k++) {
    for (let i = 0; i + 1 < path.x.length; i++) out.quad(at(i, k), at(i + 1, k), at(i + 1, k + 1), at(i, k + 1), skinOf(k), path.s[i], v, ao[k] ?? 255);
    v += Math.hypot(profile[k + 1][0] - profile[k][0], profile[k + 1][1] - profile[k][1]);
  }
  if (!caps || profile.length < 4) return;
  const end = path.x.length - 1;
  for (let k = 1; k + 1 < profile.length; k++) {
    out.triangle(at(0, 0), at(0, k), at(0, k + 1), skinOf(0));
    out.triangle(at(end, 0), at(end, k + 1), at(end, k), skinOf(0));
  }
}

/** Upright see-through sheet along a path, from `low` to `high` above it. */
export function screen(out: MeshWriter, path: Path, right: number, low: number, high: number, kind: number, rgb: readonly [number, number, number]): void {
  let last = -1;
  for (let i = 0; i < path.x.length; i++) {
    const x = path.x[i] + path.side[i * 2] * right, z = path.z[i] + path.side[i * 2 + 1] * right, l = Math.hypot(path.side[i * 2], path.side[i * 2 + 1]) || 1;
    const nx = path.side[i * 2] / l, nz = path.side[i * 2 + 1] / l, tone = kind * 64 + Math.min(63, Math.round((high - low) / 0.08));
    const a = out.vertex(x, path.y[i] + low, z, nx, 0, nz, path.s[i], 0, tone, rgb[0], rgb[1], rgb[2]);
    out.vertex(x, path.y[i] + high, z, nx, 0, nz, path.s[i], high - low, tone, rgb[0], rgb[1], rgb[2]);
    if (last >= 0) {
      out.triangle(last, a, a + 1);
      out.triangle(last, a + 1, last + 1);
    }
    last = a;
  }
}
