import type { DistrictManifest, WorldIndex } from '@contracts';
import type { FarGrid } from './far-grid.ts';

/** Upper and lower case, spaces and the word "Mahallesi" do not matter when a manifest names a neighbourhood. */
export function neighbourhoodKey(municipality: string, name: string): string {
  return `${municipality}/${name}`.toLocaleLowerCase('tr').replace(/\s+(mahallesi|mah\.?)$/, '').replace(/\s+/g, ' ').trim();
}

/** A half-written manifest costs its own district and not the whole world. */
const named = (d: DistrictManifest): readonly string[] => (Array.isArray(d.neighbourhoods) ? d.neighbourhoods : []);

/** Neighbourhood number on the map -> district manifest. */
export class DistrictMap {
  readonly all: ReadonlyMap<string, DistrictManifest>;
  /** Names in manifests that the map does not know; shown to content authors. */
  readonly unknown: string[] = [];
  readonly #far: FarGrid;
  readonly #byNumber: Array<DistrictManifest | null>;

  constructor(manifests: readonly DistrictManifest[], neighbourhoods: WorldIndex['neighbourhoods'], far: FarGrid) {
    this.#far = far;
    this.all = new Map(manifests.map((d) => [d.id, d]));
    const owner = new Map<string, DistrictManifest>();
    for (const d of manifests) for (const n of named(d)) {
      const [municipality, name = ''] = n.split('/');
      owner.set(neighbourhoodKey(municipality, name), d);
    }
    this.#byNumber = neighbourhoods.map((n) => owner.get(neighbourhoodKey(n.municipality, n.name)) ?? null);
    const known = new Set(neighbourhoods.map((n) => neighbourhoodKey(n.municipality, n.name)));
    for (const d of manifests) for (const n of named(d)) {
      const [municipality, name = ''] = n.split('/');
      if (!known.has(neighbourhoodKey(municipality, name))) this.unknown.push(`${d.id}: ${n}`);
    }
  }

  byNumber(neighbourhood: number): DistrictManifest | null {
    return this.#byNumber[neighbourhood] ?? null;
  }

  at(x: number, z: number): DistrictManifest | null {
    return this.byNumber(this.#far.neighbourhood(x, z));
  }
}
