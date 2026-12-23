import { Group, InstancedMesh, Matrix4, Mesh, Object3D, Scene, SkinnedMesh, Vector3 } from 'three/webgpu';
import { describe, expect, it, vi } from 'vitest';
import type { LightHandle, LightService, ModelBuilderApi, ModelData, RenderClass } from '@contracts';
import { buildModel } from '@kit/model/index.ts';
import { mergeModel } from './merge.ts';
import { ModelSystem } from './model-system.ts';
import { packRows } from './sign-atlas.ts';

/** Four wheels, two doors with glass, a turned and nested mirror, nuts as instances: 9 nodes, 3 classes. */
function car(b: ModelBuilderApi): void {
  b.mat('paint').box(1.8, 1, 4.4, { y: 0.4 });
  b.mat('glass').box(1.5, 0.5, 2, { y: 1.4 });
  for (const [name, x, z] of [['fl', -0.8, -1.4], ['fr', 0.8, -1.4], ['rl', -0.8, 1.4], ['rr', 0.8, 1.4]] as const) {
    b.node(`wheel.${name}`, [x, 0.35, z], (w) => {
      w.mat('rubber').at({ rz: Math.PI / 2 }, (c) => c.cylinder(0.35, 0.2));
      w.mat('steel').instances(Array.from({ length: 5 }, (_, i) => ({ x: 0.1, y: Math.sin(i * 1.26) * 0.1, z: Math.cos(i * 1.26) * 0.1 })), (n) => n.box(0.02, 0.02, 0.02));
    });
  }
  for (const side of [-1, 1]) {
    b.node(side < 0 ? 'door.left' : 'door.right', [side * 0.9, 0.5, -0.6], (d) => {
      d.mat('paint').box(0.05, 0.8, 1.1, { z: 0.55 });
      d.mat('glass').box(0.03, 0.4, 1, { y: 0.8, z: 0.55 });
      d.at({ x: side * 0.1, y: 0.7, ry: 0.5 }, (m) => m.node(side < 0 ? 'mirror.left' : 'mirror.right', [0, 0, 0], (n) => n.mat('paint').box(0.1, 0.1, 0.2)));
    });
  }
  b.light([-0.6, 0.6, -2.2], { color: '#fff', intensity: 100, range: 30, when: 'night', direction: [0, 0, -1], angle: 0.5 }).light([0, 1.5, 0], { color: '#f80', intensity: 10, range: 4, when: 'always' });
  b.anchor('seat.driver', [-0.4, 0.5, 0]);
}
/** Front wall with a big colonnade. */
function hall(b: ModelBuilderApi): void {
  b.mat('limestone').box(40, 6, 1);
  b.mat('marble').instances(Array.from({ length: 400 }, (_, i) => ({ x: i * 0.1 - 20, z: -3 })), (c) => c.cylinder(0.1, 5, { segments: 32 }));
}

const meshesOf = (root: Object3D): Mesh[] => {
  const out: Mesh[] = [];
  root.traverse((o) => o instanceof Mesh && out.push(o));
  return out;
};
/** Sum of all triangle corners after moving them, a fingerprint that does not depend on the order. */
function spread(data: ModelData, cls: RenderClass, pose: (name: string) => Matrix4): number[] {
  const v = new Vector3(), m = new Matrix4(), out: number[] = [];
  const add = (mesh: { positions: Float32Array; indices: Uint32Array } | undefined, matrix: Matrix4): void => {
    mesh?.indices.forEach((i) => out.push(Number(v.fromArray(mesh.positions, i * 3).applyMatrix4(matrix).dot(new Vector3(1, 1.7, 2.3)).toFixed(3))));
  };
  for (const n of data.nodes) add(n.meshes[cls], pose(n.name));
  for (const s of data.instances) for (let i = 0; i < s.matrices.length; i += 16) add(s.node.meshes[cls], pose(s.node.parent!).clone().multiply(m.fromArray(s.matrices, i)));
  return out.sort((a, b) => a - b);
}
const lights = (): { service: LightService; live: Set<LightHandle & { night: boolean }> } => {
  const live = new Set<LightHandle & { night: boolean }>();
  return {
    live,
    service: {
      add: (l) => {
        const h = { position: new Vector3(...l.position), color: null as never, intensity: l.intensity, range: l.range, visible: true, night: l.when === 'night', direction: l.direction, remove: () => void live.delete(h) };
        live.add(h);
        return h;
      },
    },
  };
};

