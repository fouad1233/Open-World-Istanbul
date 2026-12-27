import { HEADROOM } from './shell/headroom.ts';
import { describe, expect, it } from 'vitest';
import type { FarData } from '@contracts';
import { defaultDistrictStyle, styleBook } from '@kit/facade/index.ts';
import { sampleTile } from '@kit/facade/sample-tile.ts';
import { litShares } from './facade-uniforms.ts';
import { closedRoofs, Horizon } from './far/horizon.ts';
import { BOX_STRIDE, LEAST, SMALLEST, STEPS, packFar } from './far/pack.ts';
import { RailSoup } from './relief/rails.ts';
import { roofRelief } from './relief/roofs.ts';
import { wallRelief } from './relief/walls.ts';
import { buildShell, planOf } from './shell/shell.ts';
import { Soup } from './shell/soup.ts';
import { WALL_STRIDE } from './shell/wall-rows.ts';

describe('a tile', () => {
  const tile = sampleTile(), styles = styleBook(tile.buildings, {}, [{ municipality: 'Beyoğlu', name: 'Çukur Mahallesi' }]), near = buildShell(tile, styles, {}, true), mid = buildShell(tile, styles, {}, false);

  it('has the same walls near and far away', () => {
    expect(near.walls).toEqual(mid.walls);
    expect(near.walls.length / WALL_STRIDE).toBeGreaterThan(tile.buildings.count * 3);
    expect(near.walls.every(Number.isFinite)).toBe(true);
  });

  it('starts every wall in the ground and ends it above', () => {
    for (let o = 0; o < near.walls.length; o += WALL_STRIDE) expect(near.walls[o + 5]).toBeGreaterThan(near.walls[o + 4]);
  });

  it('stays inside the triangle budget', () => {
    expect(near.roofs.indices.length / 3 + (near.walls.length / WALL_STRIDE) * 2).toBeLessThan(100_000);
    expect(mid.roofs.indices.length / 3).toBeLessThan(near.roofs.indices.length / 3);
    expect(mid.colliders).toHaveLength(0);
  });

  it('turns all roof triangles to the outside', () => {
    const { positions: p, normals: n, indices: k } = near.roofs;
    let wrong = 0;
    for (let i = 0; i < k.length; i += 3) {
      const [a, b, c] = [k[i] * 3, k[i + 1] * 3, k[i + 2] * 3], ux = p[b] - p[a], uy = p[b + 1] - p[a + 1], uz = p[b + 2] - p[a + 2], vx = p[c] - p[a], vy = p[c + 1] - p[a + 1], vz = p[c + 2] - p[a + 2];
      const x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx;
      if (Math.hypot(x, y, z) > 1e-3 && x * n[a] + y * n[a + 1] + z * n[a + 2] < 0) wrong++;
    }
    expect(wrong / (k.length / 3)).toBeLessThan(0.002);
  });

  it('hangs no bay window lower than somebody walking below', () => {
    let bays = 0;
    for (let i = 0; i < tile.buildings.count; i++) for (const r of planOf(tile, i, styles, {})?.runs ?? []) {
      if (r.role !== 'front') continue;
      const earth = (u: number): number => r.ga + (r.gb - r.ga) * Math.min(1, u / (r.bays * r.bayW));
      expect(r.y0 - Math.max(earth(r.u0), earth(r.u0 + r.length))).toBeGreaterThan(HEADROOM - 1e-6);
      bays++;
    }
    expect(bays).toBeGreaterThan(20);
  });

  it('makes relief for a street', () => {
    const out = { main: new Soup(), fine: new Soup(), rails: new RailSoup() };
    for (let i = 0; i < 60; i++) {
      const plan = planOf(tile, i, styles, {})!;
      wallRelief(out, plan);
      roofRelief(out, plan);
    }
    expect(out.main.triangles).toBeGreaterThan(1000);
    expect(out.main.triangles).toBeLessThan(40_000);
    expect(out.rails.done()!.indices.length).toBeGreaterThan(0);
    for (const m of [out.main, out.fine]) expect(m.done()!.positions.every(Number.isFinite)).toBe(true);
  });
});

