/**
 * Running colours on the light strips of a bridge, and lines that never break up into dots, by day as well. Browser side: not part of `index.ts`, because models are also built in workers.
 * A landmark uses it in `live`: `const show = lightShow(site.node('glow')!, 'flag'); return { dispose: show.dispose };`
 */
import { Color, type Material, Mesh, MeshStandardNodeMaterial, type Node, type Object3D } from 'three/webgpu';
import { cameraPosition, cameraProjectionMatrix, color, float, fract, mix, modelWorldMatrix, normalLocal, positionGeometry, positionLocal, screenSize, sin, smoothstep, uv, vec3, vec4 } from 'three/tsl';
import { globals } from '../render/globals.ts';

/** `calm` two slow colours, `rainbow` all colours running along, `flag` red with a white wave, `pulse` breathing from the middle, `plain` warm white. */
export type LightProgram = 'calm' | 'rainbow' | 'flag' | 'pulse' | 'plain';

/** Least radius of a strip in pixels. By day it stands in for the cable next to it, which is much thinner than a pixel from the shore. */
const NIGHT = 0.65, DAY = 0.5;

/** Colour at the place `s` (metres along the bridge) and `y` (metres above the road) at the time `t`. */
function program(name: LightProgram, s: Node<'float'>, y: Node<'float'>, t: Node<'float'>): Node<'vec3'> {
  const blue = color('#2f4bff'), violet = color('#a02cff'), red = color('#ff1c2c'), white = color('#ffffff');
  if (name === 'plain') return vec3(1, 0.83, 0.6);
  if (name === 'rainbow') {
    const h = fract(s.div(700).sub(t.mul(0.06)).add(y.div(260)));
    return smoothstep(0, 1, vec3(h, h.add(2 / 3), h.add(1 / 3)).fract().mul(6).sub(3).abs().sub(1)) as Node<'vec3'>;
  }
  if (name === 'flag') return mix(red, white, smoothstep(0.86, 1, sin(s.div(46).sub(t.mul(0.9)).add(y.div(30))))) as Node<'vec3'>;
  if (name === 'pulse') {
    const wave = sin(y.div(14).sub(t.mul(1.1)).add(s.div(180))).mul(0.5).add(0.5);
    return mix(blue, violet, wave).mul(wave.mul(0.7).add(0.3)) as Node<'vec3'>;
  }
  return mix(blue, violet, sin(s.div(150).add(t.mul(0.22))).mul(0.5).add(0.5)) as Node<'vec3'>;
}

/** Gives the part `glow` of a bridge a running light program after dark and the grey of the cables by day; `dispose` puts the still colours back. */
export function lightShow(glow: Object3D, name: LightProgram = 'calm', opts: { brightness?: number; day?: string } = {}): { dispose(): void } {
  const material = new MeshStandardNodeMaterial({ color: new Color(opts.day ?? '#a8aba9'), roughness: 0.6 });
  const s = uv().x, y = uv().y;
  const on = smoothstep(0.1, 0.5, globals.night);
  material.emissiveNode = program(name, s, y, float(globals.time)).mul(on).mul(2.4 * (opts.brightness ?? 1));
  // Never thinner than about one pixel at any resolution and zoom.
  const distance = modelWorldMatrix.mul(vec4(positionGeometry, 1)).xyz.distance(cameraPosition);
  const pixel = distance.mul(2).div(cameraProjectionMatrix.mul(vec4(0, 1, 0, 0)).y.mul(screenSize.y));
  material.positionNode = positionLocal.add(normalLocal.mul(pixel.mul(mix(DAY, NIGHT, on)).min(6)));
  const before = new Map<Mesh, Material | Material[]>();
  glow.traverse((o) => {
    if (!(o instanceof Mesh)) return;
    before.set(o, o.material as Material | Material[]);
    o.material = material;
  });
  return {
    dispose: () => {
      for (const [mesh, old] of before) mesh.material = old;
      material.dispose();
    },
  };
}
