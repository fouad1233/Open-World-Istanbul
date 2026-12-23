/** Doors that swing about a slanted axis: scissor, butterfly and dihedral doors. */
import type { ModelBuilderApi, Vec3 } from '@contracts';

type Node = (this: ModelBuilderApi, name: string, pivot: Vec3, fn: (b: ModelBuilderApi) => void) => ModelBuilderApi;

/**
 * Runs `draw` and hangs the front doors it makes on a tilted parent node, so that the usual `rotation.y` of the game turns them about `axis`
 * (unit vector for the right door: up = ordinary door, -X = straight up). `shift` moves the hinge from the place the kit chose.
 */
export function slantedDoors(b: ModelBuilderApi, axis: Vec3, shift: Vec3, draw: () => void): void {
  const plain = b.node as unknown as Node, rz = -Math.asin(axis[0]), rx = Math.atan2(axis[2], axis[1]), [dx, dy, dz] = shift;
  const slanted: Node = function (name, pivot, fn) {
    if (!/^door\.f[lr]$/.test(name)) return plain.call(this, name, pivot, fn);
    // The door sits a hair beside its parent: the game reads the side from the sign of x.
    return this.at({ x: pivot[0] + dx, y: pivot[1] + dy, z: pivot[2] + dz, rx, rz }, (at) => void plain.call(at, `hinge.${name.slice(5)}`, [0, 0, 0], (h) => void plain.call(h, name, [0.0005, 0, 0], (door) => {
      door.at({ rz: -rz }, (c) => c.at({ rx: -rx }, (d) => d.at(-dx, -dy, -dz, fn)));
    })));
  };
  b.node = slanted as unknown as typeof b.node;
  try {
    draw();
  } finally {
    b.node = plain as unknown as typeof b.node;
  }
}
