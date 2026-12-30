import type { LocalClear, Rng } from '@contracts';
import type { PlacedProps, StreetPropsInput } from '@contracts/ext/street-props.ts';
import { directionToYaw, SeededRng } from '@core';
import { inZone, TILE_SIZE } from '@kit/world/index.ts';
import { footOf, type Foot } from '../shapes/build.ts';
import { Street, Walls } from './lines.ts';
import { quarterOf, type Quarter } from './rules.ts';
import { Site, type FitOptions } from './site.ts';

export interface Prop { kind: string; x: number; y: number; z: number; yaw: number; scale: number }

export interface PlaceOptions extends FitOptions {
  /** Texts for the placeholders of the kind. */
  lines?: string[];
}

const SQUARE = 64;

/** The sheet on which all rules of one tile draw. Tile-local metres until `result`. */
export class Planner {
  readonly input: StreetPropsInput;
  readonly site: Site;
  readonly walls: Walls;
  readonly streets: readonly Street[];
  readonly rng: Rng;
  readonly props: Prop[] = [];
  readonly #signals: number[][] = [];
  readonly #texts: Array<[prop: number, lines: string[]]> = [];
  readonly #cellQuarter = new Map<number, { quarter: Quarter; municipality: string }>();
  /**
   * Zones where a landmark lays the street itself. Both words count: airports, the land walls and others ask for `props` alone, because only
   * the fences of the map are in their way, and keep their lamps and benches.
   */
  readonly #laid: readonly LocalClear[];

  constructor(input: StreetPropsInput, tile: Site['tile']) {
    this.input = input;
    this.site = new Site(tile);
    this.walls = new Walls(tile);
    this.site.keepDoorsFree(this.walls.doors);
    this.streets = Array.from(input.streets.id, (_, e) => new Street(input.streets, e, tile.x, tile.z));
    for (const lane of this.streets) if (lane.cls === 'cycleway') this.site.keepLaneFree({ length: lane.length, half: lane.half, at: (s) => lane.at(s) });
    this.rng = new SeededRng(`street-props ${tile.key}`);
    this.#laid = input.source.clears.filter((c) => c.what.includes('props') && c.what.includes('roads'));
  }

  /** Character of the quarter around a point, from the nearest building. */
  area(x: number, z: number): { quarter: Quarter; municipality: string } {
    const key = Math.floor(z / 48) * 100 + Math.floor(x / 48);
    let known = this.#cellQuarter.get(key);
    if (!known) {
      const wall = this.walls.near(x, z, 90)?.wall, { source, municipalities } = this.input;
      const n = wall ? this.walls.neighbourhood(wall.building) : Number(Object.keys(source.districts)[0] ?? 0), municipality = municipalities[n] ?? '';
      this.#cellQuarter.set(key, (known = { quarter: quarterOf(source.districts[n]?.style, municipality), municipality }));
    }
    return known;
  }

