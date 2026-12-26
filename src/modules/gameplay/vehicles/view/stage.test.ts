import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { InstancedMesh, SkinnedMesh, Vector3, type Mesh, type Object3D } from 'three/webgpu';
import type { VehicleActor } from '../actor.ts';
import { openYard, type TestYard } from '../yard.ts';
import { carMaterial } from './car-materials.ts';

const bodyOf = (a: VehicleActor): SkinnedMesh => drawn(a.model.root).find((m) => m.name !== 'lamps' && m.material !== carMaterial('glass')) as SkinnedMesh;
const points = (m: Mesh): Float32Array => (m.geometry.getAttribute('position').array as Float32Array).slice();
const difference = (a: Float32Array, b: Float32Array): number => a.reduce((most, x, i) => Math.max(most, Math.abs(x - b[i]!)), 0);

let yard: TestYard, v: VehicleActor;
beforeEach(async () => {
  yard = await openYard({ pictures: true });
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
    expect(meshes.length).toBeGreaterThan(1);
    // Contact shadow included.
    expect(meshes.length).toBeLessThanOrEqual(7);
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
    // The car and, once near enough, its contact shadow: nothing else.
    expect(far).toHaveLength(1);
    for (const m of far) expect((m as InstancedMesh).count ?? 1).toBe(1);
    yard.camera.position.set(0, 2, 5000);
    yard.run(0.2);
    expect(yard.stage!.counts).toEqual([0, 0, 0, 1]);
    expect(drawn(yard.scene).filter((m) => (m as InstancedMesh).count !== 0)).toHaveLength(0);
  });

  it('a blow bends this copy only, and repair takes it back', async () => {
    const twin = await yard.vehicles.spawn('sedan', { position: [6, 0, 0], yaw: 0, mode: 'parked' });
    yard.run(0.1);
    const before = points(bodyOf(v)), other = points(bodyOf(twin));
    yard.stage!.dent(v, { at: { x: 0.4, y: 0.6, z: -2.2 }, way: { x: 0, y: 0, z: 1 }, force: 12 });
    const deep = difference(before, points(bodyOf(v)));
    expect(deep).toBeGreaterThan(0.05);
    expect(deep).toBeLessThan(0.35);
    expect(difference(other, points(bodyOf(twin)))).toBe(0);
    v.repair();
    yard.run(0.1);
    expect(difference(before, points(bodyOf(v)))).toBe(0);
  });

  it('a hard blow at the side tears the door off, which then lies in the street', () => {
    const count = (): number => yard.scene.children.length;
    yard.run(0.1);
    const n = count();
    yard.stage!.dent(v, { at: { x: -0.9, y: 0.6, z: -0.2 }, way: { x: 1, y: 0, z: 0 }, force: 16 });
    expect(v.doors.isGone('door.fl')).toBe(true);
    expect(v.model.node('door.fl')!.visible).toBe(false);
    yard.run(1.5);
    expect(count()).toBe(n + 1);
    // Gone after half a minute.
    yard.run(32, undefined, 20);
    expect(count()).toBe(n);
  });

  it('the pane of a door is no door', async () => {
    expect([...v.doors.parts].sort()).toEqual(['bonnet', 'door.fl', 'door.fr']);
    v.doors.set('door.fl', 1);
    yard.run(0.6);
    expect(Math.abs(v.model.node('door.fl')!.rotation.y)).toBeGreaterThan(0.9);
    expect(v.model.node('door.fl/glass')!.rotation.y).toBe(0);
  });

  it('an explosion leaves a black wreck without glass and lamps', () => {
    v.lights = 'high';
    yard.run(0.1);
    v.explode();
    yard.run(1);
    const glass = v.model.node('glass.front');
    expect(glass?.visible).toBe(false);
    const lamps = drawn(v.model.root).find((m) => m.name === 'lamps')!, [a, b] = lamps.userData.lamps;
    expect(a.length() + b.length()).toBe(0);
    v.repair();
    yard.run(0.1);
    expect(glass?.visible).toBe(true);
    expect(a.x).toBeGreaterThan(0);
  });

  it('the headlamp of a motorcycle turns with the handlebar', async () => {
    const moto = await yard.vehicles.spawn('moto', { position: [5, 0, 0], yaw: 0 });
    yard.run(0.2);
    const lamps = (): Mesh => drawn(moto.model.root).find((m) => m.name === 'lamps')!, straight = points(lamps());
    const middle = (p: Float32Array): number => p.reduce((n, x, i) => (i % 3 ? n : n + x), 0) / (p.length / 3);
    expect(middle(straight)).toBeCloseTo(0, 2);
    yard.vehicles.enter(yard.person('npc'), moto, 'driver');
    moto.controls.steer = 1;
    yard.run(1);
    // To the right.
    expect(middle(points(lamps()))).toBeGreaterThan(0.03);
  });

  it('gives everything back', () => {
    yard.vehicles.despawn(v);
    yard.run(0.1);
    expect(drawn(yard.scene)).toHaveLength(0);
  });
});
