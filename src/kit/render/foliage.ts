import { DoubleSide, MeshStandardNodeMaterial, PhysicalLightingModel, type Node, type NodeMaterial } from 'three/webgpu';
import {
  cross, dFdx, dFdy, diffuseColor, fwidth, mix, modelWorldMatrix, modelWorldMatrixInverse, normalView, normalViewGeometry, positionGeometry, positionLocal, positionView, positionViewDirection, sin, smoothstep, vec3, vec4,
} from 'three/tsl';
import { globals } from './globals.ts';
import { vertexSurface } from './material-table.ts';
import { sampleSurface } from './surface-textures.ts';
import { weather } from './weather.ts';

type DirectLight = Parameters<InstanceType<typeof PhysicalLightingModel>['direct']>[0];

/** Leaves let a part of the light through: the shaded side of a crown glows when the sun stands behind it. */
class LeafLight extends PhysicalLightingModel {
  override direct(light: DirectLight, builder: Parameters<InstanceType<typeof PhysicalLightingModel>['direct']>[1]): void {
    super.direct(light, builder);
    const { lightDirection, lightColor, reflectedLight } = light as unknown as { lightDirection: Node<'vec3'>; lightColor: Node<'vec3'>; reflectedLight: { directDiffuse: { addAssign(n: unknown): void } } };
    const behind = normalView.dot(lightDirection).negate().mul(0.75).add(0.25).clamp();
    reflectedLight.directDiffuse.addAssign(lightColor.mul(diffuseColor.rgb).mul(vec3(1.15, 1.1, 0.5)).mul(behind).mul(0.55 / Math.PI));
  }
}

class LeafMaterial extends MeshStandardNodeMaterial {
  override setupLightingModel(): PhysicalLightingModel {
    return new LeafLight();
  }
}

/** Crowns lean with the wind and tremble in gusts; the ground end of a blade stays where it is. */
function sway(): Node<'vec3'> {
  const at = modelWorldMatrix.mul(vec4(positionLocal, 1)).xyz;
  const { time, wind } = globals;
  const phase = at.x.mul(0.21).add(at.z.mul(0.17));
  const gust = sin(time.mul(0.9).add(phase)).mul(0.5).add(sin(time.mul(2.3).add(phase.mul(3.1))).mul(0.25)).mul(wind.w.mul(0.8).add(0.3)).add(0.6);
  const lean = wind.xz.mul(0.014).mul(smoothstep(0, 7, positionGeometry.y)).mul(gust);
  const flutter = sin(time.mul(7.1).add(at.x.mul(5.3)).add(at.y.mul(4.1)).add(at.z.mul(6.7))).mul(wind.xz.length().mul(0.0035).min(0.04)).mul(smoothstep(0, 0.5, positionGeometry.y));
  const move = vec3(lean.x.add(flutter), flutter.mul(0.5), lean.y.sub(flutter));
  return positionLocal.add(modelWorldMatrixInverse.mul(vec4(move, 0)).xyz) as Node<'vec3'>;
}

/** Two-sided cards. The height channel of a leaf layer cuts out the leaves. */
export function foliageMaterial(): NodeMaterial {
  const m = new LeafMaterial({ side: DoubleSide });
  const s = vertexSurface();
  const t = sampleSurface(s.layer, s.repeat);
  // Small leaves melt together in the distance; a lower threshold keeps the crown as dense as it is up close.
  const texels = fwidth(s.repeat).length().mul(512).max(1).log2();
  // A card seen from its edge is only a bundle of lines; it thins out before that.
  const face = cross(dFdx(positionView), dFdy(positionView)).normalize();
  const edgeOn = smoothstep(0.24, 0.06, face.dot(positionViewDirection).abs());
  m.maskNode = t.height.greaterThan(mix(mix(0.5, 0.22, texels.sub(1).div(4.5).clamp()), 1, edgeOn));
  m.positionNode = sway();
  const w = weather({
    color: s.tint.mul(t.color) as Node<'vec3'>,
    roughness: s.roughness.mul(t.roughness) as Node<'float'>,
    metalness: s.metalness,
    normal: vec3(t.normal.xy.mul(s.bump), t.normal.z) as Node<'vec3'>,
  }, { height: t.ao, open: s.ao });
  m.colorNode = w.color;
  m.roughnessNode = w.roughness;
  m.metalnessNode = w.metalness;
  // Crowns carry rounded normals: flipped on the back of a card they would speckle the tree. The tilt of the single
  // leaves may point anywhere, so it needs no tangents.
  m.normalNode = normalViewGeometry.add(vec3(w.normal.xy, 0)).normalize();
  m.aoNode = s.ao.mul(t.ao);
  return m;
}
