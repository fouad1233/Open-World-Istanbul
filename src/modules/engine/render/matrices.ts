import type { Object3D } from 'three/webgpu';

/**
 * World matrices, once per frame. three.js visits every object of the scene for this, moving or not. Here a group in the first two
 * levels under the scene with `matrixWorldAutoUpdate = false` is skipped with everything below it: streamed, static tiles cost nothing.
 */
export function updateMatrices(root: Object3D, depth = 0, force = false): void {
  if (depth === 2) {
    if (root.matrixWorldAutoUpdate) root.updateMatrixWorld(force);
    return;
  }
  if (root.matrixAutoUpdate) root.updateMatrix();
  if (root.matrixWorldNeedsUpdate || force) {
    if (root.parent) root.matrixWorld.multiplyMatrices(root.parent.matrixWorld, root.matrix);
    else root.matrixWorld.copy(root.matrix);
    root.matrixWorldNeedsUpdate = false;
    force = true;
  }
  const { children } = root;
  for (let i = 0; i < children.length; i++) {
    const child = children[i]!;
    if (child.matrixWorldAutoUpdate) updateMatrices(child, depth + 1, force);
  }
}
