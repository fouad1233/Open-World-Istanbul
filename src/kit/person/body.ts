/** Look -> one skinned geometry: mixes the bodies, puts the parts on, joins them. */
import { BufferAttribute, BufferGeometry, Sphere, Vector3 } from 'three/webgpu';
import type { CharacterLook } from '@contracts';
import type { PartAsset, PeopleAsset } from './asset.ts';
import { outfitOf, type Worn } from './outfit.ts';
import { BONES, BONE_COUNT } from './skeleton.ts';
import { bodyOf, faceOf, type Body } from './traits.ts';
import { SLOTS, type PersonLod, type PersonShape } from './types.ts';

/** Metres of shoe below the bare foot that the bodies stand on. */
const SOLE = 0.02;

/** Vertices of one part that a level uses, and its triangles counted in them. */
interface Pick {
  readonly vertices: Uint16Array;
  readonly index: Uint16Array;
}

export class BodyBuilder {
  readonly #asset: PeopleAsset;
  readonly #cache = new Map<string, PersonShape>();
  readonly #picks = new Map<string, Pick>();
  readonly #shapeNumber: ReadonlyMap<string, number>;

  constructor(asset: PeopleAsset) {
    this.#asset = asset;
    this.#shapeNumber = new Map(asset.shapes.map((name, i) => [name, i]));
  }

  build(look: CharacterLook, lod: PersonLod): PersonShape {
    const body = bodyOf(look), worn = outfitOf(look).filter((w) => this.#part(w.part).levels[lod]!.index.length > 0);
    // From far away all faces are the same.
    const key = `${lod}|${lod === 2 ? body.key.slice(0, body.key.lastIndexOf('-')) : body.key}|${worn.map((w) => `${w.part}${w.without?.join('') ?? ''}`).join(',')}`;
    let shape = this.#cache.get(key);
    if (!shape) this.#cache.set(key, (shape = this.#make(look, body, worn, lod, key)));
    return shape;
  }

  /** Frees a shape that nobody shows any more; the next `build` makes it again. */
  forget(shape: PersonShape): void {
    this.#cache.delete(shape.key);
    shape.geometry.dispose();
  }

  #part(name: string): PartAsset {
    const part = this.#asset.parts.get(name);
    if (!part) throw new Error(`people.bin has no part "${name}"`);
    return part;
  }

  #pick(part: PartAsset, lod: PersonLod, without: readonly number[], covers: number): Pick {
    const key = `${part.name}|${lod}|${without.join()}|${covers}`;
    let pick = this.#picks.get(key);
    if (pick) return pick;
    const { index, zones } = part.levels[lod]!, number = new Int32Array(part.count).fill(-1), vertices: number[] = [], out: number[] = [];
    let at = 0;
    for (const [zone, hidden, triangles] of zones) {
      const end = at + triangles * 3;
      if (!without.includes(zone) && (hidden & covers) === 0) {
        for (let i = at; i < end; i++) {
          const v = index[i]!;
          if (number[v]! < 0) number[v] = vertices.push(v) - 1;
          out.push(number[v]!);
        }
      }
      at = end;
    }
    this.#picks.set(key, (pick = { vertices: Uint16Array.from(vertices), index: Uint16Array.from(out) }));
    return pick;
  }

  #make(look: CharacterLook, body: Body, worn: readonly Worn[], lod: PersonLod, key: string): PersonShape {
    const asset = this.#asset, mix = new Float32Array(asset.components), bind = new Float32Array(BONE_COUNT * 3);
    for (const [name, weight] of body.shapes) {
      const s = this.#shapeNumber.get(name)!;
      asset.coefficients[s]!.forEach((c, i) => (mix[i] = mix[i]! + c * weight));
      asset.joints[s]!.forEach((c, i) => (bind[i] = bind[i]! + c * weight));
    }
    const face = lod === 2 ? null : faceOf(asset.morphs, look, body.face);
    const names = new Set(worn.map((w) => w.part));
    const picks = worn.map((w) => {
      const part = this.#part(w.part), covers = part.under.reduce((bits, u, i) => (names.has(u.outer) ? bits | (1 << i) : bits), 0);
      return { worn: w, part, pick: this.#pick(part, lod, w.without ?? [], covers) };
    });
    const vertices = picks.reduce((n, p) => n + p.pick.vertices.length, 0), corners = picks.reduce((n, p) => n + p.pick.index.length, 0);
    const position = new Float32Array(vertices * 3), normal = new Int8Array(vertices * 4), uv = new Float32Array(vertices * 2);
    const color = new Uint8Array(vertices * 4), joint = new Uint8Array(vertices * 4), weight = new Uint8Array(vertices * 4), index = new Uint16Array(corners);
    let base = 0, corner = 0;
    for (const { worn: w, part, pick } of picks) {
      const whole = moved(part, mix, face);
      for (const { outer, shift } of part.under) if (shift && names.has(outer)) for (let i = 0; i < shift.length; i++) whole[i] = whole[i]! + shift[i]!;
      const smooth = normals(part, pick, whole), n = pick.vertices.length;
      const slots = w.as && SLOTS.map((s, i) => { const to = w.as![s]; return to ? SLOTS.indexOf(to) : i; });
      for (let i = 0; i < n; i++) {
        const v = pick.vertices[i]!, o = base + i, m = part.weld[v]! * 3;
        for (let k = 0; k < 3; k++) {
          position[o * 3 + k] = whole[v * 3 + k]!;
          normal[o * 4 + k] = Math.round(smooth[m + k]! * 127);
        }
        uv[o * 2] = part.uv[v * 2]!;
        uv[o * 2 + 1] = part.uv[v * 2 + 1]!;
        const slot = part.tone[v * 3 + 2]!;
        color[o * 4] = part.tone[v * 3]!;
        color[o * 4 + 1] = part.tone[v * 3 + 1]!;
        color[o * 4 + 2] = part.layer;
        color[o * 4 + 3] = slots ? slots[slot]! : slot;
        for (let k = 0; k < 4; k++) {
          joint[o * 4 + k] = part.joint[v * 4 + k]!;
          weight[o * 4 + k] = part.weight[v * 4 + k]!;
        }
      }
      for (let i = 0; i < pick.index.length; i++) index[corner++] = pick.index[i]! + base;
      base += n;
    }
    const joints = canonical(bind, asset), top = crown(this.#part('head'), mix) + SOLE;
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new BufferAttribute(position, 3));
    geometry.setAttribute('normal', new BufferAttribute(normal, 4, true));
    geometry.setAttribute('uv', new BufferAttribute(uv, 2));
    geometry.setAttribute('color', new BufferAttribute(color, 4, true));
    geometry.setAttribute('skinIndex', new BufferAttribute(joint, 4));
    geometry.setAttribute('skinWeight', new BufferAttribute(weight, 4, true));
    geometry.setIndex(new BufferAttribute(index, 1));
    // Room for every pose: arms up, lying down, jumping.
    geometry.boundingSphere = new Sphere(new Vector3(0, top * 0.5, 0), top * 0.85);
    return { key, lod, geometry, triangles: corners / 3, joints, inverseBind: inverseBind(bind, asset), height: top };
  }
}

