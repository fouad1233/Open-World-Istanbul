import '@contracts/ext/npcs.ts';
import type { City as RunningCity } from './city.ts';
import { TILE_SIZE } from '@kit/world/index.ts';
import type { FootGrid } from '@contracts/ext/npcs.ts';
import type { Person } from '../body/person.ts';
import { paintFootGrid } from '../nav/paint.ts';
import { FootMap } from '../nav/foot-map.ts';
import { CELL, isRoad } from '../nav/cells.ts';

export interface Findings {
  people: number;
  /** Shares of all person-samples. */
  inWalls: number; onRoad: number; onRoadWithoutCrossing: number; stuck: number; moving: number;
  tasks: Record<string, number>;
  kinds: Record<string, number>;
  /** Milliseconds per frame. */
  ms: number;
  examples: string[];
}

/** Runs the city for some seconds of game time and looks at everybody twice a second. */
export function observe(city: RunningCity, seconds: number, dt = 1 / 30): Findings {
  const { services } = city.kernel.context, world = services.get('world'), roads = services.tryGet('roads')!, npcs = services.get('npcs'), map = new FootMap(), { x, z } = city.player.position;
  for (let tz = -1; tz <= 1; tz++) for (let tx = -1; tx <= 1; tx++) {
    const t = world.tile(`${Math.floor(x / TILE_SIZE) + tx}_${Math.floor(z / TILE_SIZE) + tz}`);
    if (!t) continue;
    const ways = roads.edgesNear(t.x + 256, t.z + 256, 384).map((e) => roads.edge(e)).filter((e) => e.bridge).map((e) => ({ xz: Float32Array.from(e.points.flatMap((p) => [p[0], p[2]])), width: e.width, use: (e.class === 'motorway' || e.class === 'trunk' ? 'none' : e.class === 'footway' ? 'foot' : 'road') as 'none' }));
    map.add(t.tx, t.tz, paintFootGrid(t, ways) as FootGrid);
  }
  const out: Findings = { people: 0, inWalls: 0, onRoad: 0, onRoadWithoutCrossing: 0, stuck: 0, moving: 0, tasks: {}, kinds: {}, ms: 0, examples: [] }, last = new Map<Person, { x: number; z: number; t: number }>();
  let samples = 0, looks = 0, next = 0, frames = 0;
  for (let t = 0; t < seconds; t += dt) {
    const a = performance.now();
    city.step(dt);
    out.ms += performance.now() - a;
    frames++;
    if (t < next) continue;
    next = t + 0.5;
    looks++;
    for (const p of npcs.all as ReadonlySet<Person>) {
      samples++;
      const c = map.cell(p.position.x, p.position.z), id = p.task?.id ?? 'none', step = p.path[p.next], crossing = step?.cross || p.path[p.next - 1]?.cross;
      out.tasks[id] = (out.tasks[id] ?? 0) + 1;
      out.kinds[p.archetype] = (out.kinds[p.archetype] ?? 0) + 1;
      if (p.moving) out.moving++;
      // Waiters and musicians of an arcade stand where the map only knows a building; a district puts them there on purpose.
      if (id !== 'station' && (c & 7) === CELL.blocked && map.sheet(p.position.x, p.position.z)) {
        out.inWalls++;
        if (out.examples.length < 12) out.examples.push(`wall ${p.archetype} ${id} ${p.position.x.toFixed(1)},${p.position.z.toFixed(1)}`);
      }
      if (isRoad(c)) {
        out.onRoad++;
        const lead = p.party && p.party.leader !== p ? p.party.leader : p;
        if (!crossing && !lead.path[lead.next]?.cross && !lead.path[lead.next - 1]?.cross) {
          out.onRoadWithoutCrossing++;
          if (out.examples.length < 12) out.examples.push(`road ${p.archetype} ${id} ${p.position.x.toFixed(1)},${p.position.z.toFixed(1)} v ${Math.hypot(p.velocity.x, p.velocity.z).toFixed(2)}`);
        }
      }
      if (id !== 'stroll' && id !== 'errand') continue;
      const l = last.get(p);
      if (!l || Math.hypot(l.x - p.position.x, l.z - p.position.z) > 0.7) last.set(p, { x: p.position.x, z: p.position.z, t });
      else if (t - l.t > 20 && p.waited < 2) {
        out.stuck++;
        if (out.examples.length < 12) out.examples.push(`stuck ${p.archetype} ${id} ${p.position.x.toFixed(1)},${p.position.z.toFixed(1)} path ${p.next}/${p.path.length} pace ${p.pace.toFixed(1)}`);
      }
    }
  }
  const share = (n: number): number => +(n / (samples || 1)).toFixed(4);
  return { ...out, people: Math.round(samples / looks), inWalls: share(out.inWalls), onRoad: share(out.onRoad), onRoadWithoutCrossing: share(out.onRoadWithoutCrossing), stuck: share(out.stuck), moving: share(out.moving), ms: +(out.ms / frames).toFixed(3) };
}
