/** What a model means besides its looks: moving parts, copies, collision, lights, names, and the finished data. */
import type { ColliderShape, ModelBuilderApi, ModelData, ModelInstances, ModelLight, ModelNode, ModelSign, Vec3 } from '@contracts';
import { ModelError } from './errors.ts';
import { moveCollider, rotate, yawOf } from './helpers.ts';
import { compose, decompose, identity, multiply, point, toMatrix4, type Mat } from './matrix.ts';
import type { NodeDraft } from './buffers.ts';
import type { Pen } from './pen.ts';

export type Placement = Parameters<ModelBuilderApi['instances']>[0][number];
type SignOptions = NonNullable<Parameters<ModelBuilderApi['sign']>[3]>;

/** Runs `fn` with another node and frame, then puts everything back. */
function elsewhere(p: Pen, node: NodeDraft, toRoot: Mat, m: Mat, fn: () => void): void {
  const saved = [p.node, p.toRoot, p.m] as const;
  p.setNode(node);
  p.toRoot = toRoot;
  p.setMatrix(m);
  p.withState(fn);
  p.setNode(saved[0]);
  p.toRoot = saved[1];
  p.setMatrix(saved[2]);
}

export function node(p: Pen, name: string, pivot: Vec3, fn: () => void): void {
  if (p.nodes.some((n) => n.name === name)) throw new ModelError(`a node "${name}" exists already; in a loop add the number to the name`);
  const { rotation, scale } = decompose(p.m);
  const at = point(p.m, pivot[0], pivot[1], pivot[2]);
  const draft = p.createNode(name, p.node.name, at, rotation);
  elsewhere(p, draft, multiply(p.toRoot, compose(at, rotation, [1, 1, 1])), compose([0, 0, 0], [0, 0, 0], scale), fn);
}

export function instances(p: Pen, placements: readonly Placement[], fn: () => void): void {
  if (placements.length === 0) return;
  const local = (t: Placement): Mat => compose([t.x, t.y ?? 0, t.z], [0, t.ry ?? 0, 0], [t.s ?? 1, t.s ?? 1, t.s ?? 1]);
  // A handful of copies, or a skyline model: plain geometry is cheaper than another draw call.
  if (placements.length < 4 || p.lod === 2 || p.capture) {
    for (const t of placements) p.inside(local(t), fn);
    return;
  }
  const marks = [p.colliders.length, p.lights.length, p.anchors.length, p.signs.length] as const;
  const part: NodeDraft = { name: `${p.node.name}#${p.groups.length}`, parent: p.node.name, position: [0, 0, 0], rotation: [0, 0, 0], meshes: new Map() };
  elsewhere(p, part, identity(), identity(), fn);
  const colliders = p.colliders.splice(marks[0]), lights = p.lights.splice(marks[1]), anchors = p.anchors.splice(marks[2]), signs = p.signs.splice(marks[3]);
  const matrices: number[] = [];
  for (const t of placements) {
    const k = multiply(p.m, local(t));
    matrices.push(...toMatrix4(k));
    const root = multiply(p.toRoot, k);
    for (const c of colliders) p.colliders.push(moveCollider(c, root));
    for (const l of lights) p.lights.push({ ...l, position: point(root, ...l.position), direction: l.direction && rotate(root, l.direction) });
    for (const a of anchors) p.anchors.push({ name: a.name, position: point(root, ...a.position), yaw: a.yaw + yawOf(root) });
    for (const g of signs) p.signs.push({ ...g, corners: g.corners.map((c) => point(root, ...c)) as ModelSign['corners'] });
  }
  p.groups.push({ node: part, matrices });
}

/** The triangles drawn inside `fn` also become a collision mesh. */
export function solid(p: Pen, fn: () => void): void {
  if (p.capture) {
    fn();
    return;
  }
  const corners = (p.capture = [] as number[]);
  try {
    fn();
  } finally {
    p.capture = null;
  }
  if (corners.length) p.colliders.push({ shape: 'mesh', positions: Float32Array.from(corners), indices: Uint32Array.from({ length: corners.length / 3 }, (_, i) => i) });
}

