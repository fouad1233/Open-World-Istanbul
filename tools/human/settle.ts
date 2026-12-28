/**
 * node --experimental-strip-types tools/human/settle.ts [--file people.bin.gz] [--only jacket,coat] [--inner undershirt]
 *
 * Last step after `build.py --pack`: puts every outfit on moving bodies and corrects how the lower layer gives way below the upper one.
 * `stack.py` knows one pose only. Here each pair of layers is looked at in all poses of `POSES`, from all sides:
 * 1. what comes through moves inwards, 2. triangles of the inner layer that nobody ever sees are marked as hidden.
 * It changes `zones`, the order of the triangles and `under` in the file, nothing else. Run it once on a freshly packed file: every run may move a layer further.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { gunzipSync, gzipSync } from 'node:zlib';
import { parsePeople, type PartAsset, type PeopleAsset } from '../../src/kit/person/asset.ts';
import { armOf, FOLDED, HIGH, limbOf, matricesOf, outwards, SAMPLES, Sheets, skinned, type Skinned } from '../../src/kit/person/dev/layering.ts';
import { AIR, canonical, inverseBind, moved, normals } from '../../src/kit/person/mixer.ts';
import { boneIndex } from '../../src/kit/person/skeleton.ts';

type Packed = [offset: number, rows: number, columns: number, size: number];

const { values: options } = parseArgs({ options: { inner: { type: 'string', default: '' }, file: { type: 'string', default: 'public/characters/people.bin.gz' }, only: { type: 'string', default: '' } } });
const raw = new Uint8Array(gunzipSync(readFileSync(options.file))), asset = parsePeople(raw), only = options.only.split(',').filter(Boolean);
const BOTTOMS = ['jeans', 'trousers', 'shorts', 'shalwar', 'skirt', 'long_skirt'], LONG = ['robe', 'coat', 'dress'], WIDE = ['shalwar', 'skirt', 'long_skirt'];
/** Clear space below the upper layer, and the most that a vertex may move here, metres. */
const GAP = 0.003, MOST = 0.045;
/** Parts that stay as `stack.py` left them: skin (a face is finer than the pictures here, neck and shins soon get too thin), and what lies on it. */
const CLOSE = ['head', 'arms', 'legs', 'headscarf', 'shirt', 'tucked_shirt', 'dickey', 'belt'];
/** The neckband of a shirt lies on the skin. */
const THROAT = 0.003;
/** A coat is open so far that the chest would show through a shirt that moves more. */
const THIN = 0.012;
/** A player sees these bodies in every pose; the others are looked at standing, walking and sitting. */
const PLAYERS = /\/young\//, FEW = [0, 3, 10];
/** Poses in which somebody looks below the clothes. */
const LOOKED = [0, 1, 2, 5, 7, 10, 11, 13, 14], MOVED = [0, 1, 2, 4, 6, 8, 10, 11, 12, 13, 14];
const PIXEL = 0.008;

/** From where people are looked at; nobody looks up below a coat. */
const DIRECTIONS: [number, number][] = [[0, 0], ...[-15, 15, 45, 70].flatMap((pitch) => Array.from({ length: pitch === 70 ? 4 : 8 }, (_, i): [number, number] => [(i * 360) / (pitch === 70 ? 4 : 8) + pitch, pitch]))].map(([a, b]) => [(a! * Math.PI) / 180, (b! * Math.PI) / 180]);

interface Body { axis: number; mix: Float32Array; matrices: Float32Array[]; poses: number[] }
const bodies: Body[] = asset.shapes.map((name, i) => {
  const bind = Float32Array.from(asset.joints[i]!), body = { joints: canonical(bind, asset), inverseBind: inverseBind(bind, asset) }, matrices = matricesOf(body);
  return { axis: bind[boneIndex.neck * 3 + 2]!, mix: Float32Array.from(asset.coefficients[i]!), matrices, poses: PLAYERS.test(name) ? MOVED : FEW };
});

/** One part on one body before skinning, with normals. */
function lay(part: PartAsset, body: Body, lod: 0 | 1 | 2, shift: Float32Array | null, air: number): { x: Float32Array; n: Float32Array } {
  const x = moved(part, body.mix, null), all = { vertices: Uint16Array.from({ length: part.count }, (_, i) => i), index: part.levels[lod]!.index };
  if (shift) for (let i = 0; i < x.length; i++) x[i] = x[i]! + shift[i]!;
  const smooth = normals(part, all, x), n = new Float32Array(x.length);
  for (let v = 0; v < part.count; v++) for (let k = 0; k < 3; k++) {
    n[v * 3 + k] = smooth[part.weld[v]! * 3 + k]!;
    x[v * 3 + k] = x[v * 3 + k]! + n[v * 3 + k]! * air;
  }
  return { x, n };
}

