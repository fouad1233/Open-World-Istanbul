import type { Node } from 'three/webgpu';
import { Fn, If } from 'three/tsl';

/**
 * `yes()` where `condition` holds, else `no`: a real branch, so the card does not calculate what is not seen. three.js puts what two places share
 * in front of the branch by itself. Traps: `dFdx`, `fwidth` and plain texture reads need all four pixels of a square, so slopes are taken
 * outside and handed in; and the result must already look like `no` where the branch closes, or the border shows.
 */
export function when<T extends 'float' | 'vec2' | 'vec3' | 'vec4'>(condition: Node<'bool'>, yes: () => Node<T>, no: Node<T>): Node<T> {
  return Fn(() => {
    const out = (no as unknown as { toVar(): Node<T> & { assign(n: Node<T>): void } }).toVar();
    If(condition, () => out.assign(yes()));
    return out as never;
  })() as unknown as Node<T>;
}
