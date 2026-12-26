import { expect, it, vi } from 'vitest';
import { Group, Matrix4, Object3D } from 'three/webgpu';
import { updateMatrices } from './matrices.ts';

it('makes new matrices only for what has moved, and for everything below it', () => {
  const scene = new Group(), tile = new Group(), house = new Object3D(), door = new Object3D(), other = new Object3D();
  scene.add(tile, other);
  tile.add(house);
  house.add(door);
  house.rotation.y = 0.7;
  door.position.x = 2;
  updateMatrices(scene);
  const made = vi.spyOn(Object3D.prototype, 'updateMatrix');
  updateMatrices(scene);
  expect(made).toHaveBeenCalledTimes(0);
  house.position.z = 5;
  updateMatrices(scene);
  expect(made).toHaveBeenCalledTimes(1);
  const wanted = new Matrix4().makeRotationY(0.7).setPosition(0, 0, 5).multiply(new Matrix4().makeTranslation(2, 0, 0));
  door.matrixWorld.elements.forEach((v, i) => expect(v).toBeCloseTo(wanted.elements[i]!, 6));
  // A matrix written by hand is made anew, as three.js would do it.
  house.matrix.makeTranslation(9, 9, 9);
  updateMatrices(scene);
  expect(house.matrix.elements[14]).toBe(5);
  made.mockRestore();
});
