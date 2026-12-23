import type { RoadGraphService, TileKey, TileLayer } from '@contracts';
import type { SignalService } from '@contracts/ext/roads.ts';
import { MARK_KINDS } from '@kit/world/index.ts';

export interface Mark { x: number; z: number; /** Metres along the points of the edge. */ s: number; kind: 'zebra' | 'bus' }

const ZEBRA = MARK_KINDS.indexOf('zebra');
/** Zebras this near to a traffic light belong to the light. */
const LIGHT_REACH = 22;
const NONE: readonly Mark[] = [];

/** Zebra crossings and bus stops of the loaded tiles, sorted into the streets they lie on. */
export class StreetMarks {
  readonly #roads: RoadGraphService;
  readonly #signals: SignalService | undefined;
  readonly #byEdge = new Map<number, Mark[]>();
  readonly #tiles = new Map<TileKey, Array<[edge: number, mark: Mark]>>();
  /** Found on the map, not yet on a street: a few per frame. */
  readonly #waiting: Array<{ key: TileKey; x: number; z: number; kind: Mark['kind'] }> = [];

  constructor(roads: RoadGraphService, signals?: SignalService) {
    this.#roads = roads;
    this.#signals = signals;
  }

  on(edge: number): readonly Mark[] {
    return this.#byEdge.get(edge) ?? NONE;
  }

  get count(): number {
    let n = 0;
    for (const list of this.#tiles.values()) n += list.length;
    return n;
  }

  readonly layer: TileLayer = {
    id: 'traffic-marks',
    levels: ['near', 'mid'],
    order: 60,
    build: ({ key, data, onDispose }) => {
      if (this.#tiles.has(key)) return;
      this.#tiles.set(key, []);
      const { kind, start, xz, count } = data.marks;
      for (let i = 0; i < count; i++) {
        if (kind[i] !== ZEBRA) continue;
        const a = start[i] * 2, b = (start[i + 1] - 1) * 2;
        this.#waiting.push({ key, x: data.x + (xz[a] + xz[b]) / 2, z: data.z + (xz[a + 1] + xz[b + 1]) / 2, kind: 'zebra' });
      }
      for (const p of data.pois) if (p.type === 'highway.bus_stop') this.#waiting.push({ key, x: data.x + p.x, z: data.z + p.z, kind: 'bus' });
      onDispose(() => this.#forget(key));
    },
  };

  /** Sorts in the next few. */
  work(count = 6): void {
    for (; count > 0 && this.#waiting.length; count--) {
      const { key, x, z, kind } = this.#waiting.pop()!, tile = this.#tiles.get(key);
      if (!tile) continue;
      const hit = this.#roads.nearest(x, z, { mode: 'car', maxDistance: kind === 'zebra' ? 9 : 14 });
      if (!hit || (kind === 'zebra' && this.#signals?.postsNear(x, z, LIGHT_REACH).length)) continue;
      const { edge, lane } = hit, mark: Mark = { x: hit.point[0], z: hit.point[2], s: lane.direction === 1 ? lane.s : edge.length - lane.s, kind };
      let list = this.#byEdge.get(edge.id);
      if (!list) this.#byEdge.set(edge.id, (list = []));
      list.push(mark);
      tile.push([edge.id, mark]);
    }
  }

  #forget(key: TileKey): void {
    for (const [edge, mark] of this.#tiles.get(key) ?? []) {
      const list = this.#byEdge.get(edge)!;
      list.splice(list.indexOf(mark), 1);
      if (!list.length) this.#byEdge.delete(edge);
    }
    this.#tiles.delete(key);
  }
}
