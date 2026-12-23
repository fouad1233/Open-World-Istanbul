import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { InstancedMesh, SkinnedMesh, Vector3, type Mesh, type Object3D } from 'three/webgpu';
import type { VehicleActor } from '../actor.ts';
import { openYard, type TestYard } from '../yard.ts';

let yard: TestYard, v: VehicleActor;
beforeEach(async () => {
  yard = await openYard(undefined, true);
  yard.camera.position.set(-3, 1.5, -5);
  v = await yard.vehicles.spawn('sedan', { position: [0, 0, 0], yaw: 0 });
  yard.run(0.5);
});
afterEach(() => yard.kernel.dispose());

const drawn = (root: Object3D): Mesh[] => {
  const out: Mesh[] = [];
  root.traverseVisible((o) => (o as Mesh).isMesh && out.push(o as Mesh));
  return out;
};

describe('stage', () => {
  it('draws a near vehicle where it stands', () => {
    yard.scene.updateMatrixWorld();
    expect(yard.stage!.counts).toEqual([1, 0, 0, 0]);
    const meshes = drawn(yard.scene);
    console.log(meshes.map((m) => `${m.name} ${m.type} frustum ${m.frustumCulled} count ${m.geometry.getAttribute('position')?.count} world ${new Vector3().setFromMatrixPosition(m.matrixWorld).toArray()} auto ${m.matrixAutoUpdate}`));
    expect(meshes.length).toBeGreaterThan(1);
    expect(meshes.length).toBeLessThanOrEqual(6);
    expect(meshes.some((m) => m instanceof SkinnedMesh)).toBe(true);
    for (const m of meshes) expect(new Vector3().setFromMatrixPosition(m.matrixWorld).length()).toBeLessThan(0.1);
  });

  it('changes to instanced copies further away', async () => {
    yard.camera.position.set(0, 2, 100);
    yard.run(0.2);
    await new Promise((r) => setTimeout(r, 50));
    yard.run(0.2);
    expect(yard.stage!.counts).toEqual([0, 1, 0, 0]);
    const far = drawn(yard.scene);
    expect(far.length).toBeGreaterThan(0);
    for (const m of far) expect((m as InstancedMesh).count ?? 1).toBe(1);
    yard.camera.position.set(0, 2, 5000);
    yard.run(0.2);
    expect(yard.stage!.counts).toEqual([0, 0, 0, 1]);
    expect(drawn(yard.scene).filter((m) => (m as InstancedMesh).count !== 0)).toHaveLength(0);
  });
});
