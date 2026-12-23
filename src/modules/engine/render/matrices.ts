import type { Object3D } from 'three/webgpu';

/**
 * Updates world matrices once per frame for all passes (three.js would repeat it for the picture and for every shadow cascade).
 * A group in the first two levels under the scene with `matrixWorldAutoUpdate = false` is skipped with everything below it:
 * that is how streamed, static tiles cost nothing here.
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
