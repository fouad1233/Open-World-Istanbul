/** Draws map tiles, finds streets and routes, all from its own copy of the coarse city. */
import type { FarData } from '@contracts';
import { openFar } from '../../../../kit/world/decode-far.ts';
import { openRails, type RailLineData } from '../../../../kit/world/decode-rails.ts';
import { openRoads } from '../../../../kit/world/decode-roads.ts';
import { levelScale, TILE_PX, tileMetres, type Rect } from '../projection.ts';
import { find } from '../search.ts';
import { paintGround } from './ground.ts';
import { NearTiles, type NearTile } from './near.ts';
import type { FromWorker, Questions, TileRequest, ToWorker } from './protocol.ts';
import { RoadIndex } from './road-index.ts';
import { Router } from './route.ts';
import { listStreets, streetLabels, type Street } from './streets.ts';
import { drawBoxes, drawFerries, drawFootprints, drawRails, drawRoads, type FerryLine, type Sheet } from './vectors.ts';

/** `lib.dom` describes the page, not the worker. */
const scope = self as unknown as { postMessage(m: FromWorker, transfer?: Transferable[]): void; onmessage: ((e: MessageEvent<ToWorker>) => void) | null };
/** First level with exact footprints. */
const NEAR = 6;

class City {
  readonly far: FarData;
  readonly index: RoadIndex;
  readonly rails: readonly RailLineData[];
  readonly ferries: readonly FerryLine[];
  readonly near: NearTiles;
  readonly rows: ReadonlyMap<string, number>;
  readonly #canvas = new OffscreenCanvas(TILE_PX, TILE_PX);
  readonly #pixels = new ImageData(TILE_PX, TILE_PX);
  // Both take a moment to build and are needed only when the player asks.
  #router: Router | null = null;
  #streets: Street[] | null = null;

  constructor(far: FarData, index: RoadIndex, rails: readonly RailLineData[], ferries: readonly FerryLine[], near: NearTiles) {
    this.far = far;
    this.index = index;
    this.rails = rails;
    this.ferries = ferries;
    this.near = near;
    this.rows = new Map(far.buildings.tiles.map((key, i) => [key, i]));
  }

  get router(): Router {
    return (this.#router ??= new Router(this.index));
  }

  get streets(): Street[] {
    return (this.#streets ??= listStreets(this.index, this.far));
  }

  async draw(r: TileRequest): Promise<void> {
    const size = tileMetres(r.level), box: Rect = { x0: r.x * size, z0: r.y * size, x1: (r.x + 1) * size, z1: (r.y + 1) * size };
    const near = r.level >= NEAR ? await this.#around(box) : [], started = performance.now();
    const c = this.#canvas.getContext('2d')!, sheet: Sheet = { c, box, mpp: levelScale(r.level), level: r.level, theme: r.theme, density: r.density };
    const own = near.find((n) => box.x0 >= n.x && box.x0 < n.x + 512 && box.z0 >= n.z && box.z0 < n.z + 512);
    paintGround(this.#pixels.data, box, sheet.mpp, this.far, own?.ground ?? null, r.theme);
    c.putImageData(this.#pixels, 0, 0);
    drawFerries(sheet, this.ferries);
    if (near.length) for (const n of near) drawFootprints(sheet, n.buildings, n.x, n.z);
    else if (r.level >= 3) drawBoxes(sheet, this.far.buildings, this.rows);
    drawRoads(sheet, this.index);
    drawRails(sheet, this.rails);
    const image = this.#canvas.transferToImageBitmap();
    scope.postMessage({ type: 'tile', key: r.key, image, labels: r.level >= 3 ? streetLabels(this.index, box, r.level) : [], ms: performance.now() - started }, [image]);
  }

  /** The world tile of the box and those whose houses or shadows reach into it. */
  async #around(box: Rect): Promise<NearTile[]> {
    const reach = 24, jobs: Array<Promise<NearTile | null>> = [];
    for (let tz = Math.floor((box.z0 - reach) / 512); tz <= Math.floor((box.z1 + reach - 1) / 512); tz++) for (let tx = Math.floor((box.x0 - reach) / 512); tx <= Math.floor((box.x1 + reach - 1) / 512); tx++) jobs.push(this.near.get(tx, tz));
    return (await Promise.all(jobs)).filter((n) => n !== null);
  }

  answer(kind: keyof Questions, input: Questions[keyof Questions]['in']): unknown {
    if (kind === 'route') {
      const { from, to, car } = input as Questions['route']['in'];
      return this.router.route(from, to, car);
    }
    if (kind === 'streets') {
      const { text, near, limit } = input as Questions['streets']['in'];
      return find(this.streets, text, near, limit).map(({ item, points }) => ({ name: item.name, x: item.x, z: item.z, neighbourhood: item.neighbourhood, points }));
    }
    if (kind === 'street') {
      const { x, z, reach } = input as Questions['street']['in'], { edges, names } = this.index.roads;
      const hit = this.index.nearest(x, z, (e) => edges.name[e] > 0, reach);
      return hit && names[edges.name[hit.edge]];
    }
    return this.router.kerb(input as Questions['kerb']['in']);
  }
}

let city: Promise<City> | null = null, wanted: TileRequest[] = [], busy = false, drawing = '';

async function open(base: string, poiTypes: readonly string[], tiles: readonly string[]): Promise<City> {
  const started = performance.now();
  const get = async (file: string): Promise<Response> => {
    const r = await fetch(new URL(file, base));
    if (!r.ok) throw new Error(`${file}: ${r.status}`);
    return r;
  };
  const [far, roads, rails, ferries] = await Promise.all([
    get('far.owc').then((r) => r.arrayBuffer()).then(openFar), get('roads.owc').then((r) => r.arrayBuffer()).then(openRoads),
    get('rails.owc').then((r) => r.arrayBuffer()).then(openRails), get('ferries.json').then((r) => r.json() as Promise<FerryLine[]>),
  ]);
  const made = new City(far, new RoadIndex(roads), rails, ferries, new NearTiles(base, poiTypes, tiles));
  scope.postMessage({ type: 'ready', ms: performance.now() - started });
  return made;
}

/** One tile at a time; between two tiles new wishes and questions get through. */
async function work(): Promise<void> {
  if (busy || !city) return;
  busy = true;
  try {
    const c = await city;
    for (let next = wanted.shift(); next; next = wanted.shift()) {
      drawing = next.key;
      await c.draw(next);
      drawing = '';
      await new Promise((done) => setTimeout(done));
    }
  } catch (error) {
    scope.postMessage({ type: 'failed', message: String(error) });
  }
  busy = false;
}

scope.onmessage = ({ data: m }) => {
  if (m.type === 'open') city = open(m.base, m.poiTypes, m.tiles);
  else if (m.type === 'want') wanted = m.tiles.filter((t) => t.key !== drawing);
  else void city?.then((c) => scope.postMessage({ type: 'answer', id: m.id, output: c.answer(m.kind, m.input) }), () => scope.postMessage({ type: 'answer', id: m.id, output: null }));
  void work();
};
