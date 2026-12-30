import type { BridgeWay, StreetTile } from '@contracts/ext/streets.ts';
import type { TileData } from '@contracts';
import { hash2 } from '@core/math/index.ts';
import { GROUND, groundIndex } from '@kit/world/index.ts';
import { lookIndex, LOOKS, lookOf } from '../looks.ts';
import { buildAirfield, buildSlabJoints } from './airfield.ts';
import { buildBarriers } from './barriers.ts';
import { Boxes } from './boxes.ts';
import { MeshWriter, SolidWriter } from './buffers.ts';
import { collisionCells } from './cells.ts';
import { type BuiltDeck, buildDecks, deckAt, deckTops } from './decks.ts';
import { drape, type Sink } from './drape.ts';
import { buildEdging } from './edging.ts';
import { buildFixtures, buildGutters } from './fixtures.ts';
import { buildKerbs, type Kerbs, kerbTops } from './kerbs.ts';
import { simplify } from './line.ts';
import { MARK } from './mark-kinds.ts';
import { type DeckTop, MarkWriter } from './marks.ts';
import { buildPaint, OIL_REACH } from './paint.ts';
import { isAsphalt, isTraffic, layAngle, LIFT, middleOf, Plan, RAISED } from './plan.ts';
import { polygonOf, type Region, regionArea } from './region.ts';
import { buildQuay } from './quay.ts';
import { Relief } from './relief.ts';
import { buildStairs } from './stairs.ts';
import { buildVerges } from './verges.ts';

/** Corners flatter than this many metres are left out. */
const CORNER = 0.03;
const PATH = groundIndex('path');

/** All geometry of one tile. Pure: the same tile gives the same result, in a worker or in a test. */
export function buildStreets(tile: TileData, ways: readonly BridgeWay[] = [], walls: readonly Float32Array[] = []): StreetTile {
  const started = performance.now(), relief = new Relief(tile.heights), plan = new Plan(tile, relief);
  const ground = new MeshWriter(), markMesh = new MeshWriter(), solid = new SolidWriter(), screens = new MeshWriter(), boxes = new Boxes(), marks = new MarkWriter(markMesh, plan);
  const { surfaces } = tile, polygons = Array.from({ length: surfaces.count }, (_, p) => ({ region: polygonOf(surfaces, p).map((r) => simplify(r, CORNER, true)).filter((r) => r.length >= 6), ground: surfaces.ground[p] })).filter((p) => p.region.length > 0);
  for (const p of polygons) plan.paint(p.region, p.ground);

  // What bodies stand on besides the terrain: triangle ranges of the ground mesh.
  const raised: Array<[number, number]> = [], kerbs: Kerbs = { lines: [], tops: [] }, paving = new Paving(plan, ground);
  for (const { region, ground: g } of polygons) {
    const [x, z] = middleOf(region), wx = Math.round(tile.x + x), wz = Math.round(tile.z + z), id = GROUND[g].id;
    const look = lookOf(id, regionArea(region), wx, wz, plan.paving(x, z)?.pavers), seed = Math.floor(hash2(wx, wz, 70) * 255), full = RAISED[g], from = ground.triangles;
    if (look < 0) continue;
    const stairs = id === 'steps' && buildStairs(plan, region, seed, ground);
    if (!stairs) paving.lay(region, look, full, seed);
    if (full > 0) buildKerbs(plan, region, full, seed, ground, kerbs);
    if (stairs || full > 0) raised.push([from, ground.triangles]);
  }

  const decks = deckTops(plan), before = ground.triangles;
  buildDecks(plan, decks, ways, { ground, solid, screens, boxes, marks });
  const deckTriangles: Array<[number, number]> = [[before, ground.triangles]];

  buildPaint(plan, tile.marks, marks, () => undefined);
  if (tile.deckMarks) buildPaint(plan, tile.deckMarks, marks, (x, z) => deckAt(decks, x, z)?.built.top);
  else paintWays(plan, ways, decks, marks);
  buildAirfield(plan, marks);
  // Streets that end at a lawn: a kerb where a district wants one, elsewhere dust.
  const edged = new Set(polygons.filter((p) => (isTraffic(p.ground) || p.ground === PATH) && plan.paving(...middleOf(p.region))?.kerbs));
  for (const p of polygons) if (isAsphalt(p.ground) && !edged.has(p)) buildVerges(plan, p.region, markMesh);
  buildBarriers(plan, solid, screens, boxes);
  buildQuay(plan, walls, solid);

  // Detail that is drawn near the camera only comes last.
  const groundBase = ground.triangles, markBase = markMesh.triangles;
  kerbTops(kerbs, ground);
  for (const p of edged) buildEdging(plan, p.region, p.ground, 128, ground);
  buildGutters(plan, kerbs.lines, markMesh);
  buildFixtures(plan, kerbs.lines, marks);
  buildSlabJoints(plan, marks);

  return { ground: ground.done(groundBase), marks: markMesh.done(markBase), solid: solid.done(), screens: screens.done(), firm: collisionCells(4, ground, deckTriangles, boxes.data), raised: collisionCells(8, ground, raised, []), ms: performance.now() - started };
}

