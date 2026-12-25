import { RGFormat, type Node, type PassNode, type PerspectiveCamera, type TextureNode, type UniformNode } from 'three/webgpu';
import { abs, depthToViewZ, exp, float, Fn, fract, max, min, mix, reference, rtt, smoothstep, textureSize, uv, vec2, vec4 } from 'three/tsl';
import { ao as gtao } from 'three/addons/tsl/display/GTAONode.js';

/** Metres: contact shadows near the camera, whole street canyons far away. */
const RADIUS_NEAR = 1.4;
const RADIUS_PER_METRE = 0.025;
const RADIUS_MAX = 14;
/** Beyond this the haze of the air owns the picture. */
const FADE_START = 500;
const FADE_END = 1800;

/**
 * Ground-truth ambient occlusion at half resolution, blurred along surfaces and brought back to full size
 * without bleeding over silhouettes. Normals come from depth, so no extra render target for every material.
 * Returns the light that is left, 0..1.
 */
export function ambientOcclusion(scenePass: PassNode, camera: PerspectiveCamera, strength: UniformNode<'float', number>): { node: Node<'float'>; setScale(scale: number): void; dispose(): void } {
  const depth = scenePass.getTextureNode('depth') as TextureNode;
  const near = reference('near', 'float', camera), far = reference('far', 'float', camera);
  const metres = (d: Node<'float'>): Node<'float'> => depthToViewZ(d, near, far, camera).negate() as Node<'float'>;

  // The nearest of the four full-size texels under a half-size one: the same choice GTAO makes.
  const nearest = (at: Node<'vec2'>): Node<'float'> => {
    const g = (depth as unknown as { gather(): TextureNode }).gather().sample(at).toConst() as unknown as Node<'vec4'>;
    const m = metres;
    return min(min(m(g.x), m(g.y)), min(m(g.z), m(g.w))) as Node<'float'>;
  };

  const raw = gtao(depth, null as unknown as Node, camera);
  raw.resolutionScale = 0.5;
  raw.samples.value = 12;
  const radius = metres(depth.sample(uv()).r as Node<'float'>).mul(RADIUS_PER_METRE).clamp(RADIUS_NEAR, RADIUS_MAX);
  Object.assign(raw, { radius, thickness: radius });

  /** One direction of the blur. A neighbour counts when it lies on the plane through this point. Output: occlusion, metres. */
  const blur = (value: (at: Node<'vec2'>) => Node<'vec2'>, axis: Node<'vec2'>): Node<'vec4'> => Fn(() => {
    const here = uv();
    const step = axis.div(vec2(textureSize(raw.getTextureNode(), 0))).toConst();
    const c = value(here).toConst();
    const samples = [-2, -1, 1, 2].map((i) => [i, value(here.add(step.mul(i))).toConst()] as const);
    const left = samples[1]![1], right = samples[2]![1];
    const back = c.y.sub(left.y).toConst(), ahead = right.y.sub(c.y).toConst();
    const slope = abs(back).lessThan(abs(ahead)).select(back, ahead).toConst();
    const tolerance = c.y.mul(0.006).add(0.02);
    const sum = c.x.toVar(), weight = float(1).toVar();
    for (const [i, s] of samples) {
      const w = exp(abs(s.y.sub(c.y).sub(slope.mul(i))).div(tolerance).negate()).mul(Math.abs(i) === 1 ? 0.95 : 0.8).toConst();
      sum.addAssign(s.x.mul(w));
      weight.addAssign(w);
    }
    return vec4(sum.div(weight), c.y, 0, 1);
  })() as unknown as Node<'vec4'>;

  const options = { resolutionScale: 0.5, format: RGFormat, depthBuffer: false } as const;
  const across = rtt(blur((at) => vec2((raw.getTextureNode() as TextureNode).sample(at).r, nearest(at)), vec2(1, 0)), null, null, options);
  const down = rtt(blur((at) => across.sample(at).rg as unknown as Node<'vec2'>, vec2(0, 1)), null, null, options);

  const node = Fn(() => {
    const size = vec2(textureSize(down, 0)).toConst();
    const z = metres(depth.sample(uv()).r as Node<'float'>).toConst();
    const p = uv().mul(size).sub(0.5).toConst();
    const f = fract(p).toConst(), base = p.floor().add(0.5).toConst();
    const sum = float(0).toVar(), weight = float(0).toVar();
    for (const [x, y] of [[0, 0], [1, 0], [0, 1], [1, 1]] as const) {
      const s = down.sample(base.add(vec2(x, y)).div(size)).rg.toConst();
      const w = (x ? f.x : f.x.oneMinus()).mul(y ? f.y : f.y.oneMinus()).add(0.02)
        .mul(exp(abs(s.y.sub(z)).div(z.mul(0.02).add(0.05)).negate()).add(1e-4)).toConst();
      sum.addAssign(s.x.mul(w));
      weight.addAssign(w);
    }
    return mix(1, sum.div(max(weight, 1e-6)), strength.mul(smoothstep(FADE_END, FADE_START, z)));
  })() as unknown as Node<'float'>;

  return {
    node,
    setScale: (scale) => {
      raw.resolutionScale = 0.5 * scale;
      across.setResolutionScale(0.5 * scale);
      down.setResolutionScale(0.5 * scale);
    },
    dispose: () => {
      raw.dispose();
      across.dispose();
      down.dispose();
    },
  };
}
