import { beforeAll, describe, expect, it } from 'vitest';
import { hasMap, openCity, StreetCorner, toLocal } from './bench.ts';

/** Simulated seconds per place; `HOUR=1` runs a full hour each. */
const SECONDS = process.env.TRAFFIC_HOUR ? 3600 : 300;

const PLACES = { Taksim: [41.0369, 28.985], Levent: [41.0782, 29.0118], Kadikoy: [40.9906, 29.0263] } as const;

describe.skipIf(!hasMap)('traffic on the real map', () => {
  let roads: Awaited<ReturnType<typeof openCity>>, clock = { time: 0 };
  beforeAll(async () => void (roads = await openCity(() => clock.time)), 60_000);

  it.each(Object.entries(PLACES))('flows around %s in the evening rush', (name, [lat, lon]) => {
    clock = { time: 0 };
    const corner = new StreetCorner(roads, toLocal(lat, lon), 18.2, 7);
    corner.run(SECONDS, 1 / 30, () => (clock.time = corner.sim.time));
    const { report, sim, speeds, touching } = corner, metres = [...speeds.values()].reduce((s, v) => s + v.metres, 0), seconds = [...speeds.values()].reduce((s, v) => s + v.seconds, 0);
    console.log(name, `${sim.agents.size}/${corner.spawner.wanted} cars r=${corner.spawner.radius.toFixed(0)}`, `mean ${((metres / seconds) * 3.6).toFixed(1)} km/h, ${report.km.toFixed(0)} km`,
      `touching ${touching.size} pairs, ${[...touching.values()].filter((s) => s > 2).length} long`, `stuck out ${report.removedStuck}, longest ${report.longest.toFixed(0)} s`, `red ${sim.tally.red}/${sim.tally.junctions}, honks ${sim.tally.honks}`,
      `cpu ${((report.cpu / report.seconds) / 60).toFixed(3)} ms per frame at 60`, JSON.stringify(Object.fromEntries(Object.entries(report.reasons).map(([k, v]) => [k, Math.round(v)]))),
      [...speeds].map(([k, v]) => `${k} ${((v.metres / v.seconds) * 3.6).toFixed(0)}`).join(' '));
    expect(sim.agents.size).toBeGreaterThan(20);
    expect((metres / seconds) * 3.6).toBeGreaterThan(8);
    // Longer than any light or queue: grid-lock.
    expect(report.longest).toBeLessThan(180);
    expect(touching.size / report.km).toBeLessThan(0.5);
    expect(sim.tally.red / sim.tally.junctions).toBeLessThan(0.02);
  }, 1_200_000);

  it('jams the first bridge in the evening and leaves it nearly empty at four', () => {
    const count = (hour: number): number => {
      clock = { time: 0 };
      const corner = new StreetCorner(roads, toLocal(41.0452, 29.0343), hour, 7);
      corner.run(20, 1 / 30, () => (clock.time = corner.sim.time));
      return [...corner.sim.agents].filter((a) => a.arc.edge.bridge && a.arc.rank >= 7).length;
    };
    const evening = count(18.2), night = count(4);
    console.log(`bridge: ${evening} at 18:12, ${night} at 4:00`);
    expect(evening).toBeGreaterThan(30);
    expect(night).toBeLessThan(evening / 2);
  });
});
