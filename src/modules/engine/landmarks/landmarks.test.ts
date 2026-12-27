import { Mesh, Object3D, Scene } from 'three/webgpu';
import { describe, expect, it, vi } from 'vitest';
import type { DistrictManifest, FarData, GameContext, JobService, LandmarkEntry, ModelBuilderApi, ModelData, TileKey } from '@contracts';
import { buildModel } from '@kit/model/index.ts';
import { coarsen } from './bake/coarse.ts';
import { colliderTasks, splitColliders } from './bake/colliders.ts';
import { addSkirt, feetOf } from './bake/feet.ts';
import { flatten } from './bake/flatten.ts';
import { collectSites } from './catalogue.ts';
import { clearFarBoxes } from './clear-far.ts';
import { Floors } from './floor/floors.ts';
import { LandmarkSystem } from './landmark-system.ts';
import { chooseSkyline, levelFor, reachOf } from './levels.ts';
import { spotsOf } from './scene/spots.ts';

/** A hall with a dome and two thin towers, windows as instances, a door that can turn. */
function mosque(b: ModelBuilderApi, lod: 0 | 1 | 2 = 0): void {
  b.mat('limestone').box(30, 14, 24).at(0, 14, 0, (d) => d.mat('lead').dome(10, { segments: lod === 2 ? 12 : 48 }));
  b.mirrorX((m) => m.mat('limestone').cylinder(1.4, 48, { x: 17, z: -12, segments: 16 }).cone(1.6, 9, { x: 17, y: 48, z: -12, segments: 16 }));
  if (lod === 2) return;
  b.mat('window').instances(Array.from({ length: 12 }, (_, i) => ({ x: i * 2 - 11, y: 4, z: -12.05 })), (w) => w.box(1, 2, 0.1));
  b.node('door', [-1, 0, -12.1], (d) => d.mat('wood-dark').box(2, 3, 0.1, { x: 1 }));
  b.anchor('sit.1', [0, 0.45, -14], 0).anchor('door.main', [0, 0, -12], 0).collideBox(30, 14, 24);
}
const silhouette = (): ModelData => flatten(buildModel((b) => mosque(b, 2), { lod: 2 }));

const entry = (over: Partial<LandmarkEntry> = {}): LandmarkEntry => ({ id: 'a', name: { tr: 'A', en: 'A' }, kind: 'mosque', file: 'landmarks/a', at: [0, 0], headingDeg: 0, height: 57, radius: 25, ...over });
const district = (landmarks: LandmarkEntry[], over: Partial<DistrictManifest> = {}): DistrictManifest => ({ id: 'd', landmarks, ...over }) as DistrictManifest;
const toLocal = ([lat, lon]: readonly [number, number]): { x: number; z: number } => ({ x: lon, z: -lat });

describe('levels', () => {
  it('uses LOD 1 of a mosque up to 900 m and changes a fountain earlier', () => {
    expect(reachOf(75, 64)).toEqual({ near: 150, mid: 900 });
    expect(reachOf(3, 6).mid).toBeLessThan(300);
  });
  it('keeps the level on the border', () => {
    const reach = reachOf(75, 64);
    expect([levelFor(149, reach, 2), levelFor(160, reach, 0), levelFor(160, reach, 1), levelFor(180, reach, 0)]).toEqual([0, 0, 1, 1]);
    expect([levelFor(950, reach, 1), levelFor(950, reach, 2)]).toEqual([1, 2]);
  });
  it('stays inside the triangle budget and prefers what looks large', () => {
    const many = Array.from({ length: 700 }, (_, i) => ({ size: 0.5 / (i + 1), full: 1500, coarse: 260 }));
    const choice = chooseSkyline(many, 150_000);
    const total = choice.reduce((n, c) => n + (c === 'full' ? 1500 : c ? 260 : 0), 0);
    expect(total).toBeLessThanOrEqual(150_000);
    expect(choice[0]).toBe('full');
    expect(choice[100]).toBe('coarse');
    expect(choice[699]).toBeNull();
  });
});

describe('catalogue', () => {
  it('turns heading into yaw, lists tiles and reports doubles and broken numbers', () => {
    const problems: string[] = [];
    const sites = collectSites([district([entry({ at: [-500, 510], headingDeg: 90 }), entry(), entry({ id: 'b', radius: Number.NaN })])], toLocal, (p) => problems.push(p));
    expect(sites).toHaveLength(1);
    expect(sites[0]!.yaw).toBeCloseTo(-Math.PI / 2);
    expect([...sites[0]!.tiles].sort()).toEqual(['0_0', '0_1', '1_0', '1_1']);
    expect(problems).toHaveLength(2);
  });
});

