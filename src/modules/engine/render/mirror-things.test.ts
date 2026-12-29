import { BoxGeometry, DirectionalLight, Group, Mesh, MeshBasicNodeMaterial, PerspectiveCamera, PointLight, Scene, Vector3, type Object3D } from 'three/webgpu';
import { expect, it } from 'vitest';
import { MIRROR_LAYER, MirrorThings } from './mirror-things.ts';

const mirrored = (o: Object3D): boolean => (o.layers.mask & (1 << MIRROR_LAYER)) !== 0;
const box = (name: string, x: number, size = 4): Mesh => {
  const mesh = new Mesh(new BoxGeometry(size, size, size), new MeshBasicNodeMaterial());
  mesh.name = name;
  mesh.position.set(x, 3, -20);
  return mesh;
};

function look(...things: Object3D[]): MirrorThings {
  const scene = new Scene(), camera = new PerspectiveCamera(60, 16 / 9, 0.1, 1000), chosen = new MirrorThings();
  scene.add(...things);
  scene.updateMatrixWorld(true);
  camera.updateMatrixWorld(true);
  chosen.choose(scene, camera, new Vector3(), 300, false);
  return chosen;
}

it('the sun shines in the mirror although its disc is left out', () => {
  const sun = new DirectionalLight(), disc = box('sun', 0), house = box('buildings', 5);
  sun.name = 'sun';
  expect(look(sun, disc, house).count).toBe(1);
  expect([sun, disc, house].map(mirrored)).toEqual([true, false, true]);
});

it('what the mirror leaves out stays out with everything below it, and so do things too small to be seen', () => {
  const litter = new Group(), bottle = box('bottle', 1), lamp = new PointLight(), speck = box('speck', 3, 0.02);
  litter.name = 'litter';
  litter.add(bottle);
  expect(look(litter, lamp, speck).count).toBe(0);
  expect([bottle, lamp, speck].map(mirrored)).toEqual([false, true, false]);
});
