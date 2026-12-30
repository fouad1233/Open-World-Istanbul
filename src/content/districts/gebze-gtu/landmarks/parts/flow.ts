/** Shallow water that runs over stones. Browser only: loaded by `live`, never by a builder. */
import { BufferAttribute, BufferGeometry, Mesh, MeshStandardNodeMaterial, type Object3D } from 'three/webgpu';
import { abs, attribute, cross, dFdx, dFdy, dot, float, mix, mx_noise_float, normalize, normalView, positionView, sign, smoothstep, uv, vec2, vec3 } from 'three/tsl';
import { globals } from '@kit/render/index.ts';

/** Metres per second. */
const SPEED = 1.5;
let shared: MeshStandardNodeMaterial | null = null, users = 0;

/** u = metres from the middle, v = metres down the stream, `wild` 0 smooth .. 1 white water. */
function material(): MeshStandardNodeMaterial {
  const m = new MeshStandardNodeMaterial({ metalness: 0, transparent: true }), p = uv(), t = globals.time, wild = attribute('wild', 'float');
  // Long ripples that run ahead of short ones: nothing repeats before the eyes.
  const near = vec2(p.x.mul(1.5), p.y.mul(0.8).sub(t.mul(SPEED * 0.8))), fine = vec2(p.x.mul(4.1).add(3), p.y.mul(2.3).sub(t.mul(SPEED * 2.3)));
  const a = mx_noise_float(vec3(near, t.mul(0.35))), c = mx_noise_float(vec3(fine, t.mul(0.7))), h = a.mul(0.65).add(c.mul(0.35));
  const dx = dFdx(positionView), dy = dFdy(positionView), n = normalView, r1 = cross(dy, n), r2 = cross(n, dx), det = dot(dx, r1), high = h.mul(mix(float(0.05), float(0.2), wild));
  m.normalNode = normalize(n.mul(abs(det)).sub(r1.mul(dFdx(high)).add(r2.mul(dFdy(high))).mul(sign(det))));
  // White where the water is wild, in threads along the flow; a little everywhere.
  const threads = mx_noise_float(vec3(p.x.mul(3.2), p.y.mul(0.55).sub(t.mul(SPEED * 0.55)), t.mul(0.5))).mul(0.6).add(c.mul(0.5)), foam = smoothstep(mix(float(0.62), float(-0.34), wild), mix(float(0.85), float(0.24), wild), threads);
  m.colorNode = mix(vec3(0.05, 0.062, 0.05), vec3(0.78, 0.82, 0.82), foam);
  m.roughnessNode = mix(float(0.09), float(0.75), foam);
  m.opacityNode = mix(float(0.72), float(0.96), foam);
  return m;
}

/** A cross-section of the water: left and right edge in the frame of `parent`, metres down the stream, how white it is. */
export interface Reach { left: readonly [number, number, number]; right: readonly [number, number, number]; s: number; wild: number }

/** Lays the moving surface just above the still one of the model, as a child of `parent`. Returns what takes it away again. */
export function flow(parent: Object3D, reaches: readonly Reach[]): () => void {
  const n = reaches.length, at = new Float32Array(n * 6), up = new Float32Array(n * 6), uvs = new Float32Array(n * 4), wild = new Float32Array(n * 2), index: number[] = [];
  reaches.forEach((r, i) => {
    const half = Math.hypot(r.right[0] - r.left[0], r.right[2] - r.left[2]) / 2;
    at.set([...r.left, ...r.right], i * 6);
    at[i * 6 + 1]! += 0.02;
    at[i * 6 + 4]! += 0.02;
    up.set([0, 1, 0, 0, 1, 0], i * 6);
    uvs.set([-half, r.s, half, r.s], i * 4);
    wild.fill(r.wild, i * 2, i * 2 + 2);
    if (i) index.push(i * 2 - 2, i * 2 - 1, i * 2 + 1, i * 2 - 2, i * 2 + 1, i * 2);
  });
  const g = new BufferGeometry();
  for (const [name, data, size] of [['position', at, 3], ['normal', up, 3], ['uv', uvs, 2], ['wild', wild, 1]] as const) g.setAttribute(name, new BufferAttribute(data, size));
  g.setIndex(index);
  shared ??= material();
  users++;
  const mesh = new Mesh(g, shared);
  mesh.name = 'running water';
  mesh.receiveShadow = true;
  parent.add(mesh);
  return () => {
    mesh.removeFromParent();
    g.dispose();
    if (--users) return;
    shared?.dispose();
    shared = null;
  };
}