describe('far city', () => {
  it('removes boxes by id, circle and polygon, and only for buildings', () => {
    const boxes = { count: 5, xz: Float32Array.of(0, 0, 10, 0, 100, 100, 200, 0, 300, 0), osm: Float64Array.of(11, -12, 13, 14, 15), height: new Float32Array(5).fill(9) } as unknown as FarData['buildings'];
    const zones = [{ osm: ['r12'] }, { circle: { at: [-100, 100] as const, radius: 5 } }, { polygon: [[-10, 190], [-10, 210], [10, 210], [10, 190]] as const }, { circle: { at: [0, 300] as const, radius: 5 }, what: ['trees'] as const }];
    expect(clearFarBoxes(boxes, [district([], { clear: zones })], toLocal)).toBe(3);
    expect([...boxes.height]).toEqual([9, 0, 0, 0, 9]);
  });
});

describe('bake', () => {
  it('flattens nodes and repeated parts into one mesh per class', () => {
    const data = buildModel((b) => mosque(b)), flat = flatten(data);
    expect(flat.nodes).toHaveLength(1);
    expect(flat.instances).toHaveLength(0);
    expect(Object.values(flat.nodes[0]!.meshes).reduce((n, m) => n + m.indices.length / 3, 0)).toBe(data.triangles);
    const kept = flatten(data, 0);
    expect(kept.instances).toHaveLength(1);
    expect(kept.nodes).toHaveLength(1);
  });
  it('finds where the building touches the ground', () => {
    const feet = feetOf(silhouette().nodes[0]!.meshes), xs = feet.filter((_, i) => i % 2 === 0);
    expect(feet.length / 2).toBeGreaterThan(20);
    expect(Math.max(...xs)).toBeCloseTo(18.4, 0);
    expect(feetOf(buildModel((b) => b.mat('steel').box(4, 1, 4, { y: 30 })).nodes[0]!.meshes).length).toBeGreaterThan(0);
  });
  it('lengthens walls below the ground', () => {
    const meshes = silhouette().nodes[0]!.meshes;
    addSkirt(meshes);
    expect(Math.min(...meshes.solid!.positions.filter((_, i) => i % 3 === 1))).toBe(-6);
  });
  it('makes a coarse shape that keeps the height, the width and the thin towers', () => {
    const { solid } = flatten(buildModel((b) => mosque(b, 1), { lod: 0 })).nodes[0]!.meshes, coarse = coarsen(solid!);
    expect(coarse.indices.length).toBeLessThan(solid!.indices.length * 0.4);
    const axis = (m: typeof coarse, k: number): number[] => [...m.positions].filter((_, i) => i % 3 === k);
    for (const k of [0, 1, 2]) {
      expect(Math.max(...axis(coarse, k))).toBeCloseTo(Math.max(...axis(solid!, k)), 0);
      expect(Math.min(...axis(coarse, k))).toBeCloseTo(Math.min(...axis(solid!, k)), 0);
    }
    const tower = [...coarse.indices].filter((v) => coarse.positions[v * 3]! > 15.2 && coarse.positions[v * 3 + 1]! > 20);
    expect(tower.length).toBeGreaterThan(8);
    expect(coarse.positions.every(Number.isFinite)).toBe(true);
  });
  it('cuts big collision meshes into pieces without losing a triangle', () => {
    const n = 5000, mesh = { shape: 'mesh' as const, positions: new Float32Array(n * 9).map((_, i) => i), indices: new Uint32Array(n * 3).map((_, i) => i) };
    const pieces = splitColliders([mesh, { shape: 'sphere', center: [0, 0, 0], radius: 1 }]);
    expect(pieces.reduce((sum, p) => sum + (p.shape === 'mesh' ? p.indices.length / 3 : 0), 0)).toBe(n);
    expect(colliderTasks(pieces)).toHaveLength(pieces.length);
  });
  it('announces seats in world coordinates', () => {
    const spots = spotsOf(buildModel((b) => mosque(b)).anchors, 'a', ([x, y, z]) => [x + 100, y, z], 1);
    expect(spots).toHaveLength(1);
    expect(spots[0]).toMatchObject({ kind: 'seat', pose: 'sit', position: [100, 0.45, -14], yaw: 1 });
  });
});

