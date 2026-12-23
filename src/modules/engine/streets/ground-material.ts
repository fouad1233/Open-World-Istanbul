import { Color, DataTexture, FloatType, MeshStandardNodeMaterial, NearestFilter, RGBAFormat, type Node } from 'three/webgpu';
import { attribute, float, fwidth, ivec2, mix, normalMap, positionGeometry, select, smoothstep, textureLoad, uv, varying, vec3 } from 'three/tsl';
import { sampleSurface, textureLayer, weather } from '@kit/render/index.ts';
import { LOOKS } from './looks.ts';
import { cloud, wear } from './noise.ts';

type F = Node<'float'>;
type V2 = Node<'vec2'>;
type V3 = Node<'vec3'>;
type V4 = Node<'vec4'>;

/** Length of a kerbstone. */
const STONE = 0.8;

function lookTable(): DataTexture {
  const n = LOOKS.length, data = new Float32Array(n * 3 * 4), c = new Color();
  LOOKS.forEach((l, i) => {
    c.set(l.tint);
    data.set([c.r, c.g, c.b, textureLayer(l.texture)], i * 4);
    data.set([1 / l.metres, l.roughness, l.bump, l.kerb], (n + i) * 4);
    data.set([textureLayer(l.other), 1 / l.otherMetres, l.worn, l.patches], (2 * n + i) * 4);
  });
  const t = new DataTexture(data, n, 3, RGBAFormat, FloatType);
  t.magFilter = t.minFilter = NearestFilter;
  t.needsUpdate = true;
  return t;
}

/** Paving, asphalt, kerbs, stairs and bridge decks in one material. Vertex data: look, seed, kerb paint, light. */
export function groundMaterial(): MeshStandardNodeMaterial {
  const m = new MeshStandardNodeMaterial(), table = lookTable();
  m.addEventListener('dispose', () => table.dispose());
  const raw = attribute<'vec4'>('data', 'vec4'), row = (y: number): V4 => varying(textureLoad(table, ivec2(raw.x.mul(255).add(0.5).toInt(), y))) as unknown as V4;
  const [a, b, c] = [row(0), row(1), row(2)], data = varying(raw) as unknown as V4, at = uv(), ground = positionGeometry.xz as V2;
  const seed = data.y, light = data.w, worn = c.z, patches = c.w;

  const broad = cloud(ground, 128), near = cloud(ground.add(seed.mul(77)) as V2, 32), fine = cloud(ground, 8);
  // Old asphalt with its net of cracks shows in patches; other paving keeps one surface.
  const share = smoothstep(0.46, 0.54, near.r.mul(0.7).add(fine.g.mul(0.3)).add(worn.mul(wear).sub(0.5))).mul(smoothstep(0, 0.05, worn)) as F;
  const one = sampleSurface(a.w.add(0.5).toInt() as Node<'int'>, at.mul(b.x) as V2), two = sampleSurface(c.x.add(0.5).toInt() as Node<'int'>, at.mul(c.y) as V2);
  const grain = mix(one.color, two.color, share) as V3, relief = mix(one.height, two.height, share) as F, hollow = mix(one.ao, two.ao, share) as F;

  // Large shades: sections laid in different years, dust, damp corners.
  const tone = broad.r.sub(0.5).mul(0.34).add(near.g.sub(0.5).mul(0.3)).add(fine.b.sub(0.5).mul(0.12)).mul(patches).add(1).add(seed.sub(0.5).mul(0.1)) as F;
  let color = a.rgb.mul(grain).mul(tone).mul(mix(1, hollow, 0.35)).mul(mix(0.55, 1, light)) as V3;
  color = mix(color, color.mul(vec3(1.07, 1, 0.9)), smoothstep(0.5, 0.8, near.b).mul(patches).mul(0.7)) as V3;

  // Kerbstones: joints, and stripes where the municipality painted them.
  const u = at.x, w = fwidth(u).max(1e-4), toJoint = u.div(STONE).fract().sub(0.5).abs().mul(-STONE).add(STONE / 2);
  const joint = smoothstep(w.add(0.008), 0.004, toJoint).mul(smoothstep(0.12, 0.03, w)).mul(b.w);
  const paint = data.z.mul(255).round(), odd = u.div(STONE * 2).fract().greaterThan(0.5);
  const yellow = select(odd, vec3(0.62, 0.36, 0.02), vec3(0.018, 0.018, 0.02)), red = select(odd, vec3(0.42, 0.03, 0.025), vec3(0.66, 0.64, 0.58));
  const stripes = select(paint.greaterThan(1.5), red, yellow).mul(grain.mul(0.4).add(0.6)).mul(near.g.mul(0.3).add(0.8)) as V3;
  const kept = smoothstep(0.3, 0.62, fine.r.mul(0.6).add(relief.mul(0.5)).add(0.12)).mul(smoothstep(0.4, 0.6, paint)).mul(0.92) as F;
  color = mix(color, stripes, kept).mul(joint.mul(0.45).oneMinus()) as V3;

  const normal = mix(one.normal, two.normal, share) as V3;
  const s = weather({
    color, roughness: b.y.mul(mix(one.roughness, two.roughness, share)) as F, metalness: float(0), normal: vec3(normal.xy.mul(b.z), normal.z) as V3,
  }, { height: relief, open: light });
  m.colorNode = s.color;
  m.roughnessNode = s.roughness;
  m.metalnessNode = float(0);
  m.normalNode = normalMap(s.normal.mul(0.5).add(0.5));
  m.aoNode = hollow.mul(light);
  return m;
}