const dressed = (part: PartAsset, l: { x: Float32Array; n: Float32Array }, m: Float32Array): Skinned => skinned(l.x, l.n, 3, part.joint, part.weight, m);

const W = 320, H = 320, depthIn = new Float32Array(W * H), depthOut = new Float32Array(W * H), idIn = new Int32Array(W * H), idOut = new Int32Array(W * H);
const faceNormal = (x: Float32Array, index: Uint16Array, t: number): [number, number, number] => {
  const a = index[t * 3]! * 3, b = index[t * 3 + 1]! * 3, c = index[t * 3 + 2]! * 3, u = [0, 1, 2].map((k) => x[b + k]! - x[a + k]!), v = [0, 1, 2].map((k) => x[c + k]! - x[a + k]!);
  const n = [u[1]! * v[2]! - u[2]! * v[1]!, u[2]! * v[0]! - u[0]! * v[2]!, u[0]! * v[1]! - u[1]! * v[0]!], l = Math.hypot(...n) || 1;
  return [n[0]! / l, n[1]! / l, n[2]! / l];
};

/** Draws triangles into a depth picture (larger = nearer) seen from direction (yaw, pitch). `front`: without the inside of the cloth, which the body fills. */
function draw(x: Float32Array, index: Uint16Array, centre: readonly number[], [yaw, pitch]: readonly [number, number], depth: Float32Array, id: Int32Array, front: boolean): void {
  depth.fill(-9);
  id.fill(-1);
  const n = x.length / 3, sx = new Float32Array(n), sy = new Float32Array(n), sz = new Float32Array(n), cy = Math.cos(yaw), syaw = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch);
  for (let v = 0; v < n; v++) {
    const a = x[v * 3]! - centre[0]!, b = x[v * 3 + 1]! - centre[1]!, c = x[v * 3 + 2]! - centre[2]!, r = a * cy - c * syaw, f = a * syaw + c * cy;
    sx[v] = r / PIXEL + W / 2;
    sy[v] = (b * cp - f * sp) / PIXEL + H / 2;
    sz[v] = f * cp + b * sp;
  }
  for (let i = 0; i < index.length; i += 3) {
    const a = index[i]!, b = index[i + 1]!, c = index[i + 2]!, ax = sx[a]!, ay = sy[a]!, ux = sx[b]! - ax, uy = sy[b]! - ay, vx = sx[c]! - ax, vy = sy[c]! - ay, area = ux * vy - vx * uy;
    if (Math.abs(area) < 1e-6 || (front && area < 0)) continue;
    const x0 = Math.max(0, Math.ceil(Math.min(ax, sx[b]!, sx[c]!))), x1 = Math.min(W - 1, Math.floor(Math.max(ax, sx[b]!, sx[c]!))), y0 = Math.max(0, Math.ceil(Math.min(ay, sy[b]!, sy[c]!))), y1 = Math.min(H - 1, Math.floor(Math.max(ay, sy[b]!, sy[c]!)));
    for (let y = y0; y <= y1; y++) for (let px = x0; px <= x1; px++) {
      const qx = px - ax, qy = y - ay, s = (qx * vy - vx * qy) / area, t = (ux * qy - qx * uy) / area;
      if (s < 0 || t < 0 || s + t > 1) continue;
      const z = sz[a]! + s * (sz[b]! - sz[a]!) + t * (sz[c]! - sz[a]!), o = y * W + px;
      if (z > depth[o]!) {
        depth[o] = z;
        id[o] = i / 3;
      }
    }
  }
}

