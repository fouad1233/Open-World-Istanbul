import type { EntityRef, EntityService, RoadGraphService } from '@contracts';
import type { Line } from './line.ts';
import type { TrackPoint } from './circuit.ts';

interface Gate { u: number; edge: number; direction: 1 | -1; /** The light belongs to the road that crosses: go while it is red. */ crossing: boolean }

/** Metres of track that are searched for lights at once. */
const CHUNK = 64;
/** The nose stops so far before the middle of a junction. */
const BEFORE = 14;

/** Traffic lights along a tram line, found in the road graph when a tram comes near. */
export class Lights {
  readonly #line: Line;
  readonly #roads: RoadGraphService;
  readonly #chunks = new Map<number, Gate[]>();

  constructor(line: Line, roads: RoadGraphService) {
    this.#line = line;
    this.#roads = roads;
  }

  /** The next light within `reach` metres of `nose`: metres to its line, and whether a tram has to stop. */
  next(nose: number, reach: number): { distance: number; red: boolean } | null {
    const { circuit } = this.#line;
    let best: { distance: number; red: boolean } | null = null;
    for (let c = Math.floor(nose / CHUNK); c * CHUNK < nose + reach + BEFORE; c++) for (const g of this.#gates(c * CHUNK)) {
      const distance = circuit.wrap(g.u - nose);
      if (distance > reach || (best && best.distance <= distance)) continue;
      const s = this.#roads.signal(g.edge, g.direction);
      best = { distance, red: g.crossing ? s === 'green' || s === 'yellow' : s === 'red' };
    }
    return best;
  }

  #gates(from: number): Gate[] {
    const { circuit } = this.#line, key = Math.floor(circuit.wrap(from) / CHUNK), known = this.#chunks.get(key);
    if (known) return known;
    const found = new Map<number, Gate & { fit: number }>(), leg = circuit.legAt(key * CHUNK), roads = this.#roads;
    for (let u = key * CHUNK; u < Math.min((key + 1) * CHUNK, circuit.length); u += 4) {
      circuit.at(u, leg, P);
      const fx = -Math.sin(P.yaw), fz = -Math.cos(P.yaw);
      for (const id of roads.edgesNear(P.x, P.z, 12)) for (const direction of [1, -1] as const) {
        if (roads.signal(id, direction) === 'none') continue;
        const e = roads.edge(id), node = direction > 0 ? e.to : e.from, at = direction > 0 ? e.points.at(-1)! : e.points[0]!, before = direction > 0 ? e.points.at(-2)! : e.points[1]!;
        const dx = at[0] - P.x, dz = at[2] - P.z, along = dx * fx + dz * fz;
        if (Math.abs(along) > 2 || Math.abs(dx * fz - dz * fx) > 11 || Math.abs(at[1] - P.y) > 3) continue;
        const l = Math.hypot(at[0] - before[0], at[2] - before[2]) || 1, fit = ((at[0] - before[0]) * fx + (at[2] - before[2]) * fz) / l;
        const crossing = Math.abs(fit) < 0.5, score = fit > 0.75 ? 2 : crossing ? 1 : 0;
        if (!score || (found.get(node)?.fit ?? 0) >= score) continue;
        found.set(node, { u: circuit.wrap(u + along - BEFORE), edge: id, direction, crossing, fit: score });
      }
    }
    const list = [...found.values()];
    this.#chunks.set(key, list);
    return list;
  }
}

/** The nearest living or driving thing on the rails before a train. */
export function onTheTrack(line: Line, leg: number, nose: number, reach: number, width: number, entities: EntityService, skip: (e: EntityRef) => boolean): { who: EntityRef; distance: number } | null {
  const { circuit } = line;
  circuit.at(nose + reach / 2, leg, P);
  const near = entities.near(P, reach / 2 + 4, KINDS), list = near.filter((e) => e.alive && !skip(e));
  if (!list.length) return null;
  for (let d = 0.5; d < reach; d += 2) {
    circuit.at(nose + d, leg, P);
    for (const who of list) {
      const dx = who.position.x - P.x, dz = who.position.z - P.z, room = width / 2 + 0.25 + (who.kind === 'vehicle' ? 0.9 : 0.25), long = who.kind === 'vehicle' ? Math.min(who.radius, 4) : 1.1;
      if (Math.abs(who.position.y - P.y) > 2.2) continue;
      const along = -(dx * Math.sin(P.yaw) + dz * Math.cos(P.yaw)), aside = dx * Math.cos(P.yaw) - dz * Math.sin(P.yaw);
      if (Math.abs(aside) < room && Math.abs(along) < long) return { who, distance: d };
    }
  }
  return null;
}

const KINDS = ['npc', 'player', 'vehicle'] as const;
const P: TrackPoint = { x: 0, y: 0, z: 0, yaw: 0, pitch: 0 };
