import type { DistrictManifest, FarData, WorldIndex } from '@contracts';

export interface Region {
  /** `Beyoğlu` or `Cihangir`. */
  name: string;
  /** A spot inside, near the middle. */
  x: number;
  z: number;
  /** Square metres. */
  area: number;
}

export interface Neighbourhood extends Region { municipality: string; district: string | null }

export interface Municipality extends Region { neighbourhoods: number[] }

/** Which parts of the city the player has walked through, and how long. Row 0 of the raster is open water. */
export class Discovery {
  readonly neighbourhoods: ReadonlyArray<Neighbourhood | null>;
  readonly municipalities: readonly Municipality[];
  readonly #grid: FarData['neighbourhood'];
  readonly #ids: readonly string[];
  readonly #visited = new Set<number>();
  /** Seconds per municipality. */
  readonly time = new Map<string, number>();
  readonly landmarks = new Set<string>();
  version = 0;

  constructor(grid: FarData['neighbourhood'], index: Pick<WorldIndex, 'neighbourhoods'>, districts: Iterable<DistrictManifest>) {
    this.#grid = grid;
    this.#ids = index.neighbourhoods.map((n) => `${n.municipality}/${n.name}`);
    const owner = new Map<string, string>();
    for (const d of districts) for (const n of d.neighbourhoods) owner.set(n, d.id);
    const regions = middles(grid, index.neighbourhoods.length);
    this.neighbourhoods = index.neighbourhoods.map((n, i) => (i && regions[i] ? { ...regions[i], name: n.name.replace(/ (Mahallesi|Mah\.)$/, ''), municipality: n.municipality, district: owner.get(this.#ids[i]) ?? null } : null));
    const groups = new Map<string, number[]>();
    this.neighbourhoods.forEach((n, i) => n && groups.set(n.municipality, [...(groups.get(n.municipality) ?? []), i]));
    const byName = [...groups.keys()], own = new Map(byName.map((name, i) => [name, i + 1]));
    const wide = middles({ ...grid, data: Uint16Array.from(grid.data, (v) => (v ? (own.get(index.neighbourhoods[v]?.municipality) ?? 0) : 0)) }, byName.length + 1);
    this.municipalities = byName.map((name, i) => ({ ...wide[i + 1]!, name, neighbourhoods: groups.get(name)! })).sort((a, b) => a.name.localeCompare(b.name, 'tr'));
  }

  at(x: number, z: number): number {
    const g = this.#grid, i = Math.floor((x - g.x) / g.cell), j = Math.floor((z - g.z) / g.cell);
    return i < 0 || j < 0 || i >= g.width || j >= g.height ? 0 : g.data[j * g.width + i];
  }

  isVisited(neighbourhood: number): boolean {
    return this.#visited.has(neighbourhood);
  }

  get count(): number {
    return this.#visited.size;
  }

  get total(): number {
    return this.neighbourhoods.reduce((n, v) => n + Number(v !== null), 0);
  }

  /** The player is here for `seconds`. True when the place is new. */
  visit(x: number, z: number, seconds: number): boolean {
    const n = this.at(x, z), place = this.neighbourhoods[n];
    if (!place) return false;
    this.time.set(place.municipality, (this.time.get(place.municipality) ?? 0) + seconds);
    if (this.#visited.has(n)) return false;
    this.#visited.add(n);
    this.version++;
    return true;
  }

  visitedOf(m: Municipality): number {
    return m.neighbourhoods.reduce((n, i) => n + Number(this.#visited.has(i)), 0);
  }

  /** Names, not numbers: a new build of the map may count differently. */
  save(): unknown {
    return { visited: [...this.#visited].map((i) => this.#ids[i]), landmarks: [...this.landmarks], time: [...this.time].map(([k, s]) => [k, Math.round(s)]) };
  }

  load(data: unknown): void {
    const d = (data ?? {}) as { visited?: string[]; landmarks?: string[]; time?: Array<[string, number]> };
    this.#visited.clear();
    this.landmarks.clear();
    this.time.clear();
    for (const id of d.visited ?? []) {
      const i = this.#ids.indexOf(id);
      if (i > 0) this.#visited.add(i);
    }
    for (const id of d.landmarks ?? []) this.landmarks.add(id);
    for (const [name, seconds] of d.time ?? []) this.time.set(name, seconds);
    this.version++;
  }

  /** One pixel per raster cell, opaque where the player has never been; the big map stretches it over the city. */
  paintVeil(canvas: HTMLCanvasElement, color: string): void {
    const { width, height, data } = this.#grid, c = canvas.getContext('2d')!;
    canvas.width = width;
    canvas.height = height;
    const image = c.createImageData(width, height);
    for (let i = 0; i < data.length; i++) if (data[i] && !this.#visited.has(data[i])) image.data[i * 4 + 3] = 255;
    c.putImageData(image, 0, 0);
    c.globalCompositeOperation = 'source-in';
    c.fillStyle = color;
    c.fillRect(0, 0, width, height);
  }

  get world(): { x0: number; z0: number; x1: number; z1: number } {
    const g = this.#grid;
    return { x0: g.x, z0: g.z, x1: g.x + g.width * g.cell, z1: g.z + g.height * g.cell };
  }
}

/** Centre of gravity of every number in the raster, moved onto the closest cell that carries the number. */
function middles(g: { cell: number; width: number; height: number; x: number; z: number; data: Uint16Array }, count: number): Array<Omit<Region, 'name'> | null> {
  const n = new Float64Array(count), sx = new Float64Array(count), sz = new Float64Array(count);
  for (let j = 0, i = 0; j < g.height; j++) for (let k = 0; k < g.width; k++, i++) {
    const v = g.data[i];
    if (v >= count) continue;
    n[v]++;
    sx[v] += k;
    sz[v] += j;
  }
  const best = new Float64Array(count).fill(Infinity), cell = new Int32Array(count).fill(-1);
  for (let j = 0, i = 0; j < g.height; j++) for (let k = 0; k < g.width; k++, i++) {
    const v = g.data[i];
    if (v >= count) continue;
    const d = (k - sx[v] / n[v]) ** 2 + (j - sz[v] / n[v]) ** 2;
    if (d < best[v]) {
      best[v] = d;
      cell[v] = i;
    }
  }
  return Array.from(n, (size, v) => (size ? { x: g.x + ((cell[v] % g.width) + 0.5) * g.cell, z: g.z + (Math.floor(cell[v] / g.width) + 0.5) * g.cell, area: size * g.cell ** 2 } : null));
}