describe('mergeModel', () => {
  const data = buildModel(car);

  it('frozen: every vertex ends where the node tree puts it', () => {
    const { root } = new ModelSystem(() => undefined).instantiate('x', data);
    root.updateMatrixWorld(true);
    const { meshes, repeats } = mergeModel(data, false);
    expect(repeats).toHaveLength(0);
    for (const [cls, { data: mesh, bones }] of meshes) {
      expect(bones).toBeNull();
      const merged = spread({ ...data, nodes: [{ ...data.nodes[0]!, meshes: { [cls]: mesh } }], instances: [] }, cls, () => new Matrix4());
      const original = spread(data, cls, (name) => (name === 'root' ? root : root.getObjectByName(name)!).matrixWorld);
      expect(merged.length).toBe(original.length);
      merged.forEach((v, i) => expect(Math.abs(v - original[i]!)).toBeLessThan(0.003));
      for (let i = 0; i < mesh.normals.length; i += 3) expect(Math.hypot(mesh.normals[i]!, mesh.normals[i + 1]!, mesh.normals[i + 2]!)).toBeCloseTo(1, 3);
    }
  });

  it('a model of one node is passed on without a copy; big repeats stay instanced', () => {
    const plain = buildModel((b) => b.mat('steel').box(1, 1, 1));
    expect(mergeModel(plain, true).meshes.get('solid')!.data.positions).not.toBeUndefined();
    expect(mergeModel(plain, false).meshes.get('solid')!.data).toBe(plain.nodes[0]!.meshes.solid);
    expect(mergeModel(buildModel(hall), false).repeats).toHaveLength(1);
  });
});

