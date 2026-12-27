import type { Node, PassNode, PerspectiveCamera, RTTNode, TextureNode } from 'three/webgpu';
import { abs, depthToViewZ, exp, float, Fn, fract, If, max, min, reference, rtt, textureSize, uniform, uv, vec2, vec3, vec4 } from 'three/tsl';
import type { PostEffect } from '@contracts/ext/render.ts';

/** What far things count as, in metres: half floats end at 65504. */
const FAR = 60000;

/** Metres along the axis of the camera for a value of the depth buffer. */
export function metresOf(camera: PerspectiveCamera): (depth: Node<'float'>) => Node<'float'> {
  const near = reference('near', 'float', camera), far = reference('far', 'float', camera);
  return (d) => depthToViewZ(d, near, far, camera).negate() as Node<'float'>;
}

/**
 * An effect painted in a part of the size, blurred along surfaces in two directions and enlarged along the depth of the scene.
 * Colour and depth travel together in one texture, so the enlarging costs one read wherever the surface goes on.
 */
export class SmallPicture {
  /** The effect in the size of the scene. */
  readonly node: Node<'vec3'>;
  readonly #share: number;
  readonly #parts: RTTNode[];
  readonly #shown = uniform(1);

  constructor(scenePass: PassNode, camera: PerspectiveCamera, effect: Pick<PostEffect, 'name' | 'share' | 'paint'>) {
    const { name, share } = effect;
    this.#share = share;
    const depth = scenePass.getTextureNode('depth') as TextureNode, metres = metresOf(camera);
    const options = { resolutionScale: share, depthBuffer: false } as const;

    const raw = rtt(Fn(() => {
      // The nearest of four: what stands in front keeps its own light, and the choice is the same in every picture.
      const g = (depth as unknown as { gather(): TextureNode }).gather().sample(uv()).toConst() as unknown as Node<'vec4'>;
      const z = min(min(metres(g.x), metres(g.y)), min(metres(g.z), metres(g.w))).min(FAR).toConst() as Node<'float'>;
      return vec4(effect.paint({ uv: uv() as Node<'vec2'>, metres: z }), z);
    })(), null, null, options);

    /** A neighbour counts when it lies on the plane through this point. */
    const blur = (from: RTTNode, axis: Node<'vec2'>): Node<'vec4'> => Fn(() => {
      const step = axis.div(vec2(textureSize(from as unknown as Node<'vec4'>, 0))).toConst();
      const c = from.sample(uv()).toConst();
      const samples = [-2, -1, 1, 2].map((i) => [i, from.sample(uv().add(step.mul(i))).toConst()] as const);
      const back = c.a.sub(samples[1]![1].a).toConst(), ahead = samples[2]![1].a.sub(c.a).toConst();
      const slope = abs(back).lessThan(abs(ahead)).select(back, ahead).toConst();
      const sharp = float(-1).div(c.a.mul(0.006).add(0.02)).toConst();
      const sum = c.rgb.toVar(), weight = float(1).toVar();
      for (const [i, s] of samples) {
        const w = exp(abs(s.a.sub(c.a).sub(slope.mul(i))).mul(sharp)).mul(Math.abs(i) === 1 ? 0.95 : 0.8).toConst();
        sum.addAssign(s.rgb.mul(w));
        weight.addAssign(w);
      }
      return vec4(sum.div(weight), c.a);
    })() as unknown as Node<'vec4'>;
    const across = rtt(blur(raw, vec2(1, 0)), null, null, options), down = rtt(blur(across, vec2(0, 1)), null, null, options);
    this.#parts = [raw, across, down];
    // The name of a texture is an identifier in the shader.
    ['Raw', 'Across', 'Down'].forEach((part, i) => (this.#parts[i]!.name = name.replace(/\W+/g, '_') + part));

    this.node = Fn(() => {
      const out = vec3(0).toVar();
      If(this.#shown.greaterThan(0), () => {
        const z = metres(depth.sample(uv()).r as Node<'float'>).min(FAR).toConst();
        const even = down.sample(uv()).toConst();
        out.assign(even.rgb);
        If(abs(even.a.sub(z)).greaterThan(z.mul(0.015).add(0.04)), () => {
          const size = vec2(textureSize(down as unknown as Node<'vec4'>, 0)).toConst();
          const p = uv().mul(size).sub(0.5).toConst(), f = fract(p).toConst(), base = p.floor().add(0.5).toConst();
          const sum = vec3(0).toVar(), weight = float(0).toVar(), sharp = float(-1).div(z.mul(0.02).add(0.05)).toConst();
          for (const [x, y] of [[0, 0], [1, 0], [0, 1], [1, 1]] as const) {
            const s = down.sample(base.add(vec2(x, y)).div(size)).toConst();
            const w = (x ? f.x : f.x.oneMinus()).mul(y ? f.y : f.y.oneMinus()).add(0.02).mul(exp(abs(s.a.sub(z)).mul(sharp)).add(1e-4)).toConst();
            sum.addAssign(s.rgb.mul(w));
            weight.addAssign(w);
          }
          out.assign(sum.div(max(weight, 1e-6)));
        });
      });
      return out;
    })() as unknown as Node<'vec3'>;
  }

  /** `false` = none of the three passes runs, and the picture is not read. */
  set running(on: boolean) {
    this.#shown.value = on ? 1 : 0;
    // The last pass asks for the two before it.
    this.#parts[2]!.autoUpdate = on;
  }

  setScale(scale: number): void {
    for (const part of this.#parts) part.setResolutionScale(this.#share * scale);
  }

  dispose(): void {
    for (const part of this.#parts) part.dispose();
  }
}