  /** A landmark lays the street here and brings what stands beside it. */
  #isLaid(x: number, z: number): boolean {
    const { tile } = this.site;
    return this.#laid.some((zone) => inZone(zone, tile.x + x, tile.z + z));
  }

  /** Puts a prop down if there is room. */
  place(kind: string, x: number, z: number, yaw: number, opts: PlaceOptions = {}): boolean {
    if (this.#isLaid(x, z)) return false;
    const foot = this.#foot(kind);
    if (!this.site.fits(foot, x, z, yaw, opts)) return false;
    this.site.take(foot, x, z, yaw, opts.lane);
    this.#add(kind, x, this.site.height(x, z), z, yaw, opts.lines);
    return true;
  }

  /** Walks away from (x, z) along (nx, nz) and takes the first place with room. */
  slide(kind: string, x: number, z: number, nx: number, nz: number, from: number, to: number, yaw: number, opts: PlaceOptions = {}): boolean {
    for (let o = from; o <= to; o += 0.25) if (this.place(kind, x + nx * o, z + nz * o, yaw, opts)) return true;
    return false;
  }

  /** Like `slide`, for the post of a lamp beside a fast road (`Site.holdsPost`). */
  post(kind: string, x: number, z: number, nx: number, nz: number, from: number, to: number, yaw: number): boolean {
    for (let o = from; o <= to; o += 0.25) {
      const px = x + nx * o, pz = z + nz * o;
      if (this.#isLaid(px, pz) || !this.site.holdsPost(px, pz)) continue;
      this.site.take(this.#foot(kind), px, pz, yaw, 'none');
      this.#add(kind, px, this.site.height(px, pz), pz, yaw);
      return true;
    }
    return false;
  }

  /** Nearest place around a point of the map. */
  around(kind: string, x: number, z: number, yaw: number, reach: number, opts: PlaceOptions = {}): boolean {
    if (this.place(kind, x, z, yaw, opts)) return true;
    for (let r = 0.5; r <= reach; r += 0.5) for (let a = 0, n = Math.ceil(r * 5); a < n; a++) {
      const t = yaw + (a / n) * Math.PI * 2;
      if (this.place(kind, x + Math.sin(t) * r, z + Math.cos(t) * r, yaw, opts)) return true;
    }
    return false;
  }

  /** Hangs something on a wall; nothing stands on the ground. */
  hang(kind: string, x: number, z: number, nx: number, nz: number, lines?: string[]): boolean {
    const px = x + nx * 0.02, pz = z + nz * 0.02;
    if (!this.site.inside(px, pz) || this.#isLaid(px, pz)) return false;
    this.#add(kind, px, this.site.height(x + nx * 0.6, z + nz * 0.6), pz, directionToYaw(nx, nz), lines);
    return true;
  }

  /** Where the district file says, whatever is there. */
  force({ prop, x, z, yaw, y, scale }: StreetPropsInput['authored'][number]): void {
    const { tile } = this.site, lx = x - tile.x, lz = z - tile.z, foot = footOf(prop);
    if (!foot || lx < 0 || lz < 0 || lx >= TILE_SIZE || lz >= TILE_SIZE) return;
    this.site.take(foot, lx, lz, yaw);
    this.#add(prop, lx, this.site.height(lx, lz) + y, lz, yaw, undefined, scale);
  }

  /** On a bridge deck, where the ground says nothing. */
  onDeck(kind: string, x: number, y: number, z: number, yaw: number): void {
    if (this.site.inside(x, z) && !this.#isLaid(x, z)) this.#add(kind, x, y, z, yaw);
  }

  /** The prop placed last shows the state of this road. */
  signal(street: Street, towardsEnd: boolean, people: boolean): void {
    this.#signals.push([this.props.length - 1, this.input.streets.id[street.index]!, towardsEnd ? 1 : 0, people ? 1 : 0]);
  }

  #foot(kind: string): Foot {
    const foot = footOf(kind);
    if (!foot) throw new Error(`street-props: unknown prop kind "${kind}" in the rules`);
    return foot;
  }

  #add(kind: string, x: number, y: number, z: number, yaw: number, lines?: string[], scale = 1): void {
    if (lines) this.#texts.push([this.props.length, lines]);
    this.props.push({ kind, x, y, z, yaw, scale });
  }

  result(): Omit<PlacedProps, 'ms'> {
    const { props, site: { tile } } = this, count = props.length, square = ({ x, z }: Prop): number => Math.min(7, Math.floor(z / SQUARE)) * 8 + Math.min(7, Math.floor(x / SQUARE));
    const order = props.map((_, i) => i).sort((a, b) => square(props[a]!) - square(props[b]!) || a - b), now = new Uint32Array(count);
    const kinds = [...new Set(props.map((p) => p.kind))], number = new Map(kinds.map((k, i) => [k, i]));
    const kind = new Uint16Array(count), place = new Float32Array(count * 5), cells = new Uint32Array(65);
    order.forEach((old, i) => {
      const p = props[old]!;
      now[old] = i;
      kind[i] = number.get(p.kind)!;
      place.set([p.x + tile.x, p.y - 0.01, p.z + tile.z, p.yaw, p.scale], i * 5);
      cells[square(p) + 1]!++;
    });
    for (let c = 0; c < 64; c++) cells[c + 1]! += cells[c]!;
    return {
      kinds, count, kind, place, cells, texts: this.#texts.map(([p, lines]) => ({ prop: now[p]!, lines })),
      signals: Uint32Array.from(this.#signals.flatMap(([p, ...rest]) => [now[p!]!, ...rest])),
    };
  }
}
