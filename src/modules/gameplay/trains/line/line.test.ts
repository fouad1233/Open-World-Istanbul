import { readFileSync } from 'node:fs';
import { beforeAll, describe, expect, it } from 'vitest';
import type { RailLineDef, RailService } from '@contracts';
import { SeededRng } from '@core';
import { openRails } from '@kit/world/index.ts';
import type { TrackPoint, Tracks } from './circuit.ts';
import { Line } from './line.ts';

const defs = import.meta.glob<RailLineDef>('/src/content/rail/*.json', { eager: true, import: 'default' });
const cars = import.meta.glob<{ dimensions: { length: number; width: number } }>('/src/content/vehicles/*/vehicle.json', { eager: true, import: 'default' });
const sizeOf = (id: string): { length: number; width: number } => cars[`/src/content/vehicles/${id}/vehicle.json`]!.dimensions;
const network = import.meta.glob<{ RailNetwork: new (data: unknown) => Tracks & RailService }>('/src/modules/engine/rails/network/rail-network.ts');
let net: Tracks & RailService;
const lines: Line[] = [];

beforeAll(async () => {
  const b = readFileSync('public/worlds/istanbul/rails.owc');
  const { RailNetwork } = await Object.values(network)[0]!();
  net = new RailNetwork(await openRails(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer));
  for (const d of Object.values(defs)) lines.push(new Line(net, net.lines.get(d.id)!, d, sizeOf(d.vehicle)));
});

/** Points along the train, about every 6 m. */
function body(line: Line, i: number): TrackPoint[] {
  const r = line.runs[i]!, { half } = line.circuit, n = Math.max(2, Math.ceil(half / 3)), leg = r.leg;
  return Array.from({ length: n + 1 }, (_, k) => line.circuit.at(r.u - half + 0.5 + ((2 * half - 1) * k) / n, leg, { x: 0, y: 0, z: 0, yaw: 0, pitch: 0 }));
}

/** Smallest distance between any two trains of a line. */
function closest(line: Line): number {
  const all = line.runs.map((r, i) => (r.away ? null : { r, pts: body(line, i) }));
  let least = Infinity;
  for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) {
    const a = all[i], b = all[j];
    if (!a || !b || Math.hypot(a.pts[0]!.x - b.pts[0]!.x, a.pts[0]!.z - b.pts[0]!.z) > 4 * line.circuit.half + 20) continue;
    for (const p of a.pts) for (const q of b.pts) if (Math.abs(p.y - q.y) < 4) least = Math.min(least, Math.hypot(p.x - q.x, p.z - q.z));
  }
  return least;
}

describe('a day on every line', () => {
  it('has a vehicle that exists for every line', () => {
    expect(lines.length).toBe(net.lines.size);
  });

  it('stands at its marks, keeps its headway, never touches another train', () => {
    const report: string[] = [];
    for (const line of lines) {
      const dt = 0.5, passes = new Map<number, number[]>(), was = line.runs.map((r) => r.stop);
      let least = Infinity, off = 0, jump = 0, before = line.runs.map((r) => r.u);
      const day = Math.min(86_400, line.table.period * 1.2 + 600);
      for (let t = 0; t < day; t += dt) {
        line.step(dt);
        for (const [i, r] of line.runs.entries()) {
          const s = r.stop;
          if (s >= 0) {
            off = Math.max(off, Math.abs(r.u - line.circuit.wrap(line.circuit.stops[s]!.u)) % line.circuit.length);
            if (was[i] !== s) (passes.get(s) ?? passes.set(s, []).get(s)!).push(t);
          }
          was[i] = s;
          const du = line.circuit.wrap(r.u - before[i]!);
          jump = Math.max(jump, du > line.circuit.length / 2 ? 0 : du / dt - line.def.topSpeedKmh / 3.6);
          before[i] = r.u;
        }
        if (Math.round(t / dt) % 6 === 0) least = Math.min(least, closest(line));
      }
      const headway = line.table.period / line.runs.length, gaps = [...passes.values()].flatMap((p) => p.slice(1).map((x, i) => x - p[i]!));
      report.push(`${line.id}: ${line.runs.length} trains, round ${(line.table.period / 60).toFixed(1)} min, every ${headway.toFixed(0)} s, closest ${least.toFixed(1)} m, off mark ${off.toFixed(3)} m`);
      expect(off, line.id).toBeLessThan(0.5);
      expect(jump, line.id).toBeLessThan(0.5);
      expect.soft(least, line.id).toBeGreaterThan(sizeOf(line.def.vehicle).width);
      for (const g of gaps) expect(Math.abs(g - headway), line.id).toBeLessThan(3.1);
      expect(passes.size, line.id).toBe(line.circuit.stops.length);
    }
    process.stderr.write(report.join('\n') + '\n');
  }, 240_000);

  it('recovers from red lights and people on the track', () => {
    const line = lines.find((l) => l.id === 't1')!, rng = new SeededRng('day'), dt = 0.25, until = new Map<number, number>();
    let least = Infinity, latest = 0, backwards = 0, hardest = 0, v = line.runs.map((r) => r.v);
    for (let t = 0; t < 7200; t += dt) {
      for (const [i, r] of line.runs.entries()) {
        r.free = Infinity;
        if (!until.has(i) && t < 5400 && rng.chance(0.0006)) until.set(i, t + rng.range(10, 70));
        const end = until.get(i);
        if (end !== undefined) (t < end ? (r.free = 30) : until.delete(i));
        if (end !== undefined && t < end && r.v < 3) r.free = Math.min(r.free, 2);
      }
      const u = line.runs.map((r) => r.u);
      line.step(dt);
      line.runs.forEach((r, i) => {
        const du = line.circuit.wrap(r.u - u[i]!);
        if (du > 40) backwards++;
        hardest = Math.max(hardest, (v[i]! - r.v) / dt);
        latest = Math.max(latest, r.late);
        v[i] = r.v;
      });
      if (Math.round(t / dt) % 20 === 0) least = Math.min(least, closest(line));
    }
    process.stderr.write(`t1 disturbed: closest ${least.toFixed(1)} m, latest ${latest.toFixed(0)} s, at the end ${Math.max(...line.runs.map((r) => r.late)).toFixed(0)} s, hardest brake ${hardest.toFixed(2)}\n`);
    expect(backwards).toBe(0);
    expect(least).toBeGreaterThan(2.65);
    expect(hardest).toBeLessThan(2.7);
    expect(latest).toBeGreaterThan(20);
  }, 120_000);
});
