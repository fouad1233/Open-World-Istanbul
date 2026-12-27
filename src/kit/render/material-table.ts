import { DataTexture, FloatType, NearestFilter, RGBAFormat, type Node } from 'three/webgpu';
import { attribute, ivec2, sRGBTransferEOTF, textureLoad, uv, varying } from 'three/tsl';
import { LOOSE_TEXTURES, MATERIALS, TEXTURE_IDS, TEXTURE_PANES } from '../materials/table.ts';

const ROWS = 3;
let table: DataTexture | null = null;

/** Material constants, one column per entry of the table, `ROWS` texels high. */
function materialTable(): DataTexture {
  if (table) return table;
  const w = MATERIALS.length;
  const data = new Float32Array(w * ROWS * 4);
  MATERIALS.forEach((m, i) => {
    const panes = TEXTURE_PANES[m.texture] ?? [0, 0];
    data.set([TEXTURE_IDS.indexOf(m.texture), m.metres, m.roughness, m.metalness], i * 4);
    data.set([m.bump, m.emissive, m.glow === 'night' ? 1 : 0, m.lit], (w + i) * 4);
    // Cloth has no loose layer, so one number carries both without another varying.
    data.set([LOOSE_TEXTURES.has(m.texture) ? 1 : -m.thin, panes[0], panes[1], m.shade], (w * 2 + i) * 4);
  });
  table = new DataTexture(data, w, ROWS, RGBAFormat, FloatType);
  table.magFilter = table.minFilter = NearestFilter;
  table.needsUpdate = true;
  return table;
}

/** What the vertices of a model say about the surface, ready for the fragment stage. */
export interface VertexSurface {
  layer: Node<'int'>;
  /** Texture coordinates in repeats of the layer. */
  repeat: Node<'vec2'>;
  /** Table index without the glow seed. */
  index: Node<'float'>;
  roughness: Node<'float'>;
  metalness: Node<'float'>;
  bump: Node<'float'>;
  emissive: Node<'float'>;
  nightOnly: Node<'float'>;
  lit: Node<'float'>;
  loose: Node<'float'>;
  /** 0..1 part of the sunlight that comes out on the other side. */
  thin: Node<'float'>;
  panes: Node<'vec2'>;
  /** Part of the tint that reflects light. */
  shade: Node<'float'>;
  /** Fraction of the `material` attribute: 0 = none, otherwise one number per pane (`glowSeeds`). */
  seed: Node<'float'>;
  /** Linear tint. */
  tint: Node<'vec3'>;
  /** Ambient occlusion baked into the vertices. */
  ao: Node<'float'>;
}

/** Reads the `material` and `color` attributes and the table once per vertex. */
export function vertexSurface(): VertexSurface {
  const raw = attribute<'float'>('material', 'float');
  const row = (y: number) => varying(textureLoad(materialTable(), ivec2(raw.toInt(), y)));
  const [a, b, c] = [row(0), row(1), row(2)];
  const color = attribute<'vec4'>('color', 'vec4');
  return {
    // The sum of three equal corners can land just under the integer.
    layer: a.x.add(0.5).toInt(), repeat: varying(uv().div(textureLoad(materialTable(), ivec2(raw.toInt(), 0)).y)),
    index: varying(raw.floor()), roughness: a.z, metalness: a.w,
    bump: b.x, emissive: b.y, nightOnly: b.z, lit: b.w,
    loose: c.x.max(0), thin: c.x.negate().max(0), panes: c.yz, shade: c.w, seed: varying(raw.fract()),
    tint: varying(sRGBTransferEOTF(color.rgb) as Node<'vec3'>), ao: varying(color.a),
  };
}
