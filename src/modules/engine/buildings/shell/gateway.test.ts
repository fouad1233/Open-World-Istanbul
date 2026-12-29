import { describe, expect, it } from 'vitest';
import type { TileData } from '@contracts';
import { storefrontSlots, styleBook } from '@kit/facade/index.ts';
import { tileWith } from '@kit/facade/sample-tile.ts';
import { applyEdits, EDGE } from '@kit/world/index.ts';
import { openSides, stripOf, type FlaggedRing } from '@kit/world/passage.ts';
import { RailSoup } from '../relief/rails.ts';
import { wallRelief } from '../relief/walls.ts';
import { buildShell, planOf } from './shell.ts';
import { Soup } from './soup.ts';

const { street, shops, door, open } = EDGE;
/** 24 x 12 m with a street of 6 m from north to south through its middle. */
const ring: FlaggedRing = { x: [100, 124, 124, 100], z: [112, 112, 100, 100], flags: [street | shops | door, 0, street, 0] };
const empty = { count: 0, polyStart: new Uint32Array(1), ringStart: new Uint32Array(1), xz: new Float32Array(0), ground: new Uint8Array(0) };
const before: TileData = { ...tileWith(Array.from({ length: 40 }, (_, i) => ({ p: ring.x.map((x, k) => [x, ring.z[k]!] as [number, number]), edges: [...ring.flags], osm: 700 + i * 13 }))), ground: new Uint8Array(512 * 512), surfaces: empty, decks: [], pois: [] };
const [cut] = openSides([ring], [stripOf([112, 90, 112, 122], 3.5, 3.5)], open, EDGE.party), rings = [cut!.x.flatMap((x, i) => [x, cut!.z[i]!, cut!.flags[i]!])];
const houses = Array.from(before.buildings.osm, (osm) => ({ osm, rings, gates: [{ area: [[108.5, 112, 115.5, 112, 115.5, 100, 108.5, 100]], walls: [115.5, 100, 115.5, 112, 108.5, 112, 108.5, 100], line: [112, 90, 112, 122] }] }));
const tile = applyEdits(before, { patches: [], clears: [], openings: { houses, out: [], lay: [[2, 108.5, 112, 115.5, 112, 115.5, 100, 108.5, 100]], lids: [] } });
const styles = styleBook(tile.buildings, {}, [{ municipality: 'Beyoğlu', name: 'Çukur Mahallesi' }]), plans = Array.from({ length: tile.buildings.count }, (_, i) => planOf(tile, i, styles, {})!);
/** Does this piece of wall stand between x = 108.5 and 115.5 on a front? */
const over = (r: { ax: number; bx: number; nz: number }): boolean => Math.abs(r.nz) > 0.9 && Math.min(r.ax, r.bx) < 115.4 && Math.max(r.ax, r.bx) > 108.6;