/** Triangles of the inner part that nobody sees. `slack`: metres that the inner layer may come through and still counts as covered. */
function unseen(inner: PartAsset, outer: PartAsset, lod: 0 | 1, shift: Float32Array | null, slack: number): Uint8Array {
  const index = inner.levels[lod]!.index, outerIndex = outer.levels[lod]!.index, seen = new Uint8Array(index.length / 3), hits = new Map<number, number>();
  for (const body of bodies) {
    if (body.poses === FEW) continue;
    const li = lay(inner, body, lod, shift, 0), lo = lay(outer, body, lod, null, AIR[lod]);
    for (const p of lod === 0 ? LOOKED : LOOKED.filter((_, i) => i % 2 === 1)) {
      const a = dressed(inner, li, body.matrices[p]!).position, b = dressed(outer, lo, body.matrices[p]!).position, low = [9, 9, 9], high = [-9, -9, -9];
      for (const t of outerIndex) for (let k = 0; k < 3; k++) [low[k], high[k]] = [Math.min(low[k]!, b[t * 3 + k]!), Math.max(high[k]!, b[t * 3 + k]!)];
      const centre = [0, 1, 2].map((k) => (low[k]! + high[k]!) / 2), na = new Map<number, [number, number, number]>(), nb = new Map<number, [number, number, number]>();
      for (const d of DIRECTIONS) {
        hits.clear();
        draw(a, index, centre, d, depthIn, idIn, true);
        draw(b, outerIndex, centre, d, depthOut, idOut, false);
        for (let o = 0; o < W * H; o++) {
          const t = idIn[o]!, u = idOut[o]!;
          if (t < 0 || seen[t] || (u >= 0 && depthOut[o]! >= depthIn[o]!)) continue;
          if (u >= 0 && depthIn[o]! - depthOut[o]! < slack) {
            let n = na.get(t), m = nb.get(u);
            if (!n) na.set(t, (n = faceNormal(a, index, t)));
            if (!m) nb.set(u, (m = faceNormal(b, outerIndex, u)));
            if (n[0] * m[0] + n[1] * m[1] + n[2] * m[2] > 0.3) continue;
          }
          // A single pixel is a crack between two triangles.
          const h = (hits.get(t) ?? 0) + 1;
          hits.set(t, h);
          if (h > 2) seen[t] = 1;
        }
      }
    }
  }
  // One more ring, so no edge ever shows.
  const near = new Uint8Array(inner.count);
  for (let i = 0; i < index.length; i++) if (seen[(i / 3) | 0]) near[inner.weld[index[i]!]!] = 1;
  const out = new Uint8Array(seen.length);
  for (let t = 0; t < out.length; t++) out[t] = [0, 1, 2].some((k) => near[inner.weld[index[t * 3 + k]!]!]) ? 0 : 1;
  return out;
}

/** Moves what comes through inwards, in the same way on all bodies. Returns the metres that stay outside. */
function pull(inner: PartAsset, outer: PartAsset, shift: Float32Array, deep: number): { before: number; after: number } {
  const bottom = BOTTOMS.includes(inner.name), start = Float32Array.from(shift), armIn = armOf(inner.joint, inner.weight), armOut = armOf(outer.joint, outer.weight), limb = limbOf(inner.joint, inner.weight), n = inner.count, { weld } = inner;
  const free = new Uint8Array(n).fill(1);
  // A collar lies on top of whatever is worn over the rest.
  let at = 0;
  for (const [zone, , triangles] of inner.levels[0]!.zones) {
    if (zone === 3) for (let i = at; i < at + triangles * 3; i++) free[weld[inner.levels[0]!.index[i]!]!] = 0;
    at += triangles * 3;
  }
  let before = 0, after = 0;
  const most = outer.name === 'robe' && bottom ? 0.03 : bottom && !WIDE.includes(inner.name) ? 0.015 : outer.name === 'coat' ? THIN : MOST;
  for (let round = 0; round < 4; round++) {
    const need = new Float32Array(n), way = new Float32Array(n * 3), next = new Map<number, Set<number>>();
    let worst = 0;
    for (const lod of [0, 1, 2] as const) {
      const index = inner.levels[lod]!.index, outerIndex = outer.levels[lod]!.index;
      if (!outerIndex.length) continue;
      for (let i = 0; i < index.length; i += 3) for (let k = 0; k < 3; k++) {
        const v = weld[index[i + k]!]!, s = next.get(v) ?? new Set<number>();
        s.add(weld[index[i + ((k + 1) % 3)]!]!).add(weld[index[i + ((k + 2) % 3)]!]!);
        next.set(v, s);
      }
      for (const body of bodies) {
        const li = lay(inner, body, lod, shift, 0), lo = lay(outer, body, lod, null, AIR[lod]);
        li.n = outwards(index, 0, index.length, weld, li.x, li.n, 3, limb, body.axis);
        let lowest = 9;
        for (let i = 1; i < lo.x.length; i += 3) lowest = Math.min(lowest, lo.x[i]! - 0.04);
        for (let i = 0; i < li.n.length; i++) way[i] = way[i]! + li.n[i]!;
        for (const p of lod === 2 ? FEW : body.poses) {
          if (bottom && outer.name !== 'robe' && FOLDED.includes(p)) continue;
          const a = dressed(inner, li, body.matrices[p]!), b = dressed(outer, lo, body.matrices[p]!), sheets = new Sheets(outerIndex, 0, outerIndex.length, b.position, armOut);
          for (let i = 0; i < index.length; i += 3) for (const w of li.x[index[i]! * 3 + 1]! < lowest ? [] : SAMPLES) {
            const q = [0, 0, 0], d = [0, 0, 0];
            let arm = 0;
            for (let c = 0; c < 3; c++) {
              const v = index[i + c]!;
              arm += w[c]! * armIn[v]!;
              for (let k = 0; k < 3; k++) {
                q[k] = q[k]! + w[c]! * a.position[v * 3 + k]!;
                d[k] = d[k]! + w[c]! * a.normal[v * 3 + k]!;
              }
            }
            const l = Math.hypot(d[0]!, d[1]!, d[2]!) || 1, out = sheets.outside(q[0]!, q[1]!, q[2]!, d[0]! / l, d[1]! / l, d[2]! / l, arm, deep, HIGH);
            if (!(out > -GAP)) continue;
            for (let c = 0; c < 3; c++) {
              const v = weld[index[i + c]!]!;
              if (w[c]! === 0 || !free[v]) continue;
              need[v] = Math.max(need[v]!, out + GAP);
              if (lod < 2) worst = Math.max(worst, out);
            }
          }
        }
      }
    }
    if (round === 0) before = worst;
    after = worst;
    if (round === 3 || !need.some((x) => x > 0.0004)) break;
    const fixed = need.map((x) => (x > 0 ? 1 : 0));
    let move = need;
    // Neighbours follow, so there is no step at the edge.
    for (let k = 0; k < 4; k++) {
      const m = Float32Array.from(move);
      for (const [v, around] of next) if (!fixed[v] && free[v]) m[v] = (0.75 * [...around].reduce((s, u) => s + move[u]!, 0)) / around.size;
      move = m;
    }
    for (let v = 0; v < n; v++) {
      const r = weld[v]!, o = r * 3, l = Math.hypot(way[o]!, way[o + 1]!, way[o + 2]!) || 1, p = v * 3;
      for (let k = 0; k < 3; k++) shift[p + k] = shift[p + k]! - (way[o + k]! / l) * move[r]!;
      const far = Math.hypot(shift[p]! - start[p]!, shift[p + 1]! - start[p + 1]!, shift[p + 2]! - start[p + 2]!);
      const limit = inner.name === 'undershirt' && inner.position[p + 1]! > throat && Math.hypot(inner.position[p]!, inner.position[p + 2]! - spine) < 0.085 ? THROAT : most;
      if (far > limit) for (let k = 0; k < 3; k++) shift[p + k] = start[p + k]! + ((shift[p + k]! - start[p + k]!) * limit) / far;
    }
  }
  return { before, after };
}