/** Lanes and edge lines for bridges, from the road graph, by the same rules as `tools/geo/owi_geo/surf_paint.py`. */
function paintWays(plan: Plan, ways: readonly BridgeWay[], decks: readonly BuiltDeck[], out: MarkWriter): void {
  for (const w of ways) {
    const n = w.points.length / 3, lanes = w.forward + w.backward, line: number[] = [];
    let top: DeckTop | undefined;
    for (let i = 0; i < n; i++) {
      const x = w.points[i * 3] - plan.tile.x, z = w.points[i * 3 + 2] - plan.tile.z;
      line.push(x, z);
      top ??= deckAt(decks, x, z, w.points[i * 3 + 1])?.built.top;
    }
    if (!top || lanes < 2 || w.width < 5.4) continue;
    const step = (w.width - (w.fast ? 1.6 : 0.4)) / lanes, middle = ((w.backward - w.forward) / 2) * step;
    for (let k = 1 - w.backward; k < w.forward; k++) out.strip(line, { kind: k === 0 && w.backward ? MARK.lane : MARK.dashedLane, half: 0.075, amount: 9 / 25, right: OIL_REACH }, top, middle + k * step);
    if (w.fast) for (const side of [-1, 1]) out.strip(line, { kind: MARK.solid, half: 0.1 }, top, side * (w.width / 2 - 0.3));
  }
}

/** Lays one polygon of paving on the terrain. */
class Paving implements Sink {
  readonly #plan: Plan;
  readonly #out: MeshWriter;
  readonly #seen = new Map<number, number>();
  readonly #normal = [0, 1, 0];
  #look = 0;
  #seed = 0;
  #full = 0;
  #cos = 1;
  #sin = 0;

  constructor(plan: Plan, out: MeshWriter) {
    this.#plan = plan;
    this.#out = out;
  }

  lay(region: Region, look: number, full: number, seed: number): void {
    // Asphalt has no direction and must not change at the tile border.
    const angle = LOOKS[look].texture === 'asphalt' || look === lookIndex('concrete') ? 0 : layAngle(region);
    [this.#look, this.#seed, this.#full, this.#cos, this.#sin] = [look, seed, full, Math.cos(angle), Math.sin(angle)];
    this.#seen.clear();
    drape(region, this.#plan.relief, this);
  }

  bends(x0: number, z0: number, x1: number, z1: number): boolean {
    return this.#full > 0 && this.#plan.nearRamp(x0, z0, x1, z1);
  }

  vertex(x: number, z: number): number {
    const key = Math.round(x * 1024) * 0x200000 + Math.round(z * 1024), known = this.#seen.get(key);
    if (known !== undefined) return known;
    const { relief } = this.#plan, n = this.#normal;
    relief.normal(x, z, n);
    const y = relief.height(x, z) + LIFT + (this.#full ? this.#plan.raise(x, z, this.#full) : 0);
    const id = this.#out.vertex(x, y, z, n[0], n[1], n[2], x * this.#cos + z * this.#sin, z * this.#cos - x * this.#sin, this.#look, this.#seed, 0, 255);
    this.#seen.set(key, id);
    return id;
  }

  triangle(a: number, b: number, c: number): void {
    this.#out.triangle(a, b, c);
  }
}