describe('ModelSystem', () => {
  it('a car with 9 nodes costs one draw call per class, and its parts move', () => {
    const models = new ModelSystem(() => undefined), data = buildModel(car), scene = new Scene();
    const c = models.instantiate('car', data);
    expect(data.nodes.length).toBe(9);
    expect(meshesOf(c.root)).toHaveLength(3);
    scene.add(c.root);
    c.root.position.set(20000, 30, -15000);
    c.root.rotation.y = 1;
    c.node('door.left')!.rotation.y = 0.9;
    c.node('mirror.left')!.rotation.y += 0.4;
    c.node('wheel.fr')!.rotation.x = 2;
    scene.updateMatrixWorld();
    const paint = meshesOf(c.root).find((m) => m.geometry.getAttribute('skinIndex') && m.userData.paint && m.castShadow) as SkinnedMesh;
    paint.skeleton.update();
    const bone = new Matrix4(), expected = new Matrix4(), inverse = c.root.matrixWorld.clone().invert();
    ['root', ...data.nodes.slice(1).map((n) => n.name)].forEach((name, i) => {
      expected.multiplyMatrices(inverse, c.node(name)!.matrixWorld);
      bone.fromArray(paint.skeleton.boneMatrices as Float32Array, i * 16);
      bone.elements.forEach((v, k) => expect(v, name).toBeCloseTo(expected.elements[k]!, 4));
    });
    // Unchanged pose: nothing is sent to the GPU again.
    const before = paint.skeleton.boneTexture!.version;
    paint.skeleton.update();
    expect(paint.skeleton.boneTexture!.version).toBe(before);
    c.node('door.right')!.visible = false;
    paint.skeleton.update();
    expect(paint.skeleton.boneTexture!.version).toBe(before + 1);
    // Every vertex belongs to one existing node.
    for (const m of meshesOf(c.root)) {
      const index = m.geometry.getAttribute('skinIndex'), weight = m.geometry.getAttribute('skinWeight');
      for (let i = 0; i < index.count; i++) {
        expect(index.getX(i)).toBeLessThan(9);
        expect(weight.getX(i)).toBe(1);
      }
    }
    expect(c.anchor('seat.driver')?.position[0]).toBeCloseTo(-0.4);
  });

  it('shares geometry by key, keeps it for a while and frees it at the end', () => {
    const models = new ModelSystem(() => undefined), make = vi.fn(() => buildModel(car));
    const a = models.instantiate('car', make), b = models.instantiate('car', make);
    expect(make).toHaveBeenCalledOnce();
    const geometry = meshesOf(a.root)[0]!.geometry, freed = vi.fn();
    expect(meshesOf(b.root)[0]!.geometry).toBe(geometry);
    geometry.addEventListener('dispose', freed);
    a.setPaint('#00ff00');
    expect(meshesOf(a.root)[0]!.userData.paint[0].g).toBeCloseTo(1);
    expect(meshesOf(b.root)[0]!.userData.paint[0].g).toBeLessThan(0.1);
    const parent = new Group().add(a.root, b.root), forgotten = vi.fn();
    meshesOf(a.root).forEach((m) => m.addEventListener('dispose', forgotten));
    a.dispose();
    a.dispose();
    expect(forgotten).toHaveBeenCalledTimes(3);
    b.dispose();
    expect(parent.children).toHaveLength(0);
    expect(models.stats).toMatchObject({ assets: 1, idle: 1, instances: 0 });
    models.instantiate('car', make);
    expect(make).toHaveBeenCalledOnce();
    models.dispose();
    expect(freed).toHaveBeenCalledOnce();
    expect(models.stats).toMatchObject({ assets: 0, instances: 0, sets: 0 });
  });

  it('drops idle geometry, oldest first, when there is too much of it', () => {
    const models = new ModelSystem(() => undefined), n = 700000;
    const big = (): ModelData => {
      const d = buildModel((b) => b.mat('steel').box(1, 1, 1)), m = d.nodes[0]!.meshes.solid!;
      d.nodes[0]!.meshes.solid = { ...m, positions: new Float32Array(n * 3), normals: new Float32Array(n * 3), uvs: new Float32Array(n * 2), colors: new Uint8Array(n * 4), materials: new Float32Array(n) };
      return d;
    };
    for (const key of ['a', 'b', 'c']) models.instantiate(key, big).dispose();
    expect(models.stats.assets).toBe(2);
    expect(models.stats.megabytes).toBeLessThan(64);
    const again = vi.fn(big);
    models.instantiate('c', again);
    expect(again).not.toHaveBeenCalled();
    models.instantiate('a', again);
    expect(again).toHaveBeenCalledOnce();
    models.dispose();
  });

  it('draws copies with one call per class, frozen once they are in the scene', () => {
    const { service, live } = lights(), models = new ModelSystem(() => service), scene = new Scene();
    const matrices = new Float32Array(16 * 50), m = new Matrix4();
    for (let i = 0; i < 50; i++) m.makeTranslation(i * 6, 0, 0).toArray(matrices, i * 16);
    const set = models.instanced('car', () => buildModel(car), matrices, { colors: Array.from({ length: 50 }, (_, i) => (i % 2 ? '#ff0000' : '#0000ff')) });
    const meshes = meshesOf(set.root) as InstancedMesh[];
    expect(meshes).toHaveLength(3);
    expect(meshes.every((x) => x.isInstancedMesh && x.count === 50 && !x.matrixAutoUpdate)).toBe(true);
    const painted = meshes.filter((x) => x.instanceColor);
    expect(painted).toHaveLength(1);
    expect(painted[0]!.instanceColor!.getX(1)).toBe(1);
    set.root.position.set(0, 10, 512);
    models.update();
    expect(set.root.matrixAutoUpdate).toBe(true);
    expect(live.size).toBe(0);
    scene.add(set.root);
    models.update();
    expect(set.root.matrixAutoUpdate).toBe(false);
    expect(live.size).toBe(100);
    expect([...live].at(-1)!.position.toArray()).toEqual([294, 11.5, 512]);

    const columns = models.instanced('hall', () => buildModel(hall), matrices.slice(0, 32));
    expect((meshesOf(columns.root) as InstancedMesh[]).map((x) => x.count).sort((a, b) => a - b)).toEqual([2, 800]);
    set.dispose();
    expect(live.size).toBe(0);
    expect(scene.children).toHaveLength(0);
    models.dispose();
    expect(models.stats.sets).toBe(0);
  });

  it('lights follow a moving model, turn with it and can be switched off', () => {
    const { service, live } = lights(), models = new ModelSystem(() => service), scene = new Scene();
    const c = models.instantiate('car', () => buildModel(car));
    models.update();
    expect(live.size).toBe(0);
    scene.add(c.root);
    models.update();
    expect(live.size).toBe(2);
    c.root.position.set(100, 0, 0);
    c.root.rotation.y = Math.PI / 2;
    models.update();
    expect(live.size).toBe(2);
    const spot = [...live].find((l) => l.night) as unknown as { direction: number[]; position: Vector3; visible: boolean };
    // Front is -Z; a quarter turn to the left looks to -X.
    expect(spot.direction[0]).toBeCloseTo(-1);
    expect(spot.position.x).toBeCloseTo(97.8);
    c.setLights!(false);
    models.update();
    expect([...live].every((l) => !l.visible)).toBe(true);
    c.dispose();
    expect(live.size).toBe(0);
  });
});

describe('packRows', () => {
  it('places pictures without overlap inside the width', () => {
    const sizes = Array.from({ length: 40 }, (_, i) => ({ w: 64 + ((i * 97) % 900), h: i % 3 ? 128 : 64 }));
    const { places, height } = packRows(sizes);
    places.forEach((a, i) => {
      expect([a.w, a.h]).toEqual([sizes[i]!.w, sizes[i]!.h]);
      expect(a.x + a.w).toBeLessThanOrEqual(1024);
      expect(a.y + a.h).toBeLessThanOrEqual(height);
      places.slice(i + 1).forEach((b) => expect(a.x + a.w <= b.x || b.x + b.w <= a.x || a.y + a.h <= b.y || b.y + b.h <= a.y).toBe(true));
    });
  });
});
