import type { MeshData } from '@contracts';
import { material } from '@kit/index.ts';
import { MeshBuffer } from '@kit/model/buffers.ts';
import type { Chain } from './chains.ts';

/** Material of the shared `solid` class with a colour, ready for the vertex buffer. */
export interface Skin { index: number; rgba: number }
export type P3 = readonly [x: number, y: number, z: number];

export function skin(name: string, tint?: string): Skin {
  const m = material(name), c = parseInt((tint ?? m.tint).slice(1), 16);
  return { index: m.index, rgba: ((255 << 24) | ((c & 255) << 16) | (c & 0xff00) | (c >> 16)) >>> 0 };
}

/** Bodies made of few faces, written straight into vertex buffers. Tile-local metres. */
export class Pen {
  readonly mesh = new MeshBuffer();

  done(): MeshData | null {
    return this.mesh.indexCount ? this.mesh.toData() : null;
  }

  /** Corners counter-clockwise seen from outside. */
  quad(a: P3, b: P3, c: P3, d: P3, s: Skin): void {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = d[0] - a[0], vy = d[1] - a[1], vz = d[2] - a[2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const l = Math.hypot(nx, ny, nz) || 1, u = Math.hypot(ux, uy, uz), v = Math.hypot(vx, vy, vz), m = this.mesh;
    nx /= l, ny /= l, nz /= l;
    const i = m.vertex(...a, nx, ny, nz, 0, 0, s.rgba, s.index);
    m.vertex(...b, nx, ny, nz, u, 0, s.rgba, s.index);
    m.vertex(...c, nx, ny, nz, u, v, s.rgba, s.index);
    m.vertex(...d, nx, ny, nz, 0, v, s.rgba, s.index);
    m.triangle(i, i + 1, i + 2);
    m.triangle(i, i + 2, i + 3);
  }

  /**
   * Strip along a chain between points `i0` and `i1`: from (u0, v0) to (u1, v1), metres to the right of the track and above its bed.
   * The face looks to the left of the way from the first to the second.
   */
  ribbon(c: Chain, i0: number, i1: number, u0: number, v0: number, u1: number, v1: number, s: Skin): void {
    const m = this.mesh, du = u1 - u0, dv = v1 - v0, w = Math.hypot(du, dv) || 1, nu = -dv / w, nv = du / w;
    let last = -1;
    for (let i = i0; i <= i1; i++) {
      // Right of the direction (dx, dz) is (-dz, dx).
      const rx = -c.dir[i * 2 + 1], rz = c.dir[i * 2], x = c.p[i * 3], y = c.p[i * 3 + 1], z = c.p[i * 3 + 2];
      const at = m.vertex(x + rx * u0, y + v0, z + rz * u0, rx * nu, nv, rz * nu, 0, c.s[i], s.rgba, s.index);
      m.vertex(x + rx * u1, y + v1, z + rz * u1, rx * nu, nv, rz * nu, w, c.s[i], s.rgba, s.index);
      if (last >= 0) m.triangle(last, last + 1, at + 1), m.triangle(last, at + 1, at);
      last = at;
    }
  }

  /** Box around `m`: half length `a` along (dx, dz), half width `b` across, from `y0` to `y1`; no lower face. */
  box(x: number, z: number, y0: number, y1: number, dx: number, dz: number, a: number, b: number, s: Skin): void {
    const q = (i: number, k: number, y: number): P3 => [x + dx * a * i - dz * b * k, y, z + dz * a * i + dx * b * k];
    this.quad(q(-1, -1, y1), q(-1, 1, y1), q(1, 1, y1), q(1, -1, y1), s);
    for (const [i, k, m, n] of [[-1, 1, 1, 1], [1, 1, 1, -1], [1, -1, -1, -1], [-1, -1, -1, 1]]) this.quad(q(i, k, y0), q(m, n, y0), q(m, n, y1), q(i, k, y1), s);
  }

  /** Round bar between two points; `r1` = radius at the far end. */
  tube(a: P3, b: P3, r0: number, s: Skin, sides = 6, r1 = r0): void {
    const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], l = Math.hypot(dx, dy, dz) || 1, m = this.mesh;
    // Any vector that is not parallel to the bar.
    const [hx, hy, hz] = Math.abs(dy / l) > 0.9 ? [1, 0, 0] : [0, 1, 0];
    let px = (dy * hz - dz * hy) / l, py = (dz * hx - dx * hz) / l, pz = (dx * hy - dy * hx) / l;
    const k = Math.hypot(px, py, pz);
    px /= k, py /= k, pz /= k;
    const qx = (dy * pz - dz * py) / l, qy = (dz * px - dx * pz) / l, qz = (dx * py - dy * px) / l;
    let last = -1;
    for (let i = 0; i <= sides; i++) {
      const w = (i / sides) * Math.PI * 2, co = Math.cos(w), si = Math.sin(w), nx = px * co + qx * si, ny = py * co + qy * si, nz = pz * co + qz * si;
      const at = m.vertex(a[0] + nx * r0, a[1] + ny * r0, a[2] + nz * r0, nx, ny, nz, w * r0, 0, s.rgba, s.index);
      m.vertex(b[0] + nx * r1, b[1] + ny * r1, b[2] + nz * r1, nx, ny, nz, w * r0, l, s.rgba, s.index);
      if (last >= 0) m.triangle(last, at, at + 1), m.triangle(last, at + 1, last + 1);
      last = at;
    }
  }
}
