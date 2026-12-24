import { describe, expect, it } from 'vitest';
import type { RoadEdge, RoadGraphService, Vec3 } from '@contracts';
import '@contracts/ext/roads.ts';
import type { SignalService } from '@contracts/ext/roads.ts';
import { SeededRng } from '@core';
import { vehiclesOn, rush } from '../fleet/demand.ts';
import { Line } from '../pilot/line.ts';
import { Net } from '../net/net.ts';
import { rear, temperOf, type Agent } from './agent.ts';
import { TrafficSim } from './traffic-sim.ts';

type Light = 'green' | 'yellow' | 'red';
type Spec = [from: number, to: number, forward: number, backward: number, kind?: RoadEdge['class']];

/** Streets between points on a plane. */
function town(nodes: ReadonlyArray<[number, number]>, specs: readonly Spec[], light?: () => Light): Net {
  const edges = specs.map(([from, to, lanesForward, lanesBackward, kind = 'primary'], id): RoadEdge => {
    const a: Vec3 = [nodes[from][0], 0, nodes[from][1]], b: Vec3 = [nodes[to][0], 0, nodes[to][1]];
    return { id, from, to, class: kind, name: '', length: Math.hypot(b[0] - a[0], b[2] - a[2]), width: (lanesForward + lanesBackward) * 3.3 + 0.4, lanesForward, lanesBackward, speedLimit: 50, bridge: false, tunnel: false, points: [a, b] };
  });
  const roads = {
    edge: (id: number) => edges[id], edgeCount: edges.length, nodePosition: (n: number): Vec3 => [nodes[n][0], 0, nodes[n][1]], laneWidth: () => 3.3, isRoundabout: () => false, allows: () => true,
    exits: (n: number) => edges.flatMap((e) => [...(e.from === n && e.lanesForward ? [{ edge: e.id, direction: 1 as const }] : []), ...(e.to === n && e.lanesBackward ? [{ edge: e.id, direction: -1 as const }] : [])]),
    edgesNear: (x: number, z: number) => edges.filter((e) => [e.from, e.to].some((n) => nodes[n][0] === x && nodes[n][1] === z)).map((e) => e.id),
  } as unknown as RoadGraphService;
  const signals = light && ({ approach: (edge: number) => (edge === 0 ? { light: light(), stop: 90, next: 5, post: {} } : null) } as unknown as SignalService);
  return new Net(roads, signals);
}

const CAR = { length: 4.4, width: 1.8, wheelbase: 2.6, slim: false };
const add = (sim: TrafficSim, arc: number, s: number, v = 8, lane = 0, body = CAR): Agent => sim.add({ arc, lane, s, v, body, top: 60, temper: temperOf(new SeededRng(3), 'calm') });
const run = (sim: TrafficSim, seconds: number, each?: () => void): void => {
  for (let i = 0; i < seconds * 30; i++) {
    sim.step(1 / 30);
    each?.();
  }
};

describe('one driver', () => {
  const long = town([[0, 0], [600, 0]], [[0, 1, 2, 1]]);

  it('keeps to the right and to the speed limit', () => {
    const sim = new TrafficSim(long, new SeededRng(1)), a = add(sim, 0, 20, 8, 1);
    run(sim, 20);
    // East is +x, so right of the way is +z.
    expect(a.fz).toBeCloseTo(3.3, 1);
    expect(a.yaw).toBeCloseTo(-Math.PI / 2, 2);
    expect(a.v * 3.6).toBeGreaterThan(38);
    expect(a.v * 3.6).toBeLessThan(52);
  });

  it('stands behind a stopped car, honks, then goes round it', () => {
    const sim = new TrafficSim(long, new SeededRng(1)), first = add(sim, 0, 200, 0), a = add(sim, 0, 100);
    first.halt = { arc: 0, s: 200, seconds: 60, kind: 'double', reached: true };
    let least = Infinity;
    run(sim, 30, () => {
      if (Math.abs(a.u - first.u) < 1.7 && a.s < first.s) least = Math.min(least, first.s - rear(first) - a.s - 0.9);
    });
    expect(least).toBeGreaterThan(0.2);
    expect(a.s).toBeGreaterThan(210);
  });
});

