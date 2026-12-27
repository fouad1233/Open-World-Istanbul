import { Vector2, type Node, type PassNode, type PerspectiveCamera, type TextureNode, type UniformNode } from 'three/webgpu';
import { abs, clamp, cos, cross, dot, float, Fn, interleavedGradientNoise, inverseSqrt, mix, screenCoordinate, sin, smoothstep, sqrt, textureSize, uniform, vec2, vec3 } from 'three/tsl';
import { metresOf, SmallPicture } from './small-picture.ts';

const SAMPLES = 7;
/** Metres around a point that can take its light, near the camera and per metre of distance. */
const RADIUS_NEAR = 1.1, RADIUS_PER_METRE = 0.03, RADIUS_MAX = 9;
/** Beyond this the haze of the air owns the picture. */
const FADE_START = 250, FADE_END = 700;
/** Golden angle: any number of samples spreads evenly. */
const TURN = 2.39996;

/**
 * Occlusion for cards of the middle class: seven looks around the point in a third of the size. A look counts as far as something
 * rises over the plane of the surface there. GTAO finds the horizon in every direction instead and costs six times as much.
 */
export function contact(scenePass: PassNode, camera: PerspectiveCamera, strength: UniformNode<'float', number>): { node: Node<'float'>; setScale(scale: number): void; dispose(): void } {
  const depth = scenePass.getTextureNode('depth') as TextureNode, metres = metresOf(camera);
  /** Half the width and height of the view one metre ahead. */
  const lens = uniform(new Vector2()).onRenderUpdate((_: unknown, self: { value: Vector2 }) => {
    const { elements: e } = camera.projectionMatrix;
    self.value.set(1 / e[0]!, 1 / e[5]!);
  }) as unknown as Node<'vec2'>;

  const picture = new SmallPicture(scenePass, camera, {
    name: 'contact', share: 1 / 3,
    paint: ({ uv: here }) => {
      const size = vec2(textureSize(depth as unknown as Node<'float'>, 0)).toConst();
      const place = (at: Node<'vec2'>, far: Node<'float'>): Node<'vec3'> => vec3(at.mul(2).sub(1).mul(vec2(1, -1)).mul(lens).mul(far), far.negate()) as Node<'vec3'>;
      // The place of the texel that is really read: half a texel beside it, every slanted surface would shade itself.
      const look = (wish: Node<'vec2'>): Node<'vec3'> => {
        const at = wish.mul(size).floor().add(0.5).div(size).toConst() as Node<'vec2'>;
        return place(at, metres(depth.sample(at).r as Node<'float'>)).toConst() as Node<'vec3'>;
      };
      const p = look(here).toConst(), z = p.z.negate().toConst();
      // Of the two neighbours along each axis the one on the same surface tells how it lies.
      const texel = vec2(2).div(size).toConst();
      const side = (offset: Node<'vec2'>): Node<'vec3'> => {
        const a = look(here.add(offset)).sub(p).toConst(), b = p.sub(look(here.sub(offset))).toConst();
        return abs(a.z).lessThan(abs(b.z)).select(a, b).toConst() as unknown as Node<'vec3'>;
      };
      const normal = cross(side(vec2(0, texel.y)), side(vec2(texel.x, 0))).normalize().toConst();

      const noise = interleavedGradientNoise(screenCoordinate.xy).toConst(), start = noise.mul(Math.PI * 2).toConst();
      const radius = clamp(z.mul(RADIUS_PER_METRE), RADIUS_NEAR, RADIUS_MAX).toConst();
      const reach = vec2(radius).div(lens.mul(z).mul(2)).min(0.2).toConst(), limit = float(-1).div(radius.mul(radius)).toConst();
      const sum = float(0).toVar();
      for (let i = 0; i < SAMPLES; i++) {
        const angle = start.add(i * TURN), r = noise.mul(0.7).add(i + 0.3).div(SAMPLES);
        const v = look(here.add(vec2(cos(angle), sin(angle)).mul(reach).mul(r.mul(sqrt(r))))).sub(p).toConst();
        const d2 = dot(v, v).add(1e-4).toConst();
        sum.addAssign(dot(v, normal).mul(inverseSqrt(d2)).sub(0.1).max(0).mul(d2.mul(limit).add(1).max(0)));
      }
      const faded = smoothstep(FADE_START, FADE_END, z).oneMinus();
      return vec3(sum.mul(2.6 / SAMPLES).min(1).mul(faded)) as Node<'vec3'>;
    },
  });
  return {
    node: Fn(() => mix(1, picture.node.r.oneMinus(), strength))() as unknown as Node<'float'>,
    setScale: (scale) => picture.setScale(scale),
    dispose: () => picture.dispose(),
  };
}
