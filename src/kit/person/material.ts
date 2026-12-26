/** One material for skin, hair, cloth and eyes: every vertex knows its palette slot, every person has a row of colours. */
import { DoubleSide, MeshStandardNodeMaterial, type Node, type PhysicalLightingModel } from 'three/webgpu';
import { attribute, faceDirection, float, int, interleavedGradientNoise, ivec2, mix, normalView, positionGeometry, positionView, positionViewDirection, screenCoordinate, select, smoothstep, texture, textureLoad, uv, varying, vec2, vec3, vec4 } from 'three/tsl';
import { globals } from '../render/globals.ts';
import { detailAt, hanging, metresOf, raised, tileOf, tilted } from './detail.ts';
import { creases, heroPicture, type HeroLook } from './hero-look.ts';
import { heroEye, heroSkin } from './hero-skin.ts';
import { HERO_LAYER } from './hero.ts';
import { personLayers } from './layers.ts';
import { SkinLighting, StrandLighting } from './lighting.ts';
import { palettes } from './palette.ts';
import { OWN_COLOR, SLOTS, type Slot } from './slots.ts';

type F = Node<'float'>;
type V3 = Node<'vec3'>;
type V4 = Node<'vec4'>;

/** Texture layer of the hair; its mask is the height of the strands, not a second colour. */
const STRANDS = 3;

const slotNumber = (slot: Slot): number => SLOTS.indexOf(slot);

class PersonMaterial extends MeshStandardNodeMaterial {
  readonly #light: () => PhysicalLightingModel;

  constructor(light: () => PhysicalLightingModel) {
    super();
    this.#light = light;
  }

  override setupLightingModel(): PhysicalLightingModel {
    return this.#light();
  }
}

export interface PersonMaterialOptions {
  /** Palette row: a uniform for one person, an instanced attribute for a crowd. */
  row: Node<'float'>;
  /** Vertex position of renderers that do their own skinning; assign `normalLocal` inside. Without it three.js skins a SkinnedMesh. */
  position?: Node<'vec3'>;
  /** Vertex data of renderers without `color` and `uv` attributes. `own`: colour and roughness of vertices with the slot `OWN_COLOR`. */
  vertex?: { tone: Node<'vec4'>; uv: Node<'vec2'>; own: Node<'vec4'> };
  /** Vertex place in the bind pose and the number of its first bone, for renderers without `skinIndex`. */
  bind?: { position: Node<'vec3'>; bone: Node<'float'> };
  /** The fine level of the player. */
  hero?: HeroLook;
}