/** Means of all bodies, metres: height where the neckband begins, z of the neck. */
const throat = asset.joints.reduce((sum, j) => sum + j[boneIndex.neck * 3 + 1]!, 0) / asset.joints.length - 0.06, spine = bodies.reduce((sum, b) => sum + b.axis, 0) / bodies.length;

interface Change { bits: Uint32Array[]; shifts: Map<number, Float32Array> }
const changes = new Map<string, Change>();
for (const inner of asset.parts.values()) inner.under.forEach(({ outer: name, shift: old }, bit) => {
  if ((options.inner && inner.name !== options.inner)) return;
  if (name === 'headscarf' || BOTTOMS.includes(name) || (only.length && !only.includes(name))) return;
  const outer = asset.parts.get(name)!, long = LONG.includes(name) && BOTTOMS.includes(inner.name), clock = process.cpuUsage().user;
  let change = changes.get(inner.name);
  if (!change) {
    const bits = inner.levels.map((l) => Uint32Array.from(l.zones.flatMap(([, covers, triangles]) => new Array<number>(triangles).fill(covers))));
    changes.set(inner.name, (change = { bits, shifts: new Map() }));
  }
  if (CLOSE.includes(inner.name)) {
    if (!old || name !== 'apron') return;
    // The strap around the neck hangs loose above the shirt: pressed down there, the shirt let the nape through.
    const loose = Float32Array.from(old), shoulders = throat - 0.06;
    for (let i = 0; i < loose.length; i += 3) if (inner.position[i + 1]! > shoulders) loose.fill(0, i, i + 3);
    change.shifts.set(bit, loose);
    return;
  }
  const shift = old ? Float32Array.from(old) : new Float32Array(inner.count * 3), slack = long ? 0.12 : 0.03;
  const { before, after } = pull(inner, outer, shift, 0.03), hidden = ([0, 1] as const).map((lod) => {
    // Short clothes hide only the waist of trousers, and `stack.py` found that already.
    const same = Uint8Array.from(change.bits[lod]!, (b) => (b >> bit) & 1);
    if ((BOTTOMS.includes(inner.name) && !long)) return same;
    const out = unseen(inner, outer, lod, shift, slack);
    return long ? out.map((x, t) => x | same[t]!) : out;
  });
  hidden.forEach((h, lod) => h.forEach((x, t) => (change.bits[lod]![t] = (change.bits[lod]![t]! & ~(1 << bit)) | (x << bit))));
  change.shifts.set(bit, shift);
  const share = hidden.map((h) => `${Math.round((h.reduce((a, b) => a + b, 0) / Math.max(1, h.length)) * 100)} %`).join(' / ');
  console.log(`${name} over ${inner.name}: hides ${share}, came through ${(before * 1000).toFixed(1)} mm, now ${(after * 1000).toFixed(1)} mm, ${((process.cpuUsage().user - clock) / 1e6).toFixed(1)} s`);
});

