/** Reads `public/characters/people.bin.gz`; the format is described in `tools/human/pack.py`. */

/** offset, rows, columns, bytes per value */
type Packed = readonly [number, number, number, number];

interface PartHead {
  n: number;
  layer: number;
  position: Packed;
  shift: Packed;
  shiftScale: number[];
  uv: Packed;
  uvScale: number;
  weld: Packed;
  joint: Packed;
  weight: Packed;
  tone: Packed;
  level: { index: Packed | null; zones: [zone: number, covers: number, triangles: number][] }[];
  under: [outer: string, scale: number, shift: Packed | null][];
  morph?: [morph: number, scale: number, data: Packed][];
}

interface Head {
  position: number;
  components: number;
  shapes: string[];
  coefficients: number[][];
  joints: number[][];
  bind: number[][];
  morphs: string[];
  layers: number;
  strands: number;
  plain: number;
  parts: Record<string, PartHead>;
}

export interface PartLevel {
  /** Vertex numbers of the part; triangles are grouped by zone. */
  index: Uint16Array;
  /** `covers`: bit n = nobody sees them when `under[n]` is worn. */
  zones: readonly (readonly [zone: number, covers: number, triangles: number])[];
}

/** One garment, haircut or piece of skin in the bind pose. */
export interface PartAsset {
  readonly name: string;
  readonly count: number;
  readonly layer: number;
  /** count x 3, mean of all bodies, metres. */
  readonly position: Float32Array;
  /** count x components x 3: what one unit of each body component moves. */
  readonly shift: Float32Array;
  readonly uv: Float32Array;
  /** First vertex at the same place: normals are summed there. */
  readonly weld: Uint16Array;
  readonly joint: Uint8Array;
  readonly weight: Uint8Array;
  /** count x 3: brightness, redness, slot. */
  readonly tone: Uint8Array;
  readonly levels: readonly PartLevel[];
  /** Parts that may be worn over this one, and how it gives way below them (metres per vertex). */
  readonly under: readonly { readonly outer: string; readonly shift: Float32Array | null }[];
  /** Displacements of the axes of the face, metres. */
  readonly morphs: readonly { readonly axis: number; readonly delta: Float32Array }[];
}

export interface PeopleAsset {
  readonly components: number;
  /** `male/young/average` ... in the order of `coefficients` and `joints`. */
  readonly shapes: readonly string[];
  readonly coefficients: readonly (readonly number[])[];
  /** 26 x 3 per shape, bind pose. */
  readonly joints: readonly (readonly number[])[];
  /** 26 x 9, column-major: turns the bind pose back to the canonical pose. */
  readonly unbind: readonly (readonly number[])[];
  readonly morphs: readonly string[];
  readonly layers: number;
  readonly parts: ReadonlyMap<string, PartAsset>;
}

/** Undoes the zigzag differences: values by row. */
function unpack(bytes: Uint8Array, [offset, rows, columns, size]: Packed): Int32Array {
  const total = rows * columns, out = new Int32Array(total);
  for (let c = 0, i = 0; c < columns; c++) {
    for (let r = 0, value = 0; r < rows; r++, i++) {
      const z = bytes[offset + i]! | (size === 2 ? bytes[offset + total + i]! << 8 : 0);
      value += z & 1 ? -((z + 1) >> 1) : z >> 1;
      out[r * columns + c] = value;
    }
  }
  return out;
}

function scaled(values: Int32Array, scale: number): Float32Array {
  const out = new Float32Array(values.length);
  for (let i = 0; i < out.length; i++) out[i] = values[i]! * scale;
  return out;
}

export function parsePeople(file: Uint8Array): PeopleAsset {
  const view = new DataView(file.buffer, file.byteOffset, file.byteLength);
  if (view.getUint32(0) !== 0x4f574950) throw new Error('people.bin has an unknown format');
  const length = view.getUint32(4, true);
  const head = JSON.parse(new TextDecoder().decode(file.subarray(8, 8 + length))) as Head;
  const body = file.subarray(8 + length);
  const parts = new Map<string, PartAsset>();
  for (const [name, p] of Object.entries(head.parts)) {
    const raw = unpack(body, p.shift), shift = new Float32Array(raw.length);
    for (let i = 0; i < raw.length; i++) shift[i] = raw[i]! * p.shiftScale[((i / 3) | 0) % head.components]!;
    parts.set(name, {
      name, count: p.n, layer: p.layer, shift,
      position: scaled(unpack(body, p.position), head.position),
      uv: scaled(unpack(body, p.uv), p.uvScale),
      weld: Uint16Array.from(unpack(body, p.weld)),
      joint: Uint8Array.from(unpack(body, p.joint)),
      weight: Uint8Array.from(unpack(body, p.weight)),
      tone: Uint8Array.from(unpack(body, p.tone)),
      levels: p.level.map((l) => ({ index: l.index ? Uint16Array.from(unpack(body, l.index)) : new Uint16Array(0), zones: l.zones })),
      under: p.under.map(([outer, scale, shift]) => ({ outer, shift: shift && scaled(unpack(body, shift), scale) })),
      morphs: (p.morph ?? []).map(([axis, scale, data]) => ({ axis, delta: scaled(unpack(body, data), scale) })),
    });
  }
  return { components: head.components, shapes: head.shapes, coefficients: head.coefficients, joints: head.joints, unbind: head.bind, morphs: head.morphs, layers: head.layers, parts };
}

/** Servers may or may not unpack .gz by themselves. */
export async function inflate(file: Uint8Array<ArrayBuffer>): Promise<Uint8Array> {
  if (file[0] !== 0x1f || file[1] !== 0x8b) return file;
  return new Uint8Array(await new Response(new Blob([file]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
}
