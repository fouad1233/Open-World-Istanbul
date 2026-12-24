/** Steps to the door where the street lies lower than the floor: straight ahead for a few, along the wall for more. */
import type { ColliderShape } from '@contracts';
import { hash2 } from '@core/math/rng.ts';
import type { Shop } from '../street/assign.ts';
import type { FrontMesh } from './mesh.ts';

const RISE = 0.17, TREAD = 0.29, WIDE = 0.6, DEEP = 0.95, MAX = 1.95;
const STONES = [['granite', '#a5a39e'], ['marble-grey', '#c4c3bf'], ['concrete', '#a09d96'], ['basalt', '#77777a']] as const;

/** `drop(u, d)` = metres from the floor of the shop down to the street, or null where nothing may stand. */
export function putSteps(mesh: FrontMesh, bodies: ColliderShape[], shop: Shop, drop: (u: number, d: number) => number | null): void {
  const { slot, door, seed } = shop, down = drop(door, 0.5);
  if (shop.trade === 'vacant' || shop.span === 0 || down === null || down < 0.12 || down > MAX) return;
  const [stone, color] = STONES[Math.floor(hash2(seed, 60, 71) * STONES.length)]!;
  mesh.at(slot).paint(stone, color);
  const block = (u0: number, u1: number, top: number, d: number, deep = down): void => {
    const foot = -deep - 0.35, [x, y, z] = mesh.point((u0 + u1) / 2, (top + foot) / 2, d / 2);
    mesh.box(u0, u1, foot, top, 0, d);
    bodies.push({ shape: 'box', center: [x, y, z], halfExtents: [(u1 - u0) / 2, (top - foot) / 2, d / 2], rotation: [0, slot.yaw, 0] });
  };
  const n = Math.max(1, Math.round(down / RISE)), rise = down / n;
  if (n <= 3) {
    if (drop(door, n * TREAD + 0.5) === null) return;
    // The lowest step reaches furthest out.
    for (let i = 1; i <= n; i++) block(door - WIDE - 0.1, door + WIDE + 0.1, -rise * (i - 1) - 0.01, 0.12 + i * TREAD);
    return;
  }
  if (drop(door, DEEP + 0.5) === null) return;
  const side = door > 0 ? -1 : 1, span = (from: number, to: number): [number, number] => (side > 0 ? [door + from, door + to] : [door - to, door - from]);
  block(...span(-WIDE, WIDE), -0.01, DEEP);
  let end = WIDE, top = 0;
  for (let i = 1; i < 14; i++) {
    top -= rise;
    const [u0, u1] = span(end, end + TREAD), here = drop((u0 + u1) / 2, 0.5);
    if (here === null || top <= -here + 0.05) break;
    mesh.paint(stone, color);
    block(u0, u1, top, DEEP, here);
    end += TREAD;
  }
  // Handrail: along the landing, then down with the steps.
  mesh.paint('iron-black', '#2b2d2f');
  const rail = (from: number, to: number, a: number, b: number): void => {
    const d = DEEP - 0.05, r = 0.02, [u0, u1] = span(from, to), [v0, v1] = side > 0 ? [a, b] : [b, a];
    mesh.quad([u0, v0 - r, d + r], [u1, v1 - r, d + r], [u1, v1 + r, d + r], [u0, v0 + r, d + r]).quad([u1, v1 - r, d - r], [u0, v0 - r, d - r], [u0, v0 + r, d - r], [u1, v1 + r, d - r]).quad([u0, v0 + r, d + r], [u1, v1 + r, d + r], [u1, v1 + r, d - r], [u0, v0 + r, d - r]);
  }, post = (at: number, foot: number): void => {
    const [u0, u1] = span(at - 0.015, at + 0.015);
    mesh.box(u0, u1, foot, foot + 0.9, DEEP - 0.065, DEEP - 0.035);
  };
  for (const v of [0.88, 0.45]) {
    rail(-WIDE + 0.05, WIDE, v, v);
    rail(WIDE, end - 0.05, v, v + top + rise);
  }
  post(-WIDE + 0.05, 0);
  post(WIDE, 0);
  post(end - 0.08, top + rise);
}
