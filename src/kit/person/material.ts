/** One material for skin, hair, cloth and eyes: every vertex knows its palette slot, every person has a row of colours. */
import { DoubleSide, MeshStandardNodeMaterial, PhysicalLightingModel, type LightingModelDirectInput, type Node, type NodeBuilder } from 'three/webgpu';
import { attribute, cross, diffuseColor, float, int, ivec2, mix, normalMap, normalView, positionView, positionViewDirection, select, smoothstep, texture, textureLoad, uv, varying, vec2, vec3, vec4 } from 'three/tsl';
import { globals } from '../render/globals.ts';
import { personLayers } from './layers.ts';
import { palettes } from './palette.ts';
import { OWN_COLOR, SLOTS, type Slot } from './slots.ts';

type F = Node<'float'>;
type V3 = Node<'vec3'>;
type V4 = Node<'vec4'>;

/** Texture layer of the hair; its mask is the height of the strands, not a second colour. */
const STRANDS = 3;

const slotNumber = (slot: Slot): number => SLOTS.indexOf(slot);

/** Skin lets light through: the shadow side starts later and glows red. */
class SkinLighting extends PhysicalLightingModel {
  readonly #skin: F;

  constructor(skin: F) {
    super();
    this.#skin = skin;
  }

  override direct(light: LightingModelDirectInput, builder: NodeBuilder): void {
    super.direct(light, builder);
    const { lightDirection, lightColor, reflectedLight } = light as unknown as { lightDirection: V3; lightColor: V3; reflectedLight: { directDiffuse: V3 } };
    const facing = normalView.dot(lightDirection);
    const around = (width: number): F => facing.add(width).div(1 + width).clamp().pow(2).sub(facing.clamp()).max(0);
    const glow = vec3(around(0.55), around(0.28).mul(0.55), around(0.2).mul(0.4)).mul(0.62 / Math.PI);
    reflectedLight.directDiffuse.addAssign(glow.mul(lightColor).mul(diffuseColor.rgb).mul(this.#skin));
  }
}

class PersonMaterial extends MeshStandardNodeMaterial {
  readonly #skin: F;

  constructor(skin: F) {
    super();
    this.#skin = skin;
  }

  override setupLightingModel(): PhysicalLightingModel {
    return new SkinLighting(this.#skin);
  }
}

export interface PersonMaterialOptions {
  /** Palette row: a uniform for one person, an instanced attribute for a crowd. */
  row: Node<'float'>;
  /** Vertex position of renderers that do their own skinning; assign `normalLocal` inside. Without it three.js skins a SkinnedMesh. */
  position?: Node<'vec3'>;
  /** Vertex data of renderers without `color` and `uv` attributes. `own`: colour and roughness of vertices with the slot `OWN_COLOR`. */
  vertex?: { tone: Node<'vec4'>; uv: Node<'vec2'>; own: Node<'vec4'> };
}

export function personMaterial({ row, position, vertex }: PersonMaterialOptions): MeshStandardNodeMaterial {
  const tone = vertex?.tone ?? (attribute('color', 'vec4') as unknown as V4), slot = tone.w.mul(255).round();
  const entry = (n: F, texel: number): V4 => textureLoad(palettes.texture, ivec2(int(n.mul(2).add(texel)), int(row.add(0.5)))) as unknown as V4;
  const isSlot = (s: Slot): Node<'bool'> => slot.equal(slotNumber(s)) as Node<'bool'>;
  // The second colour: brows and beard on skin, reflective bands on vests, the accent everywhere else.
  const partner = select(isSlot('skin'), float(slotNumber('brow')), select(isSlot('accent'), float(slotNumber('reflective')), float(slotNumber('accent')))) as F;
  const foreign = slot.equal(OWN_COLOR) as Node<'bool'>, of = (n: V4, own: V4 | undefined): V4 => (own ? (select(foreign, own, n) as V4) : n);
  const first = varying(of(entry(slot, 0), vertex && (vec4(vertex.own.rgb, 0) as V4))) as V4, surface = varying(of(entry(slot, 1), vertex && (vec4(vertex.own.w, tone.y, 0, 0) as V4))) as V4, second = varying(entry(partner, 0).rgb) as V3;
  const kind = varying(vec3(select(isSlot('skin'), 1, 0), select(isSlot('iris'), 1, 0), select(isSlot('accent'), 1, 0))) as V3;
  const skin = kind.x, eye = kind.y, brightness = varying(tone.x.div(0.8)) as F, blush = varying(select(isSlot('skin'), tone.y, 0)) as F, layer = varying(tone.z.mul(255)) as F;
  const at = vertex ? (varying(vertex.uv) as Node<'vec2'>) : uv(), plain = layer.greaterThan(200) as Node<'bool'>, elder = skin.mul(surface.z);
  const face = skin.mul(select(plain, 0, 1) as F);
  const picture = texture(personLayers, at).depth(int(select(plain, 0, layer.add(0.5).add(face.mul(elder.round()))) as F)) as unknown as V4;
  const paint = select(plain, vec4(0.5, 0.5, 0.8, 0), picture) as V4;
  // Beard shadow, lips, redness, scalp.
  const masks = texture(personLayers, at).depth(int(2)).mul(face) as unknown as V4;

  const shade = brightness.mul(paint.z.div(0.8)) as F;
  const redness = masks.z.add(blush).clamp() as F;
  // Looks name the skin as it appears in daylight; what it reflects is less, and warmer.
  const base = first.rgb.mul(vec3(0.84, 0.76, 0.7));
  let flesh = mix(base, base.mul(vec3(1.06, 0.74, 0.68)), redness.mul(0.62)) as V3;
  flesh = mix(flesh, flesh.mul(vec3(0.93, 0.56, 0.55)), masks.y.mul(surface.w).add(masks.y.mul(0.35)).clamp()) as V3;
  // A shaved beard is a cool shadow, not hair.
  const stubble = masks.x.mul(first.w), cropped = masks.w.mul(surface.y);
  flesh = mix(flesh, mix(second, flesh.mul(vec3(0.62, 0.66, 0.72)), 0.45), stubble.mul(0.62).add(cropped.mul(0.85)).clamp()) as V3;
  flesh = mix(flesh, second, paint.w.mul(face).mul(0.9)) as V3;
  // Folds of skin are red inside, not grey.
  flesh = flesh.mul(vec3(shade.pow(0.72), shade, shade.pow(1.12))) as V3;

  const cloth = mix(first.rgb, second, paint.w.mul(select(layer.round().equal(STRANDS), 0, 1)).mul(skin.oneMinus())).mul(shade).mul(weave(at, surface.w, plain)) as V3;
  const iris = eyeball(at, first.rgb).mul(brightness) as V3;
  const rim = normalView.dot(positionViewDirection).clamp().oneMinus().pow(3).mul(surface.z).mul(skin.oneMinus()) as F;
  const dry = mix(mix(cloth.add(cloth.mul(0.9).add(0.02).mul(rim)), flesh, skin), iris, eye) as V3;
  const wet = globals.wetness.mul(skin.add(eye).oneMinus()) as F;

  const m = new PersonMaterial(skin);
  m.name = 'person';
  m.side = DoubleSide;
  m.colorNode = dry.mul(wet.mul(0.4).oneMinus());
  const glossy = surface.x.sub(face.mul(masks.z.mul(0.1).add(masks.y.mul(0.14)))) as F;
  // Bands and badges: the mask of a vest switches to glass beads.
  m.roughnessNode = mix(mix(glossy, float(0.4), paint.w.mul(kind.z)), glossy.mul(0.55), wet);
  m.metalnessNode = surface.y.mul(skin.oneMinus());
  const flat = paint.xy.mul(2).sub(1), bump = vec3(flat, flat.dot(flat).oneMinus().max(0.04).sqrt()) as V3;
  m.normalNode = select(plain, normalView, vertex ? bumped(bump, at) : normalMap(bump.mul(0.5).add(0.5)));
  if (position) m.positionNode = position;
  return m;
}

/** `normalMap` for texture coordinates that are no attribute of the geometry. */
function bumped(n: V3, at: Node<'vec2'>): V3 {
  const px = positionView.dFdx(), py = positionView.dFdy(), u = at.dFdx(), v = at.dFdy();
  const a = cross(py, normalView), b = cross(normalView, px), t = a.mul(u.x).add(b.mul(v.x)).toVar(), s = a.mul(u.y).add(b.mul(v.y)).toVar();
  const size = t.dot(t).max(s.dot(s)).max(1e-20).inverseSqrt();
  return t.mul(n.x.mul(size)).add(s.mul(n.y.mul(size))).add(normalView.mul(n.z)).normalize() as V3;
}

/** Threads: fade out before they get smaller than a pixel. */
function weave(at: Node<'vec2'>, kind: F, plain: Node<'bool'>): F {
  const knitted = kind.greaterThan(1.5).and(kind.lessThan(2.5)), denim = kind.greaterThan(2.5);
  const p = at.div(select(knitted, 0.0021, 0.00085) as F), width = p.fwidth(), fade = smoothstep(0.6, 0.2, width.x.max(width.y)) as F;
  const turn = Math.PI * 2, stitch = p.x.mul(turn).cos().mul(p.y.add(p.x.mul(turn).cos().mul(0.35)).mul(turn).cos().mul(0.5).add(0.5));
  const twill = p.x.add(p.y).mul(turn).cos(), plainWeave = p.x.mul(turn).cos().mul(p.y.mul(turn).cos());
  const thread = select(knitted, stitch.mul(0.2), select(denim, twill.mul(0.16), plainWeave.mul(0.08))) as F;
  return select(plain.or(kind.lessThan(0.5)), 1, thread.mul(fade).add(1)) as F;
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
