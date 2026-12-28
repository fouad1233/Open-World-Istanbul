import { Color, DataTexture, FloatType, MeshStandardNodeMaterial, NearestFilter, RGBAFormat, type Node } from 'three/webgpu';
import { attribute, dFdx, dFdy, float, Fn, fwidth, If, ivec2, mix, normalMap, positionGeometry, select, smoothstep, step, textureLoad, uv, varying, vec2, vec3 } from 'three/tsl';
import { sampleSurface, textureLayer, weather } from '@kit/render/index.ts';
import { hash2 } from '@kit/render/noise.ts';
import { LOOKS } from './looks.ts';
import { cloud, wear } from './noise.ts';

type F = Node<'float'>;
type V2 = Node<'vec2'>;
type V3 = Node<'vec3'>;
type V4 = Node<'vec4'>;

/** Length of a kerbstone. */
const STONE = 0.8;
/** Metres of rounding at the corners of a repair. */
const CORNER = 0.35;
/** Where the road was dug up for pipes: at most one repair per field of this size, metres east and south (asphalt keeps one direction across tile borders). */
const DUG = [8, 4.5] as const;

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
  // One of the two surfaces per pixel: a mix would read four textures and show both half.
  const old = share.greaterThan(0.5), layer = select(old, c.x, a.w).add(0.5).toInt() as Node<'int'>, scale = select(old, c.y, b.x) as F;
  const skin = sampleSurface(layer, at.mul(scale) as V2, [dFdx(at).mul(scale) as V2, dFdy(at).mul(scale) as V2]);
  const grain = skin.color, relief = skin.height, hollow = skin.ao;

  // Repairs: a rectangle of other asphalt, its cut edge closed with bitumen. x = repair, y = seam, z = how much darker or lighter.
  const pixel = fwidth(at.x).add(fwidth(at.y)).max(0.002) as F;
  const size = vec2(...DUG), field = at.div(size).floor() as V2, chance = hash2(field.add(seed.mul(255).round().mul(3)) as V2), other = hash2(field.add(41.3) as V2);
  const half = vec2(other.mul(1.9).add(0.5), chance.mul(23).fract().mul(1.1).add(0.4)), off = at.sub(field.add(0.5).mul(size)).abs().sub(half).add(CORNER) as V2;
  const rim = off.max(0).length().add(off.x.max(off.y).min(0)).sub(CORNER).add(near.a.sub(0.5).mul(0.9)).add(fine.g.sub(0.5).mul(0.3)) as F, asphalt = step(0.5, chance) as F;
  // The older a repair, the wider its border has worn away; only fresh ones still show the seam.
  const age = chance.mul(57).fract() as F, repair = (pixel: F): F => {
    const soft = age.mul(0.3).add(pixel) as F;
    return smoothstep(soft, soft.negate(), rim).mul(asphalt).mul(age.mul(-0.7).add(1)) as F;
  };
  const cut = (pixel: F): F => smoothstep(pixel.add(0.035), float(0.012), rim.abs() as F).mul(smoothstep(0.12, 0.03, pixel)).mul(asphalt).mul(smoothstep(0.45, 0.25, age)) as F;

  const dug = Fn(() => {
    const wide = pixel.toConst(), out = vec3(0, 0, 1).toVar();
    If(worn.greaterThanEqual(0.01), () => void out.assign(vec3(repair(wide as unknown as F), cut(wide as unknown as F), other.mul(0.5).add(0.6))));
    return out;
  })() as unknown as V3;

  // Tyres and years polish asphalt in long patches; between them it is grey and rough. Drops of oil lie where cars stand.
  const tar = step(0.01, worn) as F, polish = smoothstep(0.36, 0.7, broad.b.mul(0.55).add(near.b.mul(0.45))).mul(tar).mul(wear) as F;
  const oil = smoothstep(0.66, 0.8, fine.b).mul(near.g.sub(0.4).mul(5).clamp()).mul(worn.mul(1.8).min(1)).mul(wear.min(1)) as F;

  // Large shades: sections laid in different years, dust, damp corners.
  const tone = broad.r.sub(0.5).mul(0.34).add(near.g.sub(0.5).mul(0.3)).add(fine.b.sub(0.5).mul(0.12)).mul(patches).add(1).add(seed.sub(0.5).mul(0.1)) as F;
  let color = a.rgb.mul(grain).mul(tone).mul(mix(1, hollow, 0.35)).mul(mix(0.55, 1, light)) as V3;
  color = color.mul(mix(1, dug.z, dug.x)).mul(dug.y.mul(0.6).oneMinus()).mul(oil.mul(0.6).oneMinus()).mul(mix(tar.mul(wear).mul(0.1).add(1), 0.86, polish)) as V3;
  // Dust and moss gather where nobody walks: at the foot of walls and steps.
  color = mix(color.mul(vec3(0.74, 0.7, 0.6)), color, smoothstep(0.55, 0.95, light.add(fine.a.sub(0.5).mul(0.3)))) as V3;
  color = mix(color, color.mul(vec3(1.07, 1, 0.9)), smoothstep(0.5, 0.8, near.b).mul(patches).mul(0.7)) as V3;

  // Kerbstones: joints, and stripes where the municipality painted them.
  const u = at.x, across = fwidth(u).max(1e-4) as F, paint = data.z.mul(255).round() as F, stone = (color: V3, w: F): V3 => {
  const toJoint = u.div(STONE).fract().sub(0.5).abs().mul(-STONE).add(STONE / 2);
  const joint = smoothstep(w.add(0.008), 0.004, toJoint).mul(smoothstep(0.12, 0.03, w)).mul(b.w);
  const odd = u.div(STONE * 2).fract().greaterThan(0.5);
  const yellow = select(odd, vec3(0.62, 0.36, 0.02), vec3(0.018, 0.018, 0.02)), red = select(odd, vec3(0.42, 0.03, 0.025), vec3(0.66, 0.64, 0.58));
  const stripes = select(paint.greaterThan(1.5), red, yellow).mul(grain.mul(0.4).add(0.6)).mul(near.g.mul(0.3).add(0.8)) as V3;
  const kept = smoothstep(0.3, 0.62, fine.r.mul(0.6).add(relief.mul(0.5)).add(0.12)).mul(smoothstep(0.4, 0.6, paint)).mul(0.92) as F;
  return mix(color, stripes, kept).mul(joint.mul(0.45).oneMinus()) as V3;
  };
  const road = color;
  color = Fn(() => {
    const w = across.toConst(), out = road.toVar();
    If(b.w.greaterThan(0).or(paint.greaterThan(0.4)), () => void out.assign(stone(road, w as unknown as F)));
    return out;
  })() as unknown as V3;

  // Feet and wheels polish stone where it stands out, dust keeps the joints dull.
  const foot = mix(1, mix(1.08, 0.8, smoothstep(0.35, 0.75, relief.mul(0.5).add(near.r.mul(0.5)))), tar.oneMinus().mul(wear.min(1)));
  const s = weather({
    color, roughness: b.y.mul(skin.roughness).mul(dug.y.mul(0.35).oneMinus()).mul(oil.mul(0.4).oneMinus()).mul(polish.mul(0.24).oneMinus()).mul(foot) as F, metalness: float(0), normal: vec3(skin.normal.xy.mul(b.z), skin.normal.z) as V3,
  }, { height: relief, open: light });
  m.colorNode = s.color;
  m.roughnessNode = s.roughness;
  m.metalnessNode = float(0);
  m.normalNode = normalMap(s.normal.mul(0.5).add(0.5));
  m.aoNode = hollow.mul(light);
  return m;
}