describe('junctions', () => {
  it('waits at red behind the line and goes at green', () => {
    let light: Light = 'red';
    const net = town([[0, 0], [100, 0], [300, 0], [100, 100]], [[0, 1, 1, 0], [1, 2, 1, 0], [1, 3, 1, 1]], () => light), sim = new TrafficSim(net, new SeededRng(2)), a = add(sim, 0, 20);
    run(sim, 20);
    expect(a.v).toBeLessThan(0.1);
    expect(a.s).toBeGreaterThan(82);
    expect(a.s).toBeLessThan(90);
    light = 'green';
    run(sim, 8);
    expect(a.arc.id).not.toBe(0);
    expect(sim.tally.red).toBe(0);
  });

  it('has couriers who run a red light in one go, counted once', () => {
    const net = town([[0, 0], [100, 0], [300, 0], [100, 100]], [[0, 1, 1, 0], [1, 2, 1, 0], [1, 3, 1, 1]], () => 'red'), sim = new TrafficSim(net, new SeededRng(2)), a = add(sim, 0, 20);
    a.temper.outlaw = true;
    let starts = 0, before = true;
    run(sim, 20, () => {
      const stands = a.v < 0.25;
      if (before && !stands) starts++;
      before = stands;
    });
    expect(a.arc.id).not.toBe(0);
    expect(sim.tally.red).toBe(1);
    expect(starts).toBeLessThan(3);
  });

  it('gets a long bus through a street shorter than the bus', () => {
    const net = town([[0, 0], [100, 0], [127, 0], [127, 200]], [[0, 1, 1, 1], [1, 2, 1, 1], [2, 3, 1, 1]]), sim = new TrafficSim(net, new SeededRng(2)), bus = add(sim, 0, 40, 6, 0, { length: 28, width: 2.5, wheelbase: 16, slim: false });
    let through = false;
    run(sim, 60, () => void (through ||= bus.arc.id === 4));
    expect(through).toBe(true);
  });

  it('lets the bigger road go first', () => {
    // A residential street meets a primary road; everybody drives straight on.
    const net = town([[-200, 0], [0, 0], [200, 0], [0, 200], [0, -200]], [[0, 1, 1, 0], [1, 2, 1, 0], [3, 1, 1, 0, 'residential'], [1, 4, 1, 0, 'residential']]), sim = new TrafficSim(net, new SeededRng(4));
    const big = add(sim, 0, 130, 12), small = add(sim, 4, 150, 8);
    big.plan = [2];
    small.plan = [6];
    let first: Agent | null = null, closest = Infinity;
    run(sim, 20, () => {
      if (!first && (big.arc.id === 2 || small.arc.id === 6)) first = big.arc.id === 2 ? big : small;
      closest = Math.min(closest, Math.hypot(big.fx - small.fx, big.fz - small.fz));
    });
    expect(first).toBe(big);
    expect(closest).toBeGreaterThan(2.6);
    expect(small.arc.id).toBe(6);
  });
});

describe('small things', () => {
  it('has rush hours and empty nights', () => {
    const net = town([[0, 0], [1000, 0]], [[0, 1, 1, 1]]), arc = net.arc(0);
    expect(rush(18)).toBeGreaterThan(rush(12));
    expect(vehiclesOn(arc, 1000, 4, 1, 1) / vehiclesOn(arc, 1000, 18, 1, 1)).toBeLessThan(0.1);
  });

  it('walks along a line, also round and round', () => {
    const square: Vec3[] = [[0, 0, 0], [100, 0, 0], [100, 0, 100], [0, 0, 100]], line = new Line(square, true), out = { x: 0, y: 0, z: 0 };
    line.advance(5, 0);
    line.ahead(5, 0, 120, out);
    expect(out).toEqual({ x: 100, y: 0, z: 25 });
    for (const [x, z] of [[100, 2], [98, 100], [2, 98]]) line.advance(x, z);
    line.ahead(0, 100, 150, out);
    expect(out.x).toBeCloseTo(50);
    const once = new Line(square);
    for (const [x, z] of [[99, 1], [99, 99], [1, 99]]) once.advance(x, z);
    expect(once.ahead(0, 100, 50, out)).toBeLessThan(1);
    expect(once.done).toBe(true);
  });
});
