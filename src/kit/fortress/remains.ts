import type { ModelBuilderApi, Vec3 } from '@contracts';
import { hash2 } from '../../core/math/rng.ts';
import { bush, crestPlants } from './greenery.ts';
import { curtainWall, rubbleHeap } from './curtain.ts';
import { cisternColumn } from './cistern.ts';
import type { MasonryKind } from './styles.ts';

/** Broken column: `standing` stump or `fallen` shaft in pieces along x. */
export function brokenColumn(b: ModelBuilderApi, o: { r?: number; l?: number; fallen?: boolean; tint?: string } = {}): void {
  const { r = 0.38, l = 2.6, fallen = false, tint = '#c2baa9' } = o;
  b.at(0, 0, 0, () => {
    if (!fallen) {
      b.mat('marble', tint).lathe([[r * 1.4, -0.1], [r * 1.4, r * 0.35], [r * 1.15, r * 0.5], [r * 1.25, r * 0.7], [r, r * 0.9]], { segments: 14 });
      b.clip({ at: [0, l, 0], normal: [0.35, 1, 0.2] }, () => void b.cylinder(r * 0.98, l + r, { y: r * 0.8, segments: 14 }), { cap: true });
      b.collideCylinder(r * 1.2, l);
      return;
    }
    let x = -l / 2;
    for (let i = 0; i < 3; i++) {
      const part = l * [0.42, 0.3, 0.24][i]!;
      b.at({ x: x + part / 2, y: r * 0.85, z: b.random(-0.12, 0.12) * l * 0.3, ry: b.random(-0.18, 0.18) }, () => void b.at({ rz: Math.PI / 2, x: part / 2 }, () => void b.mat('marble', tint).cylinder(r, part, { segments: 14 })));
      x += part * 1.06;
    }
    b.collideBox(l, r * 1.8, r * 2);
  });
}

/** Excavated ground plan. */
export interface FoundationsOptions {
  w?: number;
  d?: number;
  /** Rooms along x and z. Default 3 x 2. */
  rooms?: readonly [number, number];
  /** Height of what still stands. Default 0.9 m. */
  h?: number;
  style?: MasonryKind;
  /** Rounded apse at the back, as of a church. */
  apse?: boolean;
  /** Floor of mosaic and marble left in some rooms. Default true. */
  floors?: boolean;
}

/** Foundations of a Roman or Byzantine building: knee-high walls with doorways, floor remains, stumps of columns, grass. */
export function foundations(b: ModelBuilderApi, o: FoundationsOptions = {}): void {
  const { w = 18, d = 13, rooms: [nx, nz] = [3, 2], h = 0.9, style = 'theodosian', apse = false, floors = true } = o, t = 0.85;
  const run = (path: readonly Vec3[], seed: number): void => void curtainWall(b, { path, h: h * (0.8 + 0.5 * hash2(seed, 1, 8)), thickness: t, style, decay: 0.55, worn: 0.3, battlements: false, stairs: false, plants: 0.5, seed });
  b.at(0, 0, 0, () => {
    for (let k = 0; k <= nz; k++) for (let i = 0; i < nx; i++) {
      const z = (k / nz - 0.5) * d - t / 2, [x0, x1] = [(0.5 - i / nx) * w, (0.5 - (i + 1) / nx) * w], gap = k > 0 && k < nz ? 1.3 : k === 0 && i === Math.floor(nx / 2) ? 2 : 0, mid = (x0 + x1) / 2;
      if (k === nz && apse && i === Math.floor(nx / 2)) {
        const r = (x0 - x1) / 2;
        // The outside of the bow lies to the right of a way that turns left.
        run(Array.from({ length: 9 }, (_, j): Vec3 => { const a = Math.PI - (j / 8) * -Math.PI; return [mid + r * Math.cos(a), 0, z + t / 2 - r * Math.sin(a)]; }), 90);
      } else if (gap) run([[x0, 0, z], [mid + gap / 2, 0, z]], k * 10 + i), run([[mid - gap / 2, 0, z], [x1, 0, z]], k * 10 + i + 5);
      else run([[x0, 0, z], [x1, 0, z]], k * 10 + i);
    }
    for (let i = 0; i <= nx; i++) for (let k = 0; k < nz; k++) {
      const x = (i / nx - 0.5) * w + t / 2;
      run([[x, 0, ((k + 1) / nz - 0.5) * d - t / 2], [x, 0, (k / nz - 0.5) * d + t / 2]], 50 + i * 10 + k);
    }
    for (let i = 0; i < nx; i++) for (let k = 0; k < nz; k++) {
      const x = ((i + 0.5) / nx - 0.5) * w, z = ((k + 0.5) / nz - 0.5) * d, rw = w / nx - t, rd = d / nz - t, kind = hash2(i, k, 12);
      if (b.lod < 2 && floors && kind > 0.35) b.mat(kind > 0.7 ? 'mosaic' : 'marble', kind > 0.7 ? '#b9ae9a' : '#b5ad9c').box(rw * (0.5 + 0.4 * hash2(i, k, 13)), 0.06, rd * (0.5 + 0.4 * hash2(i, k, 14)), { x, z, skip: 'b' });
      if (kind < 0.5) b.at(x, 0, z, () => brokenColumn(b, { l: 0.8 + kind * 4, fallen: kind < 0.15 }));
      else if (b.detail) b.at(x + rw * 0.35, 0, z + rd * 0.3, () => bush(b, { r: 0.5 }));
    }
  });
}

/** Standing remains of a vaulted hall: three thick piers with arches between, one of them fallen. Along x. */
export function ruinedHall(b: ModelBuilderApi, o: { length?: number; h?: number; ivy?: number } = {}): void {
  const { length = 24, h = 9, ivy = 0.35 } = o, bay = length / 3, path: Vec3[] = [[length / 2, 0, 0], [-length / 2, 0, 0]];
  b.at(0, 0, 0, () => {
    const top = curtainWall(b, { path, h, thickness: 2.4, style: 'theodosian', decay: 0.75, worn: 0.5, battlements: false, stairs: false, ivy, breaches: [{ s: bay * 2.5, w: bay * 1.3, depth: 0.85 }], openings: [0.5, 1.5].map((k) => ({ s: bay * k, y: -0.1, w: bay * 0.5, h: h * 0.62, kind: 'through' as const, ring: 0.6 })), seed: 52 });
    for (const s of [bay, bay * 2]) curtainWall(b, { path: [[length / 2 - s - 1.1, 0, 2.4], [length / 2 - s - 1.1, 0, 7]], h: top(s) * 0.8, thickness: 2, style: 'core', decay: 0.8, battlements: false, stairs: false, breaches: [{ s: 4.6, w: 7, depth: 0.75 }], seed: 53 + s });
    b.at(-length / 2 + bay * 0.5, 0, -1.6, () => rubbleHeap(b, { r: bay * 0.5 }));
    b.at(length / 2 - bay * 0.5, 0, 4.5, () => rubbleHeap(b, { r: bay * 0.35 }));
    crestPlants(b, { path: [[length / 2, 0, -1], [-length / 2, 0, -1]], y: () => 0, out: 0.4, spread: 1.2, step: 0.9, bushes: 0.15 });
  });
}
