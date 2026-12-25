/** Light of the open shops on the pavement: one soft carpet per front. The real lamps of the `lights` service only cover the nearest few. */
import { BackSide, CustomBlending, DstColorFactor, NodeMaterial, OneFactor, ZeroFactor, type Node } from 'three/webgpu';
import { attribute, cameraPosition, exp, Fn, length, mix, positionWorld, smoothstep, varying, vec3, vec4 } from 'three/tsl';
import { globals } from '@kit/render/index.ts';
import { frameOf, openness, warmth } from './front-material.ts';

type F = Node<'float'>;

const REACH = 3;

export function spillMaterial(): NodeMaterial {
  const m = new NodeMaterial(), [f0, f1, f2, , f4, f5] = [0, 1, 2, 3, 4, 5].map((i) => attribute<'vec4'>(`f${i}`, 'vec4')), corner = attribute<'vec3'>('position', 'vec3'), { right, out } = frameOf(f0!.w as F);
  const d = corner.y as F, u = corner.x.sub(0.5).mul(2) as F;
  // Wider with the distance; height of the street at the wall and further out.
  m.positionNode = f0!.xyz.add(right.mul(u.mul(f1!.x).mul(0.5).mul(d.mul(0.7).add(1)))).add(vec3(0, mix(f5!.y, f5!.z, d).add(0.03), 0)).add(out.mul(d.mul(REACH).add(0.08)));
  const at = varying(corner), open = varying(openness(f4!.x as F, f4!.y as F).mul(f2!.x.greaterThan(0).select(1, 0)).mul(f2!.w.lessThan(4).select(1, 0))), tint = varying(warmth(f4!.w as F));
  m.fragmentNode = Fn(() => {
    const x = at.x.sub(0.5).mul(2), away = length(positionWorld.sub(cameraPosition));
    return vec4(tint.mul(open).mul(globals.night).mul(exp(at.y.mul(-2.6))).mul(smoothstep(1, 0.8, at.y)).mul(smoothstep(1, 0.45, x.abs())).mul(smoothstep(170, 90, away)).mul(globals.wetness.mul(0.6).add(1)).mul(2.4), 1);
  })();
  // The quad of the fronts, laid down: its back looks at the sky.
  m.side = BackSide;
  m.transparent = true;
  // Brightens what lies there by its own colour (ground + ground * light), so the paving keeps its joints.
  m.blending = CustomBlending;
  m.blendSrc = DstColorFactor;
  m.blendDst = OneFactor;
  m.blendSrcAlpha = ZeroFactor;
  m.blendDstAlpha = OneFactor;
  m.depthWrite = m.fog = m.lights = false;
  m.polygonOffset = true;
  m.polygonOffsetFactor = m.polygonOffsetUnits = -3;
  m.name = 'shopfronts / spill';
  return m;
}