export function personMaterial({ row, position, vertex, bind, hero }: PersonMaterialOptions): MeshStandardNodeMaterial {
  const tone = vertex?.tone ?? (attribute('color', 'vec4') as unknown as V4), slot = tone.w.mul(255).round();
  const entry = (n: F, texel: number): V4 => textureLoad(palettes.texture, ivec2(int(n.mul(2).add(texel)), int(row.add(0.5)))) as unknown as V4;
  const isSlot = (s: Slot): Node<'bool'> => slot.equal(slotNumber(s)) as Node<'bool'>;
  // The second colour: brows and beard on skin, reflective bands on vests, the accent everywhere else.
  const partner = select(isSlot('skin'), float(slotNumber('brow')), select(isSlot('accent'), float(slotNumber('reflective')), float(slotNumber('accent')))) as F;
  const foreign = slot.equal(OWN_COLOR) as Node<'bool'>, of = (n: V4, own: V4 | undefined): V4 => (own ? (select(foreign, own, n) as V4) : n);
  const first = varying(of(entry(slot, 0), vertex && (vec4(vertex.own.rgb, 0) as V4))) as V4, surface = varying(of(entry(slot, 1), vertex && (vec4(vertex.own.w, tone.y, 0, 0) as V4))) as V4, second = varying(entry(partner, 0).rgb) as V3;
  const kind = varying(vec3(select(isSlot('skin'), 1, 0), select(isSlot('iris'), 1, 0), select(isSlot('accent'), 1, 0))) as V3;
  // Few and full: a shader may hand over 16 values, and the engine needs some.
  const more = varying(vec4(tone.x.div(0.8), tone.y, tone.z.mul(255), metresOf(tileOf(entry(slot, 1).w as F, select(isSlot('skin'), 1, 0) as F)))) as V4;
  const skin = kind.x, eye = kind.y, brightness = more.x as F, blush = more.y.mul(skin) as F, layer = more.z as F, tile = tileOf(surface.w as F, skin as F);
  const at = vertex ? (varying(vertex.uv) as Node<'vec2'>) : uv(), plain = layer.greaterThan(hero ? HERO_LAYER.skin - 0.5 : 200) as Node<'bool'>, elder = skin.mul(surface.z);
  const face = skin.mul(select(plain, 0, 1) as F);
  const ordinary = texture(personLayers, at).depth(int(select(plain, 0, layer.add(0.5).add(face.mul(elder.round()))) as F)) as unknown as V4;
  const own = hero && heroPicture(hero, at, layer), picture = own ? (select(own.mine, own.picture, ordinary) as V4) : ordinary;
  const paint = select(plain, vec4(0.5, 0.5, 0.8, 0), picture) as V4;
  const rest = varying(hanging(bind?.position ?? (positionGeometry as V3), bind?.bone ?? (float((attribute('skinIndex', 'uvec4') as unknown as V4).x) as F))) as V3, fabric = detailAt(rest, tile, more.w as F);
  const fine = fabric.value;
  // The player is always in the picture: cloth that was worn and washed is not the same colour everywhere.
  const washed = hero ? (detailAt(rest, select(tile.greaterThan(5.5), -1, tile.min(0).mul(5).add(4)) as F, float(0.66) as F).value.z.mul(0.7) as F) : null;
  // Beard shadow, lips, redness, scalp.
  const masks = texture(personLayers, at).depth(int(2)).mul(face) as unknown as V4;

  const shade = brightness.mul(paint.z.div(0.8)).mul(fine.z.add(washed ? washed.add(1) : 1)) as F;
  const redness = masks.z.add(blush).clamp() as F;
  // Looks name the skin as it appears in daylight; what it reflects is less, and warmer.
  const base = first.rgb.mul(vec3(0.84, 0.76, 0.7));
  let flesh = mix(base, base.mul(vec3(1.06, 0.74, 0.68)), redness.mul(0.62)) as V3;
  flesh = mix(flesh, flesh.mul(vec3(0.93, 0.56, 0.55)), masks.y.mul(surface.w).add(masks.y.mul(0.35)).clamp()) as V3;
  // A shaved beard is a cool shadow, not hair.
  const stubble = masks.x.mul(first.w), cropped = masks.w.mul(hero ? surface.y.max(hero.scalp) : surface.y);
  flesh = mix(flesh, mix(second, flesh.mul(vec3(0.62, 0.66, 0.72)), 0.45), stubble.mul(0.64)) as V3;
  // Clipped hair: the scalp hardly shows.
  flesh = mix(flesh, mix(second, flesh.mul(vec3(0.5, 0.52, 0.56)), 0.1), cropped.mul(1.2).clamp(0, 0.92)) as V3;
  flesh = mix(flesh, second, paint.w.mul(face).mul(0.9)) as V3;
  // Folds of skin are red inside, not grey.
  flesh = flesh.mul(vec3(shade.pow(0.72), shade, shade.pow(1.12))) as V3;

  // Head and hands of the player come from photographs.
  const portrait = hero && heroSkin(hero.skin, at, { skin: first.rgb.mul(vec3(0.85, 0.785, 0.735)) as V3, hair: second.mul(1.25).add(0.004) as V3 }, { beard: smoothstep(0.28, 0.7, first.w).max(0.1) as F, scalp: surface.y.max(hero.scalp) as F, red: surface.w as F, brightness });
  const photographed = layer.round().equal(HERO_LAYER.skin) as Node<'bool'>;
  if (portrait) flesh = select(photographed, portrait.color.mul(fine.z.mul(0.6).add(1)), flesh) as V3;

  const cloth = mix(first.rgb, second, paint.w.mul(select(layer.round().equal(STRANDS), 0, 1)).mul(skin.oneMinus())).mul(shade) as V3;
  const iris = (hero ? heroEye(hero.skin.detail, at, first.rgb) : eyeball(at, first.rgb)).mul(brightness) as V3;
  const rim = normalView.dot(positionViewDirection).clamp().oneMinus().pow(3).mul(surface.z).mul(skin.oneMinus()) as F;
  const dry = mix(mix(cloth.add(cloth.mul(0.9).add(0.02).mul(rim)), flesh, skin), iris, eye) as V3;
  const wet = globals.wetness.mul(skin.add(eye).oneMinus()) as F;

  const tip = hero && (more.y.mul(skin.oneMinus()) as F), strands = layer.round().equal(STRANDS) as Node<'bool'>;
  const m = new PersonMaterial(() => (tip ? new StrandLighting(skin, select(strands.and(surface.x.lessThan(0.7)), 1, 0) as F, at, picture.w, select(photographed, portrait!.thin, 0) as F) : new SkinLighting(skin)));
  m.name = 'person';
  m.side = DoubleSide;
  // Bands and badges: the mask of a vest switches to glass beads.
  const glossy = (portrait ? select(photographed, portrait.rough, surface.x) : surface.x).sub(face.mul(masks.z.mul(0.1).add(masks.y.mul(0.14)))).add(fine.w) as F;
  const rough = mix(mix(glossy, float(0.4), paint.w.mul(kind.z)), glossy.mul(0.55), wet) as F;
  const flat = paint.xy.mul(2).sub(1).mul(hero ? face.mul(-0.45).add(1) : 1) as Node<'vec2'>;
  const relief = { slope: select(plain, vec2(0), flat) as Node<'vec2'>, dx: at.dFdx() as Node<'vec2'>, dy: at.dFdy() as Node<'vec2'> }, left = select(plain, 1, flat.dot(flat).oneMinus().max(0.04).sqrt()) as F;
  let normal = tilted(normalView as V3, left, positionView as V3, [relief, ...(portrait ? [{ ...portrait.relief, slope: select(photographed, portrait.relief.slope, vec2(0)) as Node<'vec2'> }] : []), { slope: fine.xy as Node<'vec2'>, dx: fabric.dx, dy: fabric.dy }]), color = dry.mul(wet.mul(0.4).oneMinus()) as V3;
  if (hero && tip) {
    if (hero.fold) {
      const fold = creases(hero.fold);
      normal = raised(normal, fold.height, positionView as V3);
      color = color.mul(fold.shade) as V3;
    }
    // Dark at the root, bleached by the sun at the tip, and no hair like the next.
    color = select(strands, color.mul(1.35).add(vec3(0.005, 0.0028, 0.0016)).mul(mix(vec3(0.75), vec3(1.35, 1.15, 1), tip)), color) as V3;
    // Both sides of a card belong to the same round head.
    normal = select(strands, normal.mul(faceDirection), normal) as V3;
    // Between the strands one sees through, more and more towards their tips.
    const thin = smoothstep(0.16, 0, tip).mul(0.5).add(tip.mul(tip).mul(0.68)).add(0.1), soft = picture.w.fwidth().mul(0.7).add(0.04), there = smoothstep(thin.sub(soft), thin.add(soft), picture.w).max(select(tip.lessThan(0.004), 1, 0)) as F;
    m.maskNode = strands.not().or(there.greaterThan(interleavedGradientNoise(screenCoordinate.xy)));
    // The cornea bulges, so the light in the eye is a small sharp point.
    const bulge = smoothstep(0.62, 0.3, at.length()).mul(eye).mul(0.35) as F;
    normal = normal.add(vec3(at.x, at.y, 0).mul(bulge)).normalize() as V3;
  }
  m.colorNode = color;
  // Strands have a shine of their own (`StrandLighting`); a mirror of the sky on top would turn them grey.
  m.roughnessNode = hero ? select(strands, 1, rough.clamp(0.05, 1)) : rough.clamp(0.05, 1);
  m.metalnessNode = surface.y.mul(skin.oneMinus());
  m.normalNode = normal;
  if (position) m.positionNode = position;
  return m;
}

/** uv = position on the front of the eyeball, -1..1. */
function eyeball(at: Node<'vec2'>, color: V3): V3 {
  const r = at.length(), angle = at.y.atan(at.x), rays = angle.mul(23).sin().mul(angle.mul(37).add(1).sin()).mul(0.22).add(1);
  const inside = smoothstep(0.2, 0.46, r) as F;
  const iris = color.mul(inside.mul(0.9).add(0.75)).mul(rays).mul(smoothstep(0.52, 0.41, r).mul(0.75).add(0.25)) as V3;
  const white = mix(vec3(0.62, 0.57, 0.53), vec3(0.55, 0.36, 0.31), smoothstep(0.6, 1.0, at.x.abs()).mul(0.7)) as V3;
  const eye = mix(iris, white, smoothstep(0.47, 0.54, r)) as V3;
  // Lashes and lid throw a shadow on the upper part.
  return eye.mul(smoothstep(0.17, 0.21, r).mul(0.97).add(0.03)).mul(smoothstep(0.62, 0.1, at.y).mul(0.55).add(0.45)) as V3;
}
