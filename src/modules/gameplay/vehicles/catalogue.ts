import type { VehicleDef, VehicleManifest } from '@contracts';

export type CodeLoader = () => Promise<{ default: VehicleDef }>;

const finite = (list: readonly unknown[]): boolean => list.every((v) => typeof v === 'number' && Number.isFinite(v));
const triple = (v: unknown): boolean => Array.isArray(v) && v.length === 3 && finite(v);

/** First thing that would make the game stumble over this definition, or null. */
export function faultOf(def: VehicleDef | undefined, id: string): string | null {
  if (!def || typeof def !== 'object') return 'no default export';
  if (def.id !== id) return `id is "${def.id}"`;
  if (typeof def.build !== 'function') return 'build() is missing';
  const d = def.dimensions, p = def.physics;
  if (!d || !finite([d.length, d.width, d.height]) || Math.min(d.length, d.width, d.height) <= 0) return 'dimensions are not positive numbers';
  if (!p || !(p.mass > 0) || !(p.topSpeedKmh > 0)) return 'physics needs a mass and a top speed';
  if (!Array.isArray(def.wheels) || !Array.isArray(def.seats)) return 'wheels and seats must be lists';
  for (const w of def.wheels) if (!triple(w.position) || !(w.radius > 0) || !(w.width > 0)) return `wheel "${w.node}" has bad numbers`;
  for (const s of def.seats) if (!triple(s.position) || !triple(s.entry)) return `seat "${s.id}" has bad numbers`;
  if ('gears' in p) {
    if (!triple(p.centreOfMass) || !finite([p.power, p.redlineRpm, p.brakeForce, p.maxSteerDeg, p.grip, p.drift, p.downforce, p.suspension?.hz, p.suspension?.damping, p.suspension?.travel, ...p.gears])) return 'physics has missing numbers';
    if (!(p.redlineRpm > 0) || p.gears.some((g) => g <= 0)) return 'gears and red line must be positive';
    if (def.wheels.length < 2) return 'needs at least two wheels';
  }
  return null;
}

/** All vehicle folders: descriptions at once, code when somebody wants one. Broken entries are set aside with a reason. */
export class Catalogue {
  readonly entries: ReadonlyMap<string, VehicleManifest>;
  readonly broken = new Map<string, string>();
  readonly #code: ReadonlyMap<string, CodeLoader>;
  readonly #loaded = new Map<string, Promise<VehicleDef>>();
  readonly #warn: (text: string) => void;

  constructor(manifests: Record<string, VehicleManifest>, code: Record<string, CodeLoader>, warn: (text: string) => void) {
    const folder = (path: string): string => path.split('/').at(-2)!;
    this.#warn = warn;
    this.#code = new Map(Object.entries(code).map(([path, load]) => [folder(path), load]));
    const entries = new Map<string, VehicleManifest>();
    for (const [path, m] of Object.entries(manifests)) {
      const id = folder(path);
      if (!m || m.id !== id || !m.dimensions || !m.kind) this.reject(id, 'vehicle.json is incomplete');
      else if (this.#code.has(id)) entries.set(id, m);
    }
    this.entries = entries;
  }

  reject(id: string, reason: string): void {
    if (this.broken.has(id)) return;
    this.broken.set(id, reason);
    this.#warn(`vehicle "${id}" is out of order: ${reason}`);
  }

  load(id: string): Promise<VehicleDef> {
    const known = this.#loaded.get(id);
    if (known) return known;
    const code = this.#code.get(id);
    if (!code) return Promise.reject(new Error(`unknown vehicle "${id}"`));
    const job = code().then(({ default: def }) => {
      const fault = faultOf(def, id);
      if (fault) throw new Error(fault);
      return def;
    });
    job.catch((error: unknown) => this.reject(id, error instanceof Error ? error.message : String(error)));
    this.#loaded.set(id, job);
    return job;
  }
}
