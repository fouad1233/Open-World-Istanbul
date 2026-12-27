import { beforeAll, describe, expect, it } from 'vitest';
import { hasMap, openCity, StreetCorner, toLocal } from './bench.ts';
import { nose, rear, type Agent } from './sim/agent.ts';

/** Simulated seconds per place; `TRAFFIC_LONG=1` runs ten minutes each. */
const SECONDS = process.env.TRAFFIC_LONG ? 600 : 150;

const PLACES = {
  Barbaros: [41.0480, 29.0100], coast: [41.045, 29.018], Karakoy: [41.0232, 28.976], 'night coast': [41.060, 29.034], Fatih: [41.0187, 28.950], bridge: [41.0455, 29.034], 'E-5': [41.0668, 28.993],
  Taksim: [41.0369, 28.985], Kadikoy: [40.9906, 29.0263], 'second bridge': [41.0905, 29.0560], TEM: [41.105, 29.01], Uskudar: [41.0262, 29.0155],
} as const;

/** Who is it really waiting for? Follows the queue to its head. */
function head(a: Agent, crowd: Iterable<Agent>): Agent {
  let h = a;
  for (let n = 0; n < 30 && h.reason === 'leader'; n++) {
    let next: Agent | null = null, least = 14;
    for (const o of crowd) {
      if (o === h) continue;
      const dx = o.fx - h.fx, dz = o.fz - h.fz, ahead = -dx * Math.sin(h.yaw) - dz * Math.cos(h.yaw), d = Math.hypot(dx, dz) - rear(o) - nose(h);
      if (ahead > 0 && d < least) [next, least] = [o, d];
    }
    if (!next || next === a) break;
    h = next;
  }
  return h;
}

describe.skipIf(!hasMap)('traffic flows', () => {
  let roads: Awaited<ReturnType<typeof openCity>>, clock = { time: 0 };
  beforeAll(async () => void (roads = await openCity(() => clock.time)), 60_000);

  it.each(Object.entries(PLACES).flatMap(([name, at]) => [[name, 18.2, at], [name, 1, at]] as const))('around %s at %s', async (name, hour, [lat, lon]) => {
    clock = { time: 0 };
    const corner = new StreetCorner(roads, toLocal(lat, lon), hour, 7), { sim, report, touching } = corner, heads = new Map<string, number>();
    const parked = await corner.park(1);
    let cars = 0, stands = 0, big = 0, bigStands = 0, metres = 0, limit = 0, steps = 0;
    corner.run(SECONDS, 1 / 30, () => {
      clock.time = sim.time;
      if (steps++ % 15) return;
      for (const a of sim.agents) {
        const fast = a.arc.rank >= 8, still = a.stuck > 20;
        cars++;
        if (still) stands++;
        if (fast) {
          big++;
          metres += a.v;
          limit += a.arc.limit;
          if (still) bigStands++;
        }
        if (!still) continue;
        const h = head(a, sim.agents), key = `${h.reason}${h.halt ? `/${h.halt.kind}` : ''} ${h.arc.edge.class} ${h.fx.toFixed(0)},${h.fz.toFixed(0)}${h.turn ? ' in' : ''}`;
        heads.set(key, (heads.get(key) ?? 0) + 0.5);
      }
    });
    const all = [...corner.speeds.values()], mean = (3.6 * all.reduce((s, v) => s + v.metres, 0)) / all.reduce((s, v) => s + v.seconds, 0), share = stands / cars, flow = limit ? metres / limit : 1;
    console.log(`${name} ${hour}h ${sim.agents.size} cars, ${parked} parked | standing >20s ${(100 * share).toFixed(1)}% longest ${report.longest.toFixed(0)}s | mean ${mean.toFixed(0)} km/h, motorway ${(100 * flow).toFixed(0)}% of limit, standing ${big ? ((100 * bigStands) / big).toFixed(1) : '-'}% (${big}) | touch ${touching.size} (${[...touching.values()].filter((s) => s > 2).length} long) in ${report.km.toFixed(0)} km | out ${report.removedStuck} | cpu ${((report.cpu / report.seconds) / 60).toFixed(3)} | ${[...heads].sort((p, q) => q[1] - p[1]).slice(0, 4).map(([k, v]) => `${k} ${v.toFixed(0)}`).join('; ')}`);
    expect(share).toBeLessThan(0.05);
  }, 240_000);
});
