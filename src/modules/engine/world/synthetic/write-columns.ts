/** Writes the project's binary container without compression; the counterpart of `core/columns`. */
type Column = Uint8Array | Int8Array | Uint16Array | Int16Array | Uint32Array | Int32Array | Float32Array;

const NAMES = new Map<unknown, string>([[Uint8Array, 'u8'], [Int8Array, 'i8'], [Uint16Array, 'u16'], [Int16Array, 'i16'], [Uint32Array, 'u32'], [Int32Array, 'i32'], [Float32Array, 'f32']]);
const pad = (n: number): number => (n + 3) & ~3;

export function writeColumns(meta: unknown, columns: Record<string, Column>): ArrayBuffer {
  let at = 0;
  const infos = Object.entries(columns).map(([name, c]) => {
    const info = { name, type: NAMES.get(c.constructor), count: c.length, at };
    at += pad(c.byteLength);
    return info;
  });
  const header = new TextEncoder().encode(JSON.stringify({ meta, columns: infos }));
  const base = pad(8 + header.length), out = new Uint8Array(base + at), view = new DataView(out.buffer);
  view.setUint32(0, 0x3143574f, true);
  view.setUint32(4, header.length, true);
  out.set(header, 8);
  Object.values(columns).forEach((c, i) => out.set(new Uint8Array(c.buffer, c.byteOffset, c.byteLength), base + infos[i].at));
  return out.buffer;
}