describe('a street through a house', () => {
  it('leaves an opening of 4.2 m and more, and closes the wall above it', () => {
    for (const { runs, gates, eaves } of plans) {
      const [g] = gates, above = runs.filter(over);
      expect(g!.top - g!.road).toBeGreaterThan(Math.min(4.2, eaves - g!.road - 0.41));
      expect(above.length).toBeGreaterThanOrEqual(2);
      for (const r of above) expect(r.y0).toBeGreaterThanOrEqual(g!.top - 1e-6);
      expect(Math.min(...above.map((r) => r.y0))).toBeCloseTo(g!.top, 5);
      for (const side of [1, -1]) expect(Math.max(...above.filter((r) => r.nz * side > 0).map((r) => r.y1))).toBeGreaterThanOrEqual(eaves);
    }
  });
  it('keeps the roof as if there was no opening', () => {
    for (const p of plans) expect(p.rings[0]!.x).toHaveLength(4);
  });
  it('hangs nothing into it', () => {
    tile.buildings.osm.forEach((_, i) => { for (const s of storefrontSlots(tile, i, styles)) expect(Math.abs(s.x - 112) - s.width / 2).toBeGreaterThan(3.3); });
    for (const p of plans) {
      const out = { main: new Soup(), fine: new Soup(), rails: new RailSoup() };
      wallRelief(out, p);
      for (const m of [out.main.done(), out.fine.done()]) for (let i = 0; i < (m?.positions.length ?? 0); i += 3) {
        const [x, y, z] = m!.positions.subarray(i, i + 3) as unknown as [number, number, number];
        if (Math.abs(x - 112) < 3.2 && z > 98 && z < 114) expect(y).toBeGreaterThan(p.gates[0]!.road + 3.5);
      }
    }
  });
  it('turns side walls, beams and ceiling to the street', () => {
    const { positions: p, normals: n, indices: k } = buildShell(tile, styles, {}, true).roofs;
    let wrong = 0;
    for (let i = 0; i < k.length; i += 3) {
      const [a, b, c] = [k[i]! * 3, k[i + 1]! * 3, k[i + 2]! * 3] as const, u = [0, 1, 2].map((q) => p[b + q]! - p[a + q]!), v = [0, 1, 2].map((q) => p[c + q]! - p[a + q]!), x = u[1]! * v[2]! - u[2]! * v[1]!, y = u[2]! * v[0]! - u[0]! * v[2]!, z = u[0]! * v[1]! - u[1]! * v[0]!;
      if (Math.hypot(x, y, z) > 1e-3 && x * n[a]! + y * n[a + 1]! + z * n[a + 2]! < 0) wrong++;
    }
    expect(wrong / (k.length / 3)).toBeLessThan(0.002);
  });
  it('has the same side walls, ceiling and frame on all levels, and collides with them', () => {
    const near = buildShell(tile, styles, {}, true), mid = buildShell(tile, styles, {}, false);
    expect(near.walls).toEqual(mid.walls);
    expect(near.lamps.length).toBeGreaterThanOrEqual(tile.buildings.count * 3);
    expect(near.lamps).toEqual(mid.lamps);
    const { positions, indices } = near.colliders.find(Boolean)!, y = plans[0]!.gates[0]!.road + 1;
    // A look along the street, one metre above it, meets nothing; one across meets a wall.
    const meets = (ox: number, oz: number, dx: number, dz: number): number => {
      let hits = 0;
      for (let i = 0; i < indices.length; i += 3) {
        const p = [0, 1, 2].map((k) => Array.from(positions.subarray(indices[i + k]! * 3, indices[i + k]! * 3 + 3))), s = p.map(([x, , z]) => (x! - ox) * dz - (z! - oz) * dx);
        // Edges of the triangle that cross the plane of the look: their points at height y span what it meets.
        const at = [[0, 1], [1, 2], [2, 0]].flatMap(([a, b]) => (s[a!]! > 0 !== s[b!]! > 0 ? [p[a!]!.map((v, k) => v + ((p[b!]![k]! - v) * s[a!]!) / (s[a!]! - s[b!]!))] : []));
        if (at.length === 2 && Math.min(at[0]![1]!, at[1]![1]!) < y && Math.max(at[0]![1]!, at[1]![1]!) > y) {
          const t = (y - at[0]![1]!) / (at[1]![1]! - at[0]![1]! || 1), along = ((at[0]![0]! + (at[1]![0]! - at[0]![0]!) * t - ox) * dx + (at[0]![2]! + (at[1]![2]! - at[0]![2]!) * t - oz) * dz) / (dx * dx + dz * dz);
          if (along > 0 && along < 1) hits++;
        }
      }
      return hits;
    };
    expect(meets(112.3, 90, 0, 32)).toBe(0);
    expect(meets(110.2, 90, 0, 32)).toBe(0);
    expect(meets(104.3, 90, 0, 32)).toBeGreaterThan(0);
    expect(meets(112.1, 106.2, 12, 0)).toBeGreaterThan(0);
  });
});
