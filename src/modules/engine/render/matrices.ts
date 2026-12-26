import { Object3D } from 'three/webgpu';

/** Place, turn and size from which the matrix of a thing was made last, or the matrix itself if somebody else makes it, and what it hung on. */
interface Placed extends Object3D { placed?: Float64Array; placedIn?: Object3D | null }

/**
 * World matrices, once per frame. three.js makes the matrices of every object of the scene anew for this, moving or not. Here only what has
 * another place than last time gets a new one, and a group in the first two levels under the scene with `matrixWorldAutoUpdate = false`
 * is skipped with everything below it.
 */
export function updateMatrices(root: Object3D, depth = 0, force = false): void {
  // Bones, cameras and skins have a way of their own.
  if (depth && root.updateMatrixWorld !== Object3D.prototype.updateMatrixWorld) return root.updateMatrixWorld(force);
  if (root.matrixAutoUpdate) {
    if (moved(root)) root.updateMatrix();
  } else if (written(root)) root.matrixWorldNeedsUpdate = true;
  // Hung on something else, or new in the scene: three.js does not say so.
  if ((root as Placed).placedIn !== root.parent) {
    (root as Placed).placedIn = root.parent;
    root.matrixWorldNeedsUpdate = true;
  }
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

function moved(o: Placed): boolean {
  const { position: p, quaternion: q, scale: s } = o;
  let k = o.placed;
  if (k) {
    // Somebody may have written the matrix itself since: its place then differs from ours.
    const { elements: e } = o.matrix;
    if (k[0] === p.x && k[1] === p.y && k[2] === p.z && k[3] === q.x && k[4] === q.y && k[5] === q.z && k[6] === q.w && k[7] === s.x && k[8] === s.y && k[9] === s.z
      && e[12] === p.x && e[13] === p.y && e[14] === p.z && e[0] === k[10]) return false;
  } else k = o.placed = new Float64Array(11);
  k[0] = p.x;
  k[1] = p.y;
  k[2] = p.z;
  k[3] = q.x;
  k[4] = q.y;
  k[5] = q.z;
  k[6] = q.w;
  k[7] = s.x;
  k[8] = s.y;
  k[9] = s.z;
  // First number of the matrix, as `compose` writes it.
  k[10] = (1 - (q.y * (q.y + q.y) + q.z * (q.z + q.z))) * s.x;
  return true;
}

/** A matrix written by hand, without a word to anybody. Every turn shows in at least two of the three numbers on the diagonal. */
function written(o: Placed): boolean {
  const { elements: e } = o.matrix, k = (o.placed ??= new Float64Array(11).fill(NaN));
  if (k[0] === e[12] && k[1] === e[13] && k[2] === e[14] && k[3] === e[0] && k[4] === e[5] && k[5] === e[10]) return false;
  k[0] = e[12]!;
  k[1] = e[13]!;
  k[2] = e[14]!;
  k[3] = e[0]!;
  k[4] = e[5]!;
  k[5] = e[10]!;
  return true;
}
