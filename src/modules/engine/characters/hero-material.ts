/** The player's body: ordinary vertex attributes, bones from the same texture as everybody close by. */
import { Vector3, Vector4, type DataArrayTexture, type MeshStandardNodeMaterial, type Node } from 'three/webgpu';
import { attribute, float, Fn, int, interleavedGradientNoise, ivec2, mat3, normalGeometry, normalLocal, positionGeometry, screenCoordinate, select, textureLoad, uniform, vec3, vec4 } from 'three/tsl';
import { hanging } from '@kit/person/detail.ts';
import type { HeroSkinTextures } from '@kit/person/hero-skin.ts';
import { personMaterial } from '@kit/person/material.ts';
import type { Tables } from './tables.ts';

type F = Node<'float'>;
type V3 = Node<'vec3'>;
type V4 = Node<'vec4'>;

export class HeroUniforms {
  /** Feet, relative to the root of the picture, and size. */
  readonly place = uniform(new Vector4(0, 0, 0, 1));
  /** Sine and cosine of yaw, palette row, line of the skeleton. */
  readonly turn = uniform(new Vector4(0, 1, 0, 0));
  /** How far left elbow, right elbow, left knee and right knee are bent, 0..1, and where they are in the bind pose with hanging arms. */
  readonly bend = uniform(new Vector4());
  readonly joints = [0, 1, 2, 3].map(() => uniform(new Vector3()));
  /** Fades in, 0..1. */
  readonly share = uniform(1);
  readonly scalp = uniform(0);
}

export function heroMaterial(tables: Tables, u: HeroUniforms, pictures: DataArrayTexture, skin: HeroSkinTextures): MeshStandardNodeMaterial {
  const bones = attribute('skinIndex', 'uvec4') as unknown as V4, weights = attribute('skinWeight', 'vec4') as unknown as V4, first = float(bones.x) as F;
  const place = Fn(() => {
    const rows = [0, 1, 2].map(() => vec4(0).toVar()), line = int(u.turn.w.add(0.5)).toVar();
    for (const k of ['x', 'y', 'z', 'w'] as const) {
      const at = int(bones[k]).mul(3).toVar();
      rows.forEach((r, i) => r.addAssign(textureLoad(tables.live, ivec2(at.add(i), line)).mul(weights[k])));
    }
    const p = vec4(positionGeometry, 1), n = normalGeometry, [a, b, c] = rows as unknown as [V4, V4, V4];
    const spin = mat3(vec3(u.turn.y, 0, u.turn.x.negate()), vec3(0, 1, 0), vec3(u.turn.x, 0, u.turn.y));
    (normalLocal as unknown as { assign(v: unknown): void }).assign(spin.mul(vec3(a.xyz.dot(n), b.xyz.dot(n), c.xyz.dot(n)).normalize()));
    return spin.mul(vec3(a.dot(p), b.dot(p), c.dot(p))).mul(u.place.w).add(u.place.xyz);
  });
  const rest = hanging(positionGeometry as V3, first), of = (upper: number): Node<'bool'> => first.greaterThan(upper - 0.5).and(first.lessThan(upper + 1.5)) as Node<'bool'>;
  const [el, er, kl, kr] = u.joints as unknown as [V3, V3, V3, V3], { bend } = u;
  const arm = (joint: V3, k: F): V4 => vec4(rest.sub(joint), k) as V4, leg = (joint: V3, k: F): V4 => vec4(rest.sub(joint).mul(vec3(1, 1, -1)), k) as V4;
  const fold = select(of(7), arm(el, bend.x as F), select(of(13), arm(er, bend.y as F), select(of(18), leg(kl, bend.z as F), select(of(22), leg(kr, bend.w as F), vec4(1, 1, 1, 0))))) as V4;
  const m = personMaterial({ row: u.turn.z as F, position: place() as unknown as V3, hero: { pictures, skin, scalp: u.scalp as unknown as F, fold } });
  m.name = 'hero';
  m.maskNode = (m.maskNode as Node<'bool'>).and(u.share.greaterThan(interleavedGradientNoise(screenCoordinate.xy)));
  return m;
}
