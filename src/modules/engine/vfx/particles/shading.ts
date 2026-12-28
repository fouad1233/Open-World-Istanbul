import { DataTexture, DepthTexture, FloatType, LinearFilter, LinearMipmapLinearFilter, RepeatWrapping, RGBAFormat, UnsignedByteType, UnsignedIntType, Vector3, Vector4, type Node } from 'three/webgpu';
import { Fn, mix, screenUV, uniform, uniformArray, vec2, vec3, vec4, viewportDepthTexture } from 'three/tsl';
import { uploadOnce } from '@kit/render/upload-once.ts';
import { COLUMNS, ROWS } from '../atlas/cells.ts';
import type { Sheet } from '../atlas/paint.ts';
import { encodeStyles, STYLE_ROWS } from './styles.ts';

/** Everything the particle, decal and skid materials share. */
export class Shading {
  /** Style table on the processor; the same numbers go to the shaders. */
  readonly table = encodeStyles();
  readonly now = uniform(0);
  /** Radiance of a white wall that faces the sun. */
  readonly sun = uniform(new Vector3(1, 0.96, 0.88));
  readonly sunDirection = uniform(new Vector3(0.4, 0.8, 0.3));
  /** World size of one pixel at one metre distance. */
  readonly pixel = uniform(0.001);
  /** Share of light that reaches the camera from a world position. Set by the environment, 1 without it. */
  transmittance: (position: Node<'vec3'>) => Node<'vec3'> = () => vec3(1) as unknown as Node<'vec3'>;
  /** Radiance of a white wall that sees only sky. Set by the environment. */
  skyLight: () => Node<'vec3'> = () => vec3(0.35, 0.42, 0.52) as unknown as Node<'vec3'>;
  /** What the opaque part of the scene has written; one copy per picture for all materials. */
  readonly depth: ReturnType<typeof viewportDepthTexture>;
  readonly sprites = blank();
  readonly noise = blank();
  readonly #rows: { element(i: Node<'int'>): Node<'vec4'> };

  constructor(reversedDepth = false) {
    // The copy must have the format of the original, and that depends on the direction of the depth buffer.
    const copy = new DepthTexture(1, 1, reversedDepth ? FloatType : UnsignedIntType);
    // The types do not know the third argument yet.
    this.depth = (viewportDepthTexture as (...args: unknown[]) => ReturnType<typeof viewportDepthTexture>)(screenUV, null, copy);
    const rows: Vector4[] = [];
    for (let i = 0; i < this.table.length; i += 4) rows.push(new Vector4().fromArray(this.table, i));
    this.#rows = uniformArray(rows, 'vec4') as unknown as { element(i: Node<'int'>): Node<'vec4'> };
  }

  /** Row `row` of the style with this number. */
  style(index: Node<'int'>, row: number): Node<'vec4'> {
    return this.#rows.element(index.mul(STYLE_ROWS).add(row) as Node<'int'>).toConst();
  }

  /** Until the sheet arrives from its worker everything is drawn invisible. */
  load(sheet: Sheet): void {
    fill(this.sprites, sheet.sprites, sheet.width, sheet.height);
    fill(this.noise, sheet.noise, sheet.noiseSize, sheet.noiseSize);
    this.noise.wrapS = this.noise.wrapT = RepeatWrapping;
  }

  dispose(): void {
    this.sprites.dispose();
    this.noise.dispose();
  }
}

/** Filtered like the sheet that follows: three writes a shader for the filters it finds, and one built for "nearest" fails or stays blocky. */
function blank(): DataTexture {
  const t = new DataTexture(new Uint8Array(4), 1, 1, RGBAFormat, UnsignedByteType);
  t.magFilter = LinearFilter;
  t.minFilter = LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.needsUpdate = true;
  return t;
}

function fill(t: DataTexture, data: Uint8Array<ArrayBuffer>, width: number, height: number): void {
  t.dispose();
  t.image = { data, width, height };
  uploadOnce(t).needsUpdate = true;
}

/** Sheet coordinates of a point 0..1 inside a cell. */
export function cellUv(cell: Node<'float'>, at: Node<'vec2'>): Node<'vec2'> {
  const inside = at.clamp(0.01, 0.99);
  return vec2(cell.mod(COLUMNS).add(inside.x), cell.div(COLUMNS).floor().add(inside.y)).div(vec2(COLUMNS, ROWS)) as Node<'vec2'>;
}

/** Light of hot gas: 0 = no more light, 0.3 = dark red, 0.6 = orange, 1 = pale yellow. */
export const fireColor = Fn(([heat]: [Node<'float'>]) => {
  const h = heat.clamp(0, 1).toConst();
  const cool = mix(vec3(0.1, 0.006, 0), vec3(0.78, 0.13, 0.012), h.smoothstep(0.02, 0.45));
  return mix(cool, vec3(1, 0.52, 0.17), h.smoothstep(0.4, 1)).mul(h.mul(h).mul(1.15));
}) as unknown as (heat: Node<'float'>) => Node<'vec3'>;

/** Four numbers 0..1 out of one. */
export function scramble(seed: Node<'float'>, salt = 0): Node<'vec4'> {
  const s = seed.add(salt * 0.37);
  return vec4(s.mul(91.7).add(0.31).fract(), s.mul(313.3).add(0.77).fract(), s.mul(757.1).add(0.13).fract(), s.mul(1571.9).add(0.51).fract()) as unknown as Node<'vec4'>;
}

export function unpackColor(packed: Node<'float'>): Node<'vec3'> {
  return vec3(packed.div(65536).floor(), packed.div(256).floor().mod(256), packed.mod(256)).div(255) as Node<'vec3'>;
}

/** rgb = light of lamps, a = share of the sun. Counterpart of `packLight`. */
export function unpackLight(packed: Node<'float'>, range: number): { lamps: Node<'vec3'>; sun: Node<'float'> } {
  const root = vec3(packed.div(131072).floor(), packed.div(1024).floor().mod(128), packed.div(8).floor().mod(128)).div(127).toConst();
  return { lamps: root.mul(root).mul(range) as Node<'vec3'>, sun: packed.mod(8).div(7) as Node<'float'> };
}