/** Writes the file again: unchanged arrays are copied byte by byte. */
function pack(people: PeopleAsset): Uint8Array {
  const length = new DataView(raw.buffer, raw.byteOffset).getUint32(4, true), head = JSON.parse(new TextDecoder().decode(raw.subarray(8, 8 + length))) as { parts: Record<string, Record<string, unknown>> };
  const body = raw.subarray(8 + length), chunks: Uint8Array[] = [];
  let at = 0;
  const put = (bytes: Uint8Array): number => { chunks.push(bytes); at += bytes.length; return at - bytes.length; };
  const keep = (p: Packed | null): Packed | null => p && [put(body.subarray(p[0], p[0] + p[1] * p[2] * p[3])), p[1], p[2], p[3]];
  const fresh = (values: ArrayLike<number>, columns: number): Packed => {
    const rows = values.length / columns, bytes = new Uint8Array(values.length * 2);
    for (let c = 0, i = 0; c < columns; c++) for (let r = 0, last = 0; r < rows; r++, i++) {
      const v = values[r * columns + c]!, d = v - last, z = d < 0 ? -2 * d - 1 : 2 * d;
      if (z > 65535) throw new Error('value does not fit into two bytes');
      bytes[i] = z & 255;
      bytes[values.length + i] = z >> 8;
      last = v;
    }
    return [put(bytes), rows, columns, 2];
  };
  for (const [name, p] of Object.entries(head.parts)) {
    const part = people.parts.get(name)!, change = changes.get(name);
    for (const key of ['position', 'shift', 'uv', 'weld', 'joint', 'weight', 'tone']) p[key] = keep(p[key] as Packed);
    (p.level as { index: Packed | null; zones: number[][] }[]).forEach((l, lod) => {
      const { index, zones } = part.levels[lod]!;
      if (!change || !index.length) {
        l.index = keep(l.index);
        return;
      }
      const zone = zones.flatMap(([z, , triangles]) => new Array<number>(triangles).fill(z)), groups = new Map<string, number[]>();
      zone.forEach((z, t) => { const key = `${z},${change.bits[lod]![t]}`, g = groups.get(key); if (g) g.push(t); else groups.set(key, [t]); });
      const sorted = [...groups].sort(([a], [b]) => a.localeCompare(b, 'en', { numeric: true }));
      l.index = fresh(sorted.flatMap(([, g]) => g.flatMap((t) => [index[t * 3]!, index[t * 3 + 1]!, index[t * 3 + 2]!])), 1);
      l.zones = sorted.map(([key, g]) => [...key.split(',').map(Number), g.length]);
    });
    for (const m of (p.morph ?? []) as [number, number, Packed][]) m[2] = keep(m[2])!;
    (p.under as [string, number, Packed | null][]).forEach((u, bit) => {
      const shift = change?.shifts.get(bit), top = shift ? shift.reduce((a, b) => Math.max(a, Math.abs(b)), 0) : 0;
      if (!shift) u[2] = keep(u[2]);
      else [u[1], u[2]] = top > 0.0004 ? [top / 1000, fresh(Array.from(shift, (x) => Math.round((x / top) * 1000)), 3)] : [0, null];
    });
  }
  let text = JSON.stringify(head);
  text += ' '.repeat((4 - (Buffer.byteLength(text) % 4)) % 4);
  const out = Buffer.concat([Buffer.from('OWIP'), Buffer.from(Uint32Array.of(Buffer.byteLength(text)).buffer), Buffer.from(text), ...chunks]);
  parsePeople(out);
  return gzipSync(out, { level: 9 });
}

const file = pack(asset);
writeFileSync(options.file, file);
console.log(`${(file.length / 1e6).toFixed(2)} MB, ${(process.cpuUsage().user / 1e6).toFixed(0)} s`);