describe('LandmarkSystem', () => {
  /** Everything real except workers, graphics card and map. */
  function setup(entries: LandmarkEntry[], broken: Record<string, number[]> = {}) {
    const errors: string[] = [], scene = new Scene(), camera = new Object3D(), solids = new Set<object>(), users = new Map<string, number>();
    let ground = 10;
    const jobs = {
      run: async (name: string, input: unknown) => {
        const one = ({ id, lod }: { id: string; lod: 0 | 1 | 2 }): ModelData => {
          if (broken[id]?.includes(lod)) throw new Error('box(NaN)');
          return flatten(buildModel((b) => mosque(b, lod), { lod }));
        };
        if (name === 'landmarks/floor') return null;
        if (name === 'landmarks/build') return { model: one(input as never), live: false };
        return (input as Array<{ id: string }>).map(({ id }) => {
          try {
            const { meshes } = one({ id, lod: 2 }).nodes[0]!;
            return { full: meshes, coarse: { solid: coarsen(meshes.solid!) }, threads: new Float32Array(0), thin: { full: null, coarse: null }, feet: feetOf(meshes) };
          } catch (error) {
            return { error: (error as Error).message };
          }
        });
      },
      main: async (task: () => unknown) => task(),
      pending: { worker: 0, main: 0 },
    } as unknown as JobService;
    const models = {
      instanced: (key: string, data: ModelData | (() => ModelData)) => {
        const root = new Object3D();
        if (!users.get(key)) root.add(new Mesh());
        if (!users.get(key) && typeof data === 'function') data();
        users.set(key, (users.get(key) ?? 0) + 1);
        return { root, dispose: () => (root.removeFromParent(), users.set(key, users.get(key)! - 1)) };
      },
    };
    const physics = { addStatic: (_: unknown, at: object) => (solids.add(at), () => void solids.delete(at)) };
    const world = { groundHeight: () => ground, tileLevel: (_: TileKey) => 'far' as const };
    const ctx = { log: () => ({ error: (m: string) => errors.push(m) }) } as unknown as GameContext;
    const deps = { ctx, jobs, models, physics, spots: () => undefined, render: { scene, camera, quality: { level: 'high', farRadius: 45000 } } } as never;
    const sites = collectSites([district(entries)], toLocal, (p) => errors.push(p));
    const system = new LandmarkSystem(deps, world as never, sites, new Floors(() => {}));
    const go = async (x: number): Promise<void> => {
      camera.position.set(x, 12, 0);
      for (let i = 0; i < 6; i++) {
        system.update(0.25);
        await vi.waitFor(() => undefined);
        await new Promise((r) => setTimeout(r));
      }
    };
    return { system, go, errors, scene, solids, users, setGround: (y: number) => (ground = y) };
  }
  const used = (users: Map<string, number>): string[] => [...users].filter(([, n]) => n > 0).map(([k]) => k);

  it('walks through all levels, never shows nothing, and gives everything back', async () => {
    const { system, go, solids, users } = setup([entry()]);
    await go(5000);
    expect(system.stats).toMatchObject({ models: [0, 0], silhouettes: 1 });
    expect(system.stats.triangles).toBeGreaterThan(20);
    await go(600);
    expect(used(users)).toEqual(['landmark/a/lod1']);
    expect(system.stats.triangles).toBe(0);
    expect(solids.size).toBe(0);
    await go(60);
    expect(used(users)).toEqual(['landmark/a/lod0']);
    expect(solids.size).toBe(1);
    await go(5000);
    expect(used(users)).toEqual([]);
    expect(solids.size).toBe(0);
    expect(system.stats.triangles).toBeGreaterThan(20);
  });

  it('names a broken landmark once and shows all others', async () => {
    const { system, go, errors, users } = setup([entry(), entry({ id: 'bad' }), entry({ id: 'half' })], { bad: [0, 1, 2], half: [0] });
    await go(5000);
    expect(system.stats.silhouettes).toBe(2);
    await go(60);
    await go(60);
    expect(used(users).sort()).toEqual(['landmark/a/lod0', 'landmark/half/lod1']);
    expect(errors.filter((e) => e.includes('d/bad'))).toHaveLength(3);
    expect(errors.filter((e) => e.includes('d/half'))).toHaveLength(1);
  });

  it('moves to the exact ground when the tile arrives', async () => {
    const { system, go, scene, setGround, solids, users } = setup([entry()]);
    await go(60);
    const y = (): number[] => scene.children.filter((c) => c.children[0] instanceof Mesh && c.name !== 'landmark skyline' || c.position.y > 0).map((c) => c.position.y);
    expect(y()).toEqual([10]);
    setGround(12.5);
    system.tileChanged('0_0', 'near');
    await go(60);
    expect(y()).toEqual([12.5]);
    expect(solids.size).toBe(1);
    expect(used(users)).toEqual(['landmark/a/lod0']);
  });
});
