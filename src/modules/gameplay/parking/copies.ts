import { Euler, Group, Matrix4, Quaternion, Vector3 } from 'three/webgpu';
import type { GameContext, Lod, ModelData, Unsubscribe, VehicleDef } from '@contracts';
import '@contracts/ext/models.ts';
import '@contracts/ext/vehicles.ts';
import { ContactShade } from '@kit/vehicle/contact.ts';

/** One parked car as a picture. */
export interface Copy { id: string; color: string; lod: Lod; x: number; y: number; z: number; yaw: number; pitch: number; roll: number; width: number; length: number }

interface Set { signature: number; root: Group | null; dispose: Unsubscribe | null; copies: Copy[]; dirty: boolean }

/** Cars with a dark strip under them, and metres up to which it is drawn. */
const SHADES = 330, SHADED = 200;
/** Milliseconds per frame for new sets. */
const BUDGET = 1;

const turn = new Quaternion(), euler = new Euler(0, 0, 0, 'YXZ'), place = new Vector3(), one = new Vector3(1, 1, 1), matrix = new Matrix4();

/** Parked cars far enough away not to be real: one set of draw calls per model and level, for the whole neighbourhood. */
export class Copies {
  readonly group = new Group();
  readonly #shade: ContactShade;
  readonly #ctx: GameContext;
  readonly #sets = new Map<string, Set>();
  readonly #models = new Map<string, ModelData | null>();
  readonly #defs = new Map<string, Promise<VehicleDef>>();

  constructor(ctx: GameContext) {
    this.#ctx = ctx;
    this.group.name = 'parked cars';
    this.#shade = new ContactShade(this.group, SHADES, SHADED);
  }

  get sets(): number {
    let n = 0;
    for (const s of this.#sets.values()) n += s.root ? 1 : 0;
    return n;
  }

  /** False while the new picture of the last list is still being made. */
  get ready(): boolean {
    for (const s of this.#sets.values()) if (s.dirty) return false;
    return true;
  }

  /** The new list of everything to draw. */
  show(copies: readonly Copy[]): void {
    this.#shade.begin();
    for (const c of copies) this.#shade.add(standing(c), c.width, c.length);
    this.#shade.end();
    const sorted = new Map<string, Copy[]>();
    for (const c of copies) {
      const key = `${c.id}/${c.lod}`, list = sorted.get(key);
      if (list) list.push(c);
      else sorted.set(key, [c]);
    }
    for (const [key, set] of this.#sets) if (!sorted.has(key)) this.#replace(set, []);
    for (const [key, list] of sorted) {
      const set = this.#sets.get(key);
      if (set) this.#replace(set, list);
      else this.#sets.set(key, { signature: sign(list), root: null, dispose: null, copies: list, dirty: true });
    }
  }

  /** Rebuilds changed sets, a millisecond's worth per frame. */
  work(): void {
    const start = performance.now();
    for (const [key, set] of this.#sets) {
      if (!set.dirty) continue;
      if (performance.now() - start > BUDGET) return;
      const data = set.copies.length ? this.#model(key) : null;
      if (set.copies.length && !data) continue;
      set.dirty = false;
      set.dispose?.();
      set.root = set.dispose = null;
      if (!data) {
        this.#sets.delete(key);
        continue;
      }
      const matrices = new Float32Array(set.copies.length * 16);
      set.copies.forEach((c, i) => {
        standing(c).toArray(matrices, i * 16);
      });
      const made = this.#ctx.services.get('models').instanced(`parked/${key}`, data, matrices, { colors: set.copies.map((c) => c.color) });
      this.group.add(made.root);
      set.root = made.root;
      set.dispose = made.dispose;
    }
  }

  #replace(set: Set, copies: Copy[]): void {
    const signature = sign(copies);
    if (signature === set.signature) return;
    Object.assign(set, { signature, copies, dirty: true });
  }

  /** Undefined until the worker has built it. */
  #model(key: string): ModelData | null {
    const known = this.#models.get(key);
    if (known !== undefined) return known;
    this.#models.set(key, null);
    const [id, lod] = key.split('/'), vehicles = this.#ctx.services.get('vehicles');
    let def = this.#defs.get(id);
    if (!def) this.#defs.set(id, (def = vehicles.load(id)));
    def.then(() => this.#ctx.services.get('jobs').run('vehicles/model', { id, lod: Number(lod) as Lod }, { priority: -1 }))
      .then((m) => this.#models.set(key, m.data), (e: unknown) => this.#ctx.log('parking').warn(`no picture of ${key}:`, e instanceof Error ? e.message : e));
    return null;
  }

  dispose(): void {
    for (const set of this.#sets.values()) set.dispose?.();
    this.#sets.clear();
    this.#shade.dispose();
    this.group.removeFromParent();
  }
}

/** `roll` counts right side down, three.js the other way round. */
const standing = (c: Copy): Matrix4 => matrix.compose(place.set(c.x, c.y, c.z), turn.setFromEuler(euler.set(c.pitch, c.yaw, -c.roll)), one);

function sign(list: readonly Copy[]): number {
  let h = list.length + 1;
  for (const c of list) h = (Math.imul(h, 31) + Math.round(c.x * 8) * 7 + Math.round(c.z * 8) * 13) | 0;
  return h;
}