export function sign(p: Pen, text: string, w: number, h: number, opts: SignOptions = {}): void {
  p.need('w', w, 'h', h);
  if (p.lod === 2) return;
  p.placed(opts, () => {
    const root = multiply(p.toRoot, p.m);
    p.signs.push({
      text,
      corners: [point(root, w / 2, 0, 0), point(root, -w / 2, 0, 0), point(root, -w / 2, h, 0), point(root, w / 2, h, 0)],
      background: opts.background ?? '#1d3b6b', color: opts.color ?? '#ffffff', font: opts.font ?? 'sans', glow: opts.glow ?? 0.4,
    });
  });
}

export function light(p: Pen, at: Vec3, opts: Partial<Omit<ModelLight, 'position'>>): void {
  const root = multiply(p.toRoot, p.m);
  p.lights.push({
    color: '#ffd9a0', intensity: 60, range: 12, when: 'night', ...opts,
    position: point(root, ...at), direction: opts.direction && rotate(root, opts.direction),
  });
}

export function anchor(p: Pen, name: string, at: Vec3, yaw = 0): void {
  const root = multiply(p.toRoot, p.m);
  p.anchors.push({ name, position: point(root, ...at), yaw: yaw + yawOf(root) });
}

export function collide(p: Pen, shape: ColliderShape): void {
  p.colliders.push(moveCollider(shape, multiply(p.toRoot, p.m)));
}

export function finish(p: Pen): ModelData {
  const freeze = (n: NodeDraft): ModelNode => ({
    name: n.name, parent: n.parent, position: n.position, rotation: n.rotation,
    meshes: Object.fromEntries([...n.meshes].filter(([, buf]) => buf.indexCount > 0).map(([cls, buf]) => [cls, buf.toData()])),
  });
  const box = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity];
  let triangles = 0;
  const grow = (n: NodeDraft, m: Mat): void => {
    for (const buf of n.meshes.values()) {
      triangles += buf.indexCount / 3;
      const q = buf.positions;
      for (let i = 0; i < buf.vertexCount * 3; i += 3) {
        for (let k = 0; k < 3; k++) {
          const v = m[k]! * q[i]! + m[3 + k]! * q[i + 1]! + m[6 + k]! * q[i + 2]! + m[9 + k]!;
          if (v < box[k]!) box[k] = v;
          if (v > box[k + 3]!) box[k + 3] = v;
        }
      }
    }
  };
  const roots = new Map<string, Mat>();
  for (const n of p.nodes) {
    const m = multiply(n.parent === null ? identity() : roots.get(n.parent)!, compose(n.position, n.rotation, [1, 1, 1]));
    roots.set(n.name, m);
    grow(n, m);
  }
  const groups: ModelInstances[] = p.groups.map(({ node: part, matrices: q }) => {
    const parent = roots.get(part.parent!)!;
    for (let i = 0; i < q.length; i += 16) grow(part, multiply(parent, Float64Array.of(q[i]!, q[i + 1]!, q[i + 2]!, q[i + 4]!, q[i + 5]!, q[i + 6]!, q[i + 8]!, q[i + 9]!, q[i + 10]!, q[i + 12]!, q[i + 13]!, q[i + 14]!)));
    return { node: freeze(part), matrices: Float32Array.from(q) };
  });
  return {
    nodes: p.nodes.map(freeze), instances: groups, colliders: p.colliders, lights: p.lights, anchors: p.anchors, signs: p.signs,
    bounds: Number.isFinite(box[0]!) ? { min: [box[0]!, box[1]!, box[2]!], max: [box[3]!, box[4]!, box[5]!] } : { min: [0, 0, 0], max: [0, 0, 0] },
    triangles,
  };
}
