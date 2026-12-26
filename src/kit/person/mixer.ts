/** Look -> plain arrays of one skinned body: mixes the bodies, puts the parts on, joins them. No three.js: it runs in workers too. */
import type { CharacterLook } from '@contracts';
import type { PartAsset, PeopleAsset } from './asset.ts';
import { outfitOf, type Worn } from './outfit.ts';
import { BONES, BONE_COUNT } from './skeleton.ts';
import { bodyOf, faceOf, type Body } from './traits.ts';
import { SLOTS } from './slots.ts';
import type { PersonArrays, PersonLod } from './types.ts';

/** Metres of shoe below the bare foot that the bodies stand on. */
const SOLE = 0.02;

/** Metres that a layer keeps from those below it, per level: big triangles cut corners, and the shirt would come through the waistcoat. */
export const AIR: Readonly<Record<PersonLod, number>> = { 0: 0, 1: 0.004, 2: 0.012 };

/** Metres that a part lies above what is worn below it, on every level: a safety vest is stiff. */
const STIFF: Readonly<Record<string, number>> = { safety_vest: 0.01 };

/** Vertices of one part that a level uses, and its triangles counted in them. */
export interface Pick {
  readonly vertices: Uint16Array;
  readonly index: Uint16Array;
}

export class BodyMixer {
  readonly #asset: PeopleAsset;
  readonly #picks = new Map<string, Pick>();
  readonly #shapeNumber: ReadonlyMap<string, number>;

  constructor(asset: PeopleAsset) {
    this.#asset = asset;
    this.#shapeNumber = new Map(asset.shapes.map((name, i) => [name, i]));
  }

  mix(look: CharacterLook, lod: PersonLod): PersonArrays {
    return this.wear(look, outfitOf(look), lod);
  }

  /** The body of a look in other parts than usual. */
  wear(look: CharacterLook, outfit: readonly Worn[], lod: PersonLod, face?: Float32Array): PersonArrays {
    const worn = outfit.filter((w) => this.#part(w.part).levels[lod]!.index.length > 0);
    const body = bodyOf(look);
    return this.#make(body, worn, lod, face ?? (lod === 2 ? null : faceOf(this.#asset.morphs, look, body.face)));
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

  #make(body: Body, worn: readonly Worn[], lod: PersonLod, face: Float32Array | null): PersonArrays {
    const asset = this.#asset, mix = new Float32Array(asset.components), bind = new Float32Array(BONE_COUNT * 3);
    for (const [name, weight] of body.shapes) {
      const s = this.#shapeNumber.get(name)!;
      asset.coefficients[s]!.forEach((c, i) => (mix[i] = mix[i]! + c * weight));
      asset.joints[s]!.forEach((c, i) => (bind[i] = bind[i]! + c * weight));
    }
    const names = new Set(worn.map((w) => w.part));
    const picks = worn.map((w) => {
      const part = this.#part(w.part), covers = part.under.reduce((bits, u, i) => (names.has(u.outer) ? bits | (1 << i) : bits), 0);
      return { worn: w, part, pick: this.#pick(part, lod, w.without ?? [], covers) };
    });
    const vertices = picks.reduce((n, p) => n + p.pick.vertices.length, 0), corners = picks.reduce((n, p) => n + p.pick.index.length, 0);
    const position = new Float32Array(vertices * 3), normal = new Int8Array(vertices * 4), uv = new Float32Array(vertices * 2);
    const color = new Uint8Array(vertices * 4), joint = new Uint8Array(vertices * 4), weight = new Uint8Array(vertices * 4), index = new Uint16Array(corners);
    const parts: { name: string; from: number; to: number }[] = [];
    let base = 0, corner = 0;
    for (const { worn: w, part, pick } of picks) {
      const whole = moved(part, mix, face);
      for (const { outer, shift } of part.under) if (shift && names.has(outer)) for (let i = 0; i < shift.length; i++) whole[i] = whole[i]! + shift[i]!;
      const smooth = normals(part, pick, whole), n = pick.vertices.length, air = picks.some((p) => p.part.under.some((u) => u.outer === part.name)) ? Math.max(AIR[lod], STIFF[part.name] ?? 0) : 0;
      const slots = w.as && SLOTS.map((s, i) => { const to = w.as![s]; return to ? SLOTS.indexOf(to) : i; });
      for (let i = 0; i < n; i++) {
        const v = pick.vertices[i]!, o = base + i, m = part.weld[v]! * 3;
        for (let k = 0; k < 3; k++) {
          position[o * 3 + k] = whole[v * 3 + k]! + smooth[m + k]! * air;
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
      parts.push({ name: part.name, from: corner, to: corner + pick.index.length });
      for (let i = 0; i < pick.index.length; i++) index[corner++] = pick.index[i]! + base;
      base += n;
    }
    const joints = canonical(bind, asset), top = crown(this.#part('head'), mix) + SOLE;
    return { position, normal, uv, color, joint, weight, index, parts, joints, inverseBind: inverseBind(bind, asset), height: top };
  }
}

/** Positions of all vertices of a part on this body. */
export function moved(part: PartAsset, mix: Float32Array, face: Float32Array | null): Float32Array {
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
export function normals(part: PartAsset, pick: Pick, at: Float32Array): Float32Array {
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
export function canonical(bind: Float32Array, asset: PeopleAsset): Float32Array {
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

export function inverseBind(bind: Float32Array, asset: PeopleAsset): Float32Array {
  const out = new Float32Array(BONE_COUNT * 16);
  for (let b = 0; b < BONE_COUNT; b++) {
    const m = asset.unbind[b]!, o = b * 16, x = bind[b * 3]!, y = bind[b * 3 + 1]!, z = bind[b * 3 + 2]!;
    for (let c = 0; c < 3; c++) for (let r = 0; r < 3; r++) out[o + c * 4 + r] = m[c * 3 + r]!;
    for (let r = 0; r < 3; r++) out[o + 12 + r] = -(m[r]! * x + m[r + 3]! * y + m[r + 6]! * z);
    out[o + 15] = 1;
  }
  return out;
}