/** Positions of all vertices of a part on this body. */
function moved(part: PartAsset, mix: Float32Array, face: Float32Array | null): Float32Array {
  const { position, shift, count } = part, out = new Float32Array(position), k = mix.length;
  for (let v = 0, s = 0; v < count; v++) {
    const p = v * 3;
    let x = 0, y = 0, z = 0;
    for (let c = 0; c < k; c++, s += 3) {
      const m = mix[c]!;
      x += shift[s]! * m;
      y += shift[s + 1]! * m;
      z += shift[s + 2]! * m;
    }
    out[p] = out[p]! + x;
    out[p + 1] = out[p + 1]! + y;
    out[p + 2] = out[p + 2]! + z;
  }
  if (face) {
    for (const { axis, delta } of part.morphs) {
      const m = face[axis]!;
      if (m !== 0) for (let i = 0; i < delta.length; i++) out[i] = out[i]! + delta[i]! * m;
    }
  }
  return out;
}

/** Unit normals, valid at the first vertex of every place (`weld`). */
function normals(part: PartAsset, pick: Pick, at: Float32Array): Float32Array {
  const { weld } = part, { vertices, index } = pick, out = new Float32Array(part.count * 3);
  for (let i = 0; i < index.length; i += 3) {
    const va = vertices[index[i]!]!, vb = vertices[index[i + 1]!]!, vc = vertices[index[i + 2]!]!, a = va * 3, b = vb * 3, c = vc * 3;
    const ux = at[b]! - at[a]!, uy = at[b + 1]! - at[a + 1]!, uz = at[b + 2]! - at[a + 2]!, wx = at[c]! - at[a]!, wy = at[c + 1]! - at[a + 1]!, wz = at[c + 2]! - at[a + 2]!;
    const nx = uy * wz - uz * wy, ny = uz * wx - ux * wz, nz = ux * wy - uy * wx;
    for (const v of [va, vb, vc]) {
      const o = weld[v]! * 3;
      out[o] = out[o]! + nx;
      out[o + 1] = out[o + 1]! + ny;
      out[o + 2] = out[o + 2]! + nz;
    }
  }
  for (let i = 0; i < out.length; i += 3) {
    const l = Math.hypot(out[i]!, out[i + 1]!, out[i + 2]!) || 1;
    out[i] = out[i]! / l;
    out[i + 1] = out[i + 1]! / l;
    out[i + 2] = out[i + 2]! / l;
  }
  return out;
}

const crown = (head: PartAsset, mix: Float32Array): number => {
  const at = moved(head, mix, null);
  let y = 0;
  for (let i = 1; i < at.length; i += 3) y = Math.max(y, at[i]!);
  return y;
};

/** Joints with the arms hanging: every bone offset is turned back by the bind rotation of its parent. */
function canonical(bind: Float32Array, asset: PeopleAsset): Float32Array {
  const out = new Float32Array(BONE_COUNT * 3);
  BONES.forEach(([, parent], b) => {
    const o = b * 3;
    if (parent < 0) {
      out.set([bind[o]!, bind[o + 1]! + SOLE, bind[o + 2]!], o);
      return;
    }
    const p = parent * 3, m = asset.unbind[parent]!, x = bind[o]! - bind[p]!, y = bind[o + 1]! - bind[p + 1]!, z = bind[o + 2]! - bind[p + 2]!;
    for (let k = 0; k < 3; k++) out[o + k] = out[p + k]! + m[k]! * x + m[k + 3]! * y + m[k + 6]! * z;
  });
  return out;
}

function inverseBind(bind: Float32Array, asset: PeopleAsset): Float32Array {
  const out = new Float32Array(BONE_COUNT * 16);
  for (let b = 0; b < BONE_COUNT; b++) {
    const m = asset.unbind[b]!, o = b * 16, x = bind[b * 3]!, y = bind[b * 3 + 1]!, z = bind[b * 3 + 2]!;
    for (let c = 0; c < 3; c++) for (let r = 0; r < 3; r++) out[o + c * 4 + r] = m[c * 3 + r]!;
    for (let r = 0; r < 3; r++) out[o + 12 + r] = -(m[r]! * x + m[r + 3]! * y + m[r + 6]! * z);
    out[o + 15] = 1;
  }
  return out;
}
