/**
 * OWC, the one binary container of the project: named, typed, compressed columns plus JSON metadata.
 * Map tiles, the road graph and the far city all use it; the format is described in docs/world-format.md
 * and the writer lives in tools/geo/owi_geo/columns.py.
 *
 *   gzip( "OWC1" | u32 headerBytes | header JSON | padding to 4 | column data, each padded to 4 )
 *
 * This file has no imports, so the game, workers and plain Node tools can all load it.
 */
export type ColumnType = 'u8' | 'i8' | 'u16' | 'i16' | 'u32' | 'i32' | 'f32';
export type ColumnArray = Uint8Array | Int8Array | Uint16Array | Int16Array | Uint32Array | Int32Array | Float32Array;

export interface ColumnInfo {
  name: string;
  type: ColumnType;
  /** Number of values. */
  count: number;
  /** Byte position after the header. */
  at: number;
  /** `delta`: difference to the value `stride` places earlier. `grid`: gradient predictor in rows of `stride`. */
  codec?: 'delta' | 'grid';
  stride?: number;
  /** Bytes of all values are stored lowest byte first, plane after plane; compresses far better. */
  planes?: 1;
  /** Decoded value = stored * scale + offset, as Float32Array. */
  scale?: number;
  offset?: number;
}

export interface Columns<Meta = Record<string, unknown>> {
  meta: Meta;
  /** Throws when the column is missing. */
  get(name: string): ColumnArray;
  /** Same, for columns that carry a scale or are f32. */
  floats(name: string): Float32Array;
  has(name: string): boolean;
  readonly info: readonly ColumnInfo[];
}

const TYPES = {
  u8: Uint8Array, i8: Int8Array, u16: Uint16Array, i16: Int16Array, u32: Uint32Array, i32: Int32Array, f32: Float32Array,
} as const;

function restore(info: ColumnInfo, source: Uint8Array): ColumnArray {
  const Type = TYPES[info.type];
  const width = Type.BYTES_PER_ELEMENT, n = info.count;
  const out = new Type(n);
  const bytes = new Uint8Array(out.buffer);
  if (info.planes) for (let p = 0, k = 0; p < width; p++) for (let i = p; i < bytes.length; i += width) bytes[i] = source[k++];
  else bytes.set(source);
  if (info.codec === 'delta') {
    const s = info.stride ?? 1;
    for (let i = s; i < n; i++) out[i] += out[i - s];
  } else if (info.codec === 'grid') {
    const s = info.stride!;
    for (let i = 1; i < n; i++) {
      const left = i % s ? out[i - 1] : 0, up = i >= s ? out[i - s] : 0;
      out[i] += i % s ? (i >= s ? left + up - out[i - s - 1] : left) : up;
    }
  }
  return out;
}

/** Reads an uncompressed container. Columns are decoded when they are first used. */
export function readColumns<Meta = Record<string, unknown>>(buffer: ArrayBuffer): Columns<Meta> {
  const view = new DataView(buffer);
  if (view.byteLength < 8 || view.getUint32(0, true) !== 0x3143574f) throw new Error('Not an OWC file');
  const headerBytes = view.getUint32(4, true);
  const header = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 8, headerBytes))) as { meta: Meta; columns: ColumnInfo[] };
  const base = (8 + headerBytes + 3) & ~3;
  const infos = new Map(header.columns.map((c) => [c.name, c]));
  const raw = new Map<string, ColumnArray>(), scaled = new Map<string, Float32Array>();
  const find = (name: string): ColumnInfo => {
    const info = infos.get(name);
    if (!info) throw new Error(`Column "${name}" is missing; available: ${[...infos.keys()].join(', ')}`);
    return info;
  };
  const get = (name: string): ColumnArray => {
    let a = raw.get(name);
    if (!a) {
      const info = find(name);
      raw.set(name, (a = restore(info, new Uint8Array(buffer, base + info.at, info.count * TYPES[info.type].BYTES_PER_ELEMENT))));
    }
    return a;
  };
  return {
    meta: header.meta,
    info: header.columns,
    has: (name) => infos.has(name),
    get,
    floats: (name) => {
      const info = find(name);
      if (info.type === 'f32' && info.scale === undefined) return get(name) as Float32Array;
      let f = scaled.get(name);
      if (!f) {
        const a = get(name), k = info.scale ?? 1, o = info.offset ?? 0;
        f = new Float32Array(a.length);
        for (let i = 0; i < a.length; i++) f[i] = a[i] * k + o;
        scaled.set(name, f);
      }
      return f;
    },
  };
}

/** Undoes gzip with the browser's (or Node's) own decompressor. Plain containers pass through. */
export async function gunzip(data: ArrayBuffer): Promise<ArrayBuffer> {
  const head = new Uint8Array(data, 0, 2);
  if (head[0] !== 0x1f || head[1] !== 0x8b) return data;
  return new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
}

export async function openColumns<Meta = Record<string, unknown>>(data: ArrayBuffer): Promise<Columns<Meta>> {
  return readColumns<Meta>(await gunzip(data));
}
