/** Bodies without vertex buffers: the shader looks up its corner, its person and its bones in the tables. */
import type { DataArrayTexture, DataTexture, MeshStandardNodeMaterial, Node } from 'three/webgpu';
import { attribute, float, Fn, If, int, interleavedGradientNoise, ivec2, mix, normalLocal, screenCoordinate, textureLoad, varying, vec2, vec3, vec4, vertexIndex } from 'three/tsl';
import { personMaterial } from '@kit/person/material.ts';
import { layout, SPAN } from './format.ts';
import type { Tables } from './tables.ts';

type F = Node<'float'>;
type I = Node<'int'>;
type U = Node<'uint'>;
type V2 = Node<'vec2'>;
type V3 = Node<'vec3'>;
type V4 = Node<'vec4'>;
type U4 = Node<'uvec4'>;
type Var<T> = T & { assign(v: unknown): void; addAssign(v: unknown): void };

const layered = (t: DataArrayTexture, x: I, y: I, layer: I): unknown => textureLoad(t, ivec2(x, y)).depth(layer);
const byte = (v: U, n: number): F => float(v.shiftRight(n * 8).bitAnd(255)) as F;
const wide = (v: U, high: boolean): F => float(high ? v.shiftRight(16) : v.bitAnd(65535)).div(65535).mul(SPAN * 2).sub(SPAN) as F;

/** `shadow`: drawn only into shadow maps; in the picture all its corners fall into one point. */
export function crowdMaterial(tables: Tables, shadow = false): MeshStandardNodeMaterial {
  // x = piece, y = line of the person, z = how much of the dither pattern: below zero the other half.
  const what = attribute<'vec3'>('piece', 'vec3') as unknown as V3, piece = int(what.x.add(0.5)) as I, person = int(what.y.add(0.5)) as I;
  const vertex = int((layered(tables.corners.texture, int(vertexIndex) as I, piece.mod(layout.pieces.height) as I, piece.div(layout.pieces.height) as I) as U4).x) as I;
  const { width, height } = layout.vertices, x = vertex.mod(width) as I, y = vertex.div(width).mod(height) as I, layer = vertex.div(width * height) as I;
  const v = layered(tables.vertices.texture, x, y, layer) as U4, skin = layered(tables.skin.texture, x, y, layer) as U4;
  const line = (n: number): V4 => textureLoad(tables.people, ivec2(int(n), person)) as unknown as V4;
  const turn = line(1);

  const place = Fn(() => {
    const where = line(0).toVar(), step = line(2).toVar(), yaw = turn.toVar();
    const p = vec4(wide(v.x, false), wide(v.x, true), wide(v.y, false), 1).toVar();
    const a = byte(v.y, 2).div(127.5).sub(1).toVar(), b = byte(v.y, 3).div(127.5).sub(1).toVar(), up = a.abs().add(b.abs()).oneMinus().toVar(), fold = up.negate().clamp();
    const n = vec3(a.sub(a.sign().mul(fold)), up, b.sub(b.sign().mul(fold))).normalize().toVar();
    // Rows of the mixed matrix. A second variable for the normal, changed inside `If`, would be lost by the node compiler.
    const mixed = [0, 1, 2].map(() => vec4(0).toVar() as Var<V4>) as [Var<V4>, Var<V4>, Var<V4>];
    const bones = skin.x.toVar(), weights = skin.y.toVar();
    for (let k = 0; k < 4; k++) {
      const w = byte(weights as unknown as U, k).div(255).toVar();
      If(w.greaterThan(0), () => {
        const first = int(byte(bones as unknown as U, k)).mul(3).toVar(), m = [0, 1, 2].map(() => vec4(0).toVar() as Var<V4>);
        If(step.x.lessThan(0), () => {
          const own = int(step.x.negate().sub(0.5));
          m.forEach((r, i) => r.assign(textureLoad(tables.live, ivec2(first.add(i), own))));
        }).Else(() => {
          const now = int(step.x.add(0.5)).toVar(), next = int(step.y.add(0.5)).toVar(), h = layout.rows.height;
          m.forEach((r, i) => {
            const row = (n: I): V4 => layered(tables.rows.texture, first.add(i) as I, n.mod(h) as I, n.div(h) as I) as V4;
            r.assign(mix(row(now as unknown as I), row(next as unknown as I), step.z));
          });
        });
        mixed.forEach((r, i) => r.addAssign(m[i]!.mul(w)));
      });
    }
    const spin = (q: V3): V3 => vec3(q.x.mul(yaw.y).add(q.z.mul(yaw.x)), q.y, q.z.mul(yaw.y).sub(q.x.mul(yaw.x))) as V3;
    const [a0, a1, a2] = mixed;
    (normalLocal as unknown as Var<V3>).assign(spin(vec3(a0.xyz.dot(n), a1.xyz.dot(n), a2.xyz.dot(n)).normalize().toVar() as V3));
    return spin(vec3(a0.dot(p), a1.dot(p), a2.dot(p)).mul(where.w).toVar() as V3).add(where.xyz);
  });

  const tone = vec4(byte(v.w, 0), byte(v.w, 1), byte(v.w, 2), byte(v.w, 3)).div(255) as V4;
  // sRGB is close enough to a square here; these are small things far away.
  const own = vec4(vec3(byte(v.z, 0), byte(v.z, 1), byte(v.z, 2)).div(255).pow(2.2), byte(v.z, 3).div(255)) as V4;
  const m = personMaterial({ row: turn.z as F, position: shadow ? (vec3(0) as V3) : (place() as unknown as V3), bind: { position: vec3(wide(v.x, false), wide(v.x, true), wide(v.y, false)) as V3, bone: byte(skin.x as unknown as U, 0) }, vertex: { tone, uv: vec2(wide(v.z, false), wide(v.z, true)) as V2, own } });
  m.name = shadow ? 'people-shadow' : 'people';
  if (shadow) {
    (m as unknown as { castShadowPositionNode: Node }).castShadowPositionNode = place() as unknown as Node;
    m.colorNode = vec3(0.1);
    m.normalNode = null;
    return m;
  }
  const share = varying(what.z) as F, noise = interleavedGradientNoise(screenCoordinate.xy) as F;
  m.maskNode = share.greaterThanEqual(0).and(noise.lessThan(share)).or(share.lessThan(0).and(noise.greaterThanEqual(share.negate()))) as Node<'bool'>;
  return m;
}
