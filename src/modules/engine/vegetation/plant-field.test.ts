import { type InstancedBufferGeometry, type Mesh, PerspectiveCamera, Texture } from 'three/webgpu';
import { expect, it } from 'vitest';
import { SHAPES } from '@kit/plants/index.ts';
import { toBlocks } from './instance.ts';
import { PlantField } from './plant-field.ts';
import { PlantScene } from './plant-nodes.ts';
import { PlantPool } from './plant-pool.ts';
import { ROW } from './shapes.ts';
import { ViewCone } from './view-cone.ts';

it('no tree leaves its place while the camera crosses from one tile to the next', () => {
  const pool = new PlantPool(1), scene = new PlantScene(new Uint32Array(ROW * 4), new Float32Array(SHAPES.length * 2).fill(6));
  const field = new PlantField(scene, pool, { color: new Texture(), normal: new Texture(), cell: [40, 60], dispose() {} }, { data: new Float32Array(), bounds: new Float32Array(), count: 0, tiles: new Int16Array() });
  const tree = { x: 260, y: 0, z: 236, shape: 0, yaw: 0, scale: 1, rank: 0.1 };
  pool.show(pool.add(toBlocks([tree], [1], () => 10, 0, 0)), true);
  pool.arrive(0, 450);
  const camera = new PerspectiveCamera(60, 1.6, 0.1, 1000), cone = new ViewCone(), near = field.root.getObjectByName('plants-near') as Mesh<InstancedBufferGeometry>;
  let lists = 0;
  for (let step = 0; step < 100; step++) {
    // A walker: 5 cm in every picture, over the line at 256 m in both directions.
    camera.position.set(253.5 + step * 0.05, 1.7, 258.5 - step * 0.05);
    camera.updateMatrixWorld();
    if (!step || cone.moved(camera)) {
      cone.set(camera);
      field.list(cone, 90);
      lists++;
    }
    field.look(camera, 600);
    const { position } = field.root, [x, , z] = near.geometry.getAttribute('plant').array, eye = scene.eye.value;
    expect(near.visible).toBe(true);
    expect([position.x + x!, position.z + z!]).toEqual([tree.x, tree.z]);
    expect([scene.anchor.value.x, scene.anchor.value.z]).toEqual([position.x, position.z]);
    expect(Math.hypot(position.x + eye.x - camera.position.x, position.z + eye.z - camera.position.z)).toBeLessThan(1e-6);
  }
  expect(lists).toBeLessThan(15);
});
