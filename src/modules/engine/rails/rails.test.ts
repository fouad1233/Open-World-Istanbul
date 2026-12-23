import { existsSync, readFileSync } from 'node:fs';
import { beforeAll, describe, expect, it } from 'vitest';
import type { MeshData, TileKey, TileRails } from '@contracts';
import { openRails, openTile, TILE_SIZE } from '@kit/world/index.ts';
import { RailNetwork } from './network/rail-network.ts';
import { buildRails } from './tracks/build.ts';
import { joinTracks, spotAt } from './tracks/chains.ts';
import { HEAD } from './tracks/sizes.ts';

/** Lines as x, y, z triples. */
function rails(...lines: Array<{ kind: number; flags?: number; pts: number[] }>): TileRails {
  const start = [0], xz: number[] = [], y: number[] = [];
  for (const l of lines) {
    for (let i = 0; i < l.pts.length; i += 3) xz.push(l.pts[i], l.pts[i + 2]), y.push(l.pts[i + 1]);
    start.push(y.length);
  }
  return { count: lines.length, start: Uint32Array.from(start), xz: Float32Array.from(xz), y: Float32Array.from(y), kind: Uint8Array.from(lines, (l) => l.kind), flags: Uint8Array.from(lines, (l) => l.flags ?? 0) };
}

describe('tracks', () => {
  it('joins the pieces of a track and goes straight on at a switch', () => {
    const chains = joinTracks(rails(
      { kind: 0, pts: [100, 1, 100, 200, 1, 100] }, { kind: 0, flags: 1, pts: [300, 1, 100, 200, 1, 100] }, { kind: 0, pts: [200, 1, 100, 300, 1, 130] }, { kind: 0, flags: 2, pts: [300, 1, 100, 400, -5, 100] },
    ));
    expect(chains.map((c) => Math.round(c.s[c.count - 1]))).toEqual([200, 104]);
    const past = spotAt(chains[0], 150);
    expect([past.x, past.z, Math.abs(past.dx)]).toEqual([expect.closeTo(250, 3), 100, 1]);
    expect(chains[0].flags[spotAt(chains[0], 150).x > 200 ? (chains[0].p[0] < 150 ? 1 : 0) : 0]).toBe(1);
  });
});

const ROOT = 'public/worlds/istanbul/';
const read = (name: string): ArrayBuffer => {
  const b = readFileSync(ROOT + name);
  return b.buffer.slice(b.byteOffset, b.byteOffset + b.length) as ArrayBuffer;
};

/** Share of triangles whose winding agrees with the normals of their corners. */
function facing(m: MeshData): number {
  let good = 0;
  for (let i = 0; i < m.indices.length; i += 3) {
    const [a, b, c] = [m.indices[i] * 3, m.indices[i + 1] * 3, m.indices[i + 2] * 3], p = m.positions, n = m.normals, u = [0, 1, 2].map((k) => p[b + k] - p[a + k]), v = [0, 1, 2].map((k) => p[c + k] - p[a + k]);
    if ((u[1] * v[2] - u[2] * v[1]) * n[a] + (u[2] * v[0] - u[0] * v[2]) * n[a + 1] + (u[0] * v[1] - u[1] * v[0]) * n[a + 2] > -1e-6) good++;
  }
  return good / (m.indices.length / 3);
}

describe.skipIf(!existsSync(`${ROOT}rails.owc`))('the real lines', () => {
  let net: RailNetwork;
  beforeAll(async () => void (net = new RailNetwork(await openRails(read('rails.owc')))));

  it('has every line in both directions', () => {
    expect([...net.lines.keys()]).toEqual(expect.arrayContaining(['m2', 'marmaray', 't1', 't2', 't3', 'tunel', 'teleferik-macka']));
    expect(net.ways.has('t3:back')).toBe(false);
    for (const way of net.ways.values()) {
      if (way.opposite) expect(net.ways.get(way.opposite)!.opposite).toBe(way.id);
      const s = way.stations.map((o) => o.s);
      expect(s).toEqual([...s].sort((a, b) => a - b));
      for (const at of s) expect(at).toBeLessThanOrEqual(way.length + 0.01);
    }
  });

  it('samples without jumps, and slopes stay possible', () => {
    for (const way of net.ways.values()) {
      const steep = net.lines.get(way.line)!.kind === 'cable-car' ? 1.2 : 0.35, last = { x: 0, y: 0, z: 0, yaw: 0, pitch: 0 }, p = { ...last };
      net.sample(way.id, 0, last);
      for (let s = 3; s < way.length; s += 3) {
        net.sample(way.id, s, p);
        expect(Math.hypot(p.x - last.x, p.y - last.y, p.z - last.z)).toBeLessThan(3.02);
        expect(Math.abs(p.pitch)).toBeLessThan(steep);
        Object.assign(last, p);
      }
    }
  });

  it('knows tunnels, circles and the nearest station', () => {
    const t3 = net.ways.get('t3')!, sirkeci = net.ways.get('marmaray')!.stations.find((o) => o.name.includes('Sirkeci'))!;
    expect(net.sample('t3', t3.length + 100)).toEqual(net.sample('t3', 100));
    expect(net.inTunnel('marmaray', sirkeci.s)).toBe(true);
    const p = net.sample('marmaray', net.ways.get('marmaray')!.stations.find((o) => o.name.includes('Yenikapı'))!.s);
    expect(net.nearestStation(p.x, p.z)!.station).toContain('Yenikapı');
    expect(() => net.sample('x9', 0)).toThrow(/no rail line "x9"/);
  });

  it.each(['-6_4', '-1_2', '-3_2', '-10_0', '-14_3', '-4_1'] as TileKey[])('builds the tracks of tile %s', async (key) => {
    if (!existsSync(`${ROOT}tiles/${key}.owt`)) return;
    const [tx, tz] = key.split('_').map(Number), tile = await openTile({ key, tx, tz, bytes: read(`tiles/${key}.owt`), poiTypes: [], patches: [], clears: [], districts: {}, overrides: {} }), out = buildRails(tile);
    for (const m of [out.solid, out.detail]) if (m) {
      expect(m.positions.every(Number.isFinite)).toBe(true);
      expect(facing(m)).toBe(1);
      expect(m.indices.length / 3).toBeLessThan(120_000);
    }
    expect(out.wires.every(Number.isFinite)).toBe(true);
    // No mast stands in the way of a train.
    const chains = joinTracks(tile.rails);
    for (let i = 0; i < out.masts.length; i += 5) {
      const [x, , z, r] = out.masts.subarray(i, i + 4);
      if (r > 0.5) continue;
      expect(x > -5 && z > -5 && x < TILE_SIZE + 5 && z < TILE_SIZE + 5).toBe(true);
      for (const c of chains) for (let s = 0; s < c.s[c.count - 1]; s += 1) {
        const p = spotAt(c, s);
        if (Math.abs(p.y + HEAD[c.kind] - out.masts[i + 1]) < 3) expect(Math.hypot(p.x - x, p.z - z)).toBeGreaterThan(1.45);
      }
    }
  });
});
