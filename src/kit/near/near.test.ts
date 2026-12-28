import { Group, Mesh, Object3D } from 'three/webgpu';
import { describe, expect, it } from 'vitest';
import type { GameContext, LandmarkSite, ModelBuilderApi } from '@contracts';
import { HIDE, LOOK, nearCopies, SHOW } from './near-copies.ts';
import { distanceTo, type NearPiece, placements } from './places.ts';

describe('places', () => {
  it('measures the way to a piece, height only beyond 4 m', () => {
    const piece = { x0: 0, z0: 0, x1: 10, z1: 0, y: 0, spots: () => [] };
    expect(distanceTo(piece, 5, 1.7, 3)).toBeCloseTo(3);
    expect(distanceTo(piece, 14, 1.7, 3)).toBeCloseTo(5);
    expect(distanceTo(piece, 5, 7, 0)).toBeCloseTo(3);
    expect(distanceTo({ ...piece, x1: 0 }, 3, 0, 4)).toBeCloseTo(5);
  });

  it('turns the copies and moves them to their spots', () => {
    const m = placements([{ kind: 'a', x: 1, y: 2, z: 3, ry: Math.PI / 2 }]);
    // The front (−Z) of a copy turned by +90 degrees looks to −X.
    expect(-m[8]!).toBeCloseTo(-1);
    expect(-m[10]!).toBeCloseTo(0);
    expect([m[12], m[13], m[14]]).toEqual([1, 2, 3]);
  });

  it('leans them with the floor without bending them', () => {
    const m = placements([{ kind: 'a', x: 0, y: 0, z: 0, ry: 1.1, up: [0.6, 0.8, 0] }]), dot = (i: number, j: number): number => m[i]! * m[j]! + m[i + 1]! * m[j + 1]! + m[i + 2]! * m[j + 2]!;
    for (const [i, j, d] of [[0, 0, 1], [4, 4, 1], [8, 8, 1], [0, 4, 0], [0, 8, 0], [4, 8, 0]] as const) expect(dot(i, j)).toBeCloseTo(d, 5);
    expect([m[4], m[5], m[6]].map((v) => Number(v!.toFixed(3)))).toEqual([0.6, 0.8, 0]);
  });
});

/** Services that do everything at once and remember what they gave. */
function stage(yaw = 0) {
  const camera = new Object3D(), scene = new Group(), held = new Set<string>(), errors: unknown[] = [], built: string[] = [];
  const services = {
    render: { camera, scene },
    jobs: { main: async (task: () => unknown) => task() },
    models: {
      prepare: async (key: string) => (held.add(key), () => void held.delete(key)),
      instanced: (key: string, _: unknown, matrices: Float32Array) => {
        const root = new Group();
        root.name = `${key} x${matrices.length / 16}`;
        root.add(new Mesh());
        root.children[0]!.castShadow = true;
        return { root, dispose: () => void root.removeFromParent() };
      },
    },
  };
  const ctx = { services: { tryGet: (id: keyof typeof services) => services[id] }, log: () => ({ error: (...e: unknown[]) => void errors.push(e) }) } as unknown as GameContext;
  const site = { id: 'test', yaw, position: [100, 5, 50] } as unknown as LandmarkSite;
  const draw = Object.fromEntries(['jar', 'sack'].map((kind) => [kind, (b: ModelBuilderApi) => { built.push(kind); b.mat('wood-dark').box(0.2, 0.3, 0.2); }]));
  return { camera, scene, held, errors, built, ctx, site, draw, names: () => scene.children.map((c) => c.name).sort() };
}
/** Lets all promises that are waiting run to their end. */
const settle = (): Promise<void> => new Promise((done) => void setTimeout(done, 0));
const spots = [{ kind: 'jar', x: 1, y: 0, z: 0, ry: 0 }, { kind: 'sack', x: 2, y: 0, z: 0, ry: 0 }, { kind: 'jar', x: 3, y: 0, z: 0, ry: 0 }];
const piece = (more: Partial<NearPiece> = {}): NearPiece => ({ x0: 0, z0: 0, x1: 10, z1: 0, y: 0, spots: () => spots, ...more });

describe('nearCopies', () => {
  it('shows one set per kind when the camera comes and gives it back when it leaves', async () => {
    const s = stage(), near = nearCopies(s.ctx, s.site, 'shop', s.draw, [piece()]), look = async (z: number): Promise<string[]> => {
      s.camera.position.set(105, 6, 50 + z);
      near.update(LOOK);
      await settle();
      return s.names();
    };
    expect(await look(SHOW + 1)).toEqual([]);
    expect(await look(SHOW - 1)).toEqual(['shop/near/jar x2', 'shop/near/sack x1']);
    expect(s.scene.children[0]!.position.toArray()).toEqual([100, 5, 50]);
    expect(s.scene.children[0]!.children[0]!.castShadow).toBe(false);
    // Between the two distances everything stays as it is.
    expect(await look(HIDE - 1)).toHaveLength(2);
    expect(await look(HIDE + 1)).toEqual([]);
    expect(await look(3)).toHaveLength(2);
    // Built once, kept for the next visit.
    expect(s.built.sort()).toEqual(['jar', 'sack']);
    near.dispose();
    expect([s.names(), [...s.held], s.errors]).toEqual([[], [], []]);
  });

  it('knows how the landmark is turned, and which pieces a wall hides', async () => {
    // Local (40, 0, 0) of a site turned by 90 degrees lies 40 m to the north.
    const s = stage(Math.PI / 2), near = nearCopies(s.ctx, s.site, 'shop', s.draw, [piece({ x0: 40, x1: 42, seen: (x, z) => x > 30 && Math.abs(z) < 5 })]);
    s.camera.position.set(100, 6, 10);
    near.update(LOOK);
    await settle();
    expect(s.names()).toHaveLength(2);
    s.camera.position.set(108, 6, 10);
    near.update(LOOK);
    expect(s.names()).toEqual([]);
  });

  it('builds the kinds ahead, one per look, while the camera is still on its way', async () => {
    const s = stage(), near = nearCopies(s.ctx, s.site, 'shop', s.draw, [piece()]);
    s.camera.position.set(105, 6, 90);
    for (const n of [1, 2, 2]) {
      near.update(LOOK);
      await settle();
      expect(s.built).toHaveLength(n);
    }
    expect(s.names()).toEqual([]);
  });

  it('leaves nothing behind when it ends or the camera runs past while it still works', async () => {
    const s = stage(), near = nearCopies(s.ctx, s.site, 'shop', s.draw, [piece()]);
    s.camera.position.set(105, 6, 50);
    near.update(LOOK);
    s.camera.position.set(105, 6, 500);
    near.update(LOOK);
    await settle();
    expect(s.names()).toEqual([]);
    s.camera.position.set(105, 6, 50);
    near.update(LOOK);
    near.dispose();
    near.update(LOOK);
    await settle();
    expect([s.names(), [...s.held]]).toEqual([[], []]);
  });

  it('reports a drawing that fails and goes on', async () => {
    const s = stage(), near = nearCopies(s.ctx, s.site, 'shop', { ...s.draw, jar: () => { throw new Error('no such material'); } }, [piece()]);
    s.camera.position.set(105, 6, 50);
    for (let i = 0; i < 3; i++) {
      near.update(LOOK);
      await settle();
    }
    expect(String(s.errors[0])).toContain('no such material');
    near.dispose();
  });
});