it('sorts the far city by size and drops small houses first', () => {
  const n = 40, f = (fn: (i: number) => number): Float32Array => Float32Array.from({ length: n }, (_, i) => fn(i));
  const b: FarData['buildings'] = { count: n, tiles: ['0_0', '1_0'], start: Uint32Array.from([0, 25, 40]), xz: new Float32Array(n * 2), yaw: f(() => 0), width: f((i) => 4 + i), depth: f((i) => 3 + (i % 7) * 2), y: f(() => 10), height: f((i) => 3 + (i % 11) * 3), kind: Uint8Array.from({ length: n }, (_, i) => (i === 30 ? 14 : 0)), neighbourhood: new Uint16Array(n), osm: Float64Array.from({ length: n }, (_, i) => i + 1) };
  const far = packFar(b, { 0: defaultDistrictStyle('Fatih', 'Balat') });
  expect(far.boxes).toHaveLength(n * BOX_STRIDE);
  expect(far.steps[0]).toBe(25);
  expect(far.steps[STEPS.length]).toBe(14);
  for (let s = 1; s < STEPS.length; s++) expect(far.steps[s]).toBeLessThanOrEqual(far.steps[s - 1]);
  expect(far.mosques[7]).toBe(30);
  expect(new Set(far.order).size).toBe(n);
  // What a step leaves out is never higher than the tile, and lower for the first steps.
  for (let s = 1; s < STEPS.length; s++) {
    expect(far.rest[s]).toBeGreaterThanOrEqual(far.rest[s - 1]);
    expect(far.rest[s]).toBeLessThanOrEqual(far.high[0]);
  }
});

it('empties offices at night and fills homes in the evening', () => {
  expect(litShares(21).homes).toBeGreaterThan(0.5);
  expect(litShares(3).homes).toBeLessThan(0.1);
  expect(litShares(3).shops).toBeLessThan(litShares(20).shops);
});

describe('horizon', () => {
  const street = (): Horizon => {
    const h = new Horizon();
    h.reset(2);
    h.raise(1024, 0, 20);
    return h;
  };
  it('hides low tiles behind a closed row and keeps towers, other directions and the near ones', () => {
    const h = street();
    // The row covers 14 degrees to each side; a tile in 4 km takes 5.
    expect(h.hides(4000, 0, 18)).toBe(true);
    expect(h.hides(4000, 0, 120)).toBe(false);
    expect(h.hides(0, 4000, 18)).toBe(false);
    expect(h.hides(600, 0, 1)).toBe(false);
    expect(h.hides(1536, 0, 22)).toBe(false);
  });
  it('sees everything from a roof or an aircraft', () => {
    const h = new Horizon();
    h.reset(300);
    h.raise(1024, 0, 20);
    expect(h.hides(4000, 0, 18)).toBe(false);
  });
  it('only takes dense tiles for a closed row', () => {
    const tile = (n: number) => ({ start: Uint32Array.of(0, n), width: new Float32Array(n).fill(12), depth: new Float32Array(n).fill(15), xz: new Float32Array(n * 2).fill(300), y: new Float32Array(n).fill(10), height: Float32Array.from({ length: n }, (_, i) => 8 + (i % 4) * 4) });
    const roofs = closedRoofs(tile(400), 0, 0, 0);
    expect(roofs[0]).toBe(22);
    // All of them stand in one square of the sixteen.
    expect(roofs.slice(1).filter((r) => r > 0)).toEqual([22]);
    expect(roofs[1 + 2 + 2 * 4]).toBe(22);
    expect(closedRoofs(tile(10), 0, 0, 0).every((r) => r === -Infinity)).toBe(true);
  });
});

describe('houses that are left out far away', () => {
  it('have sunk into the ground before their tile drops them', () => {
    STEPS.forEach((metres, i) => expect(SMALLEST[i]!).toBeLessThanOrEqual(metres * LEAST));
  });
});
