import { describe, expect, it } from 'vitest';
import type { ModelBuilderApi } from '@contracts';
import type { SilhouetteMeshes } from '@contracts/ext/landmarks.ts';
import { MARTYRS_BRIDGE, straightDeck, suspensionBridge, thread } from '@kit/bridges/index.ts';
import { buildModel } from '@kit/model/index.ts';
import { flatten } from './flatten.ts';
import { slender, takeThreads, THIN_SPAN, THREAD_STRIDE } from './threads.ts';

const meshesOf = (fn: (b: ModelBuilderApi) => void): SilhouetteMeshes => flatten(buildModel(fn, { lod: 2 })).nodes[0]!.meshes as SilhouetteMeshes;
const rows = (t: number[]): number[][] => Array.from({ length: t.length / THREAD_STRIDE }, (_, i) => t.slice(i * THREAD_STRIDE, (i + 1) * THREAD_STRIDE));

describe('threads', () => {
  it('takes marked bars out of the mesh and keeps their middle line, radius and colour', () => {
    const meshes = meshesOf((b) => {
      b.mat('metal-painted', '#ffffff').box(5, 5, 5);
      thread(b, [[0, 10, 0], [30, 10, 0], [60, 20, 0]], 0.3);
      b.mat('lamp', '#ff0000');
      thread(b, [[0, 1, 0], [0, 9, 0]], 0.05);
    }), before = meshes.solid!.indices.length, list = rows(takeThreads(meshes));
    expect(list).toHaveLength(3);
    expect(before - meshes.solid!.indices.length).toBe(9);
    const ends = list.slice(0, 2).flatMap((r) => [r[0]!, r[4]!]).map(Math.round).sort((p, q) => p - q);
    expect(ends).toEqual([0, 30, 30, 60]);
    expect(list[0]![3]).toBeCloseTo(0.3, 3);
    expect(list[0]!.slice(8, 12)).toEqual([1, 1, 1, 0]);
    expect(list[2]!.slice(8, 12)).toEqual([1, 0, 0, 1]);
  });

  it('finds minarets and masts, not halls', () => {
    const { solid } = meshesOf((b) => void b.mat('limestone').box(30, 15, 30).cylinder(1.5, 50, { x: 25, segments: 8 })), out: number[] = [];
    const thin = slender(solid!, out)!, [line] = rows(out);
    expect(out).toHaveLength(THREAD_STRIDE);
    expect([line![0], line![4]].map((v) => Math.round(v!))).toEqual([25, 25]);
    expect(Math.abs(line![5]! - line![1]!)).toBeCloseTo(50);
    for (let v = 0; v < solid!.materials.length; v++) {
      const off = Math.hypot(thin[v * 4]!, thin[v * 4 + 2]!) / 32767 * THIN_SPAN, tower = solid!.positions[v * 3]! > 20;
      if (!tower) expect(off).toBe(0);
      else expect(off).toBeCloseTo(Math.hypot(solid!.positions[v * 3]! - 25, solid!.positions[v * 3 + 2]!), 2);
    }
  });

  it('leaves towers and girder of a suspension bridge as bodies and strings the rest', () => {
    const meshes = meshesOf((b) => void suspensionBridge(b, straightDeck(1560, 33.4, { y: 60 }), MARTYRS_BRIDGE)), threads = rows(takeThreads(meshes)), legs: number[] = [];
    // Two cables, 59 hangers on each side, girder, beams, rails, lamps, and the light strips of all.
    expect(threads.length).toBeGreaterThan(300);
    expect(threads.length).toBeLessThan(700);
    slender(meshes.solid!, legs);
    expect(rows(legs).filter((r) => Math.abs(r[5]! - r[1]!) > 150)).toHaveLength(4);
  });
});
