import { describe, expect, it } from 'vitest';
import { EDGE } from '../world/index.ts';
import { bayKind, buildingSpec, defaultDistrictStyle, GROUND_BAY, planBuilding, recordOf, storefrontSlots, styleBook, sweepRoof, type Front } from './index.ts';
import { bayTable, STYLE_BAYS } from './modules.ts';
import { packBays } from './plan.ts';
import { tileWith, type Shape } from './sample-tile.ts';

/** Counter-clockwise on a map: z grows to the south. */
const SQUARE: Shape = [[0, 10], [14, 10], [14, 0], [0, 0]];
const L: Shape = [[0, 20], [20, 20], [20, 12], [8, 12], [8, 0], [0, 0]];
const T: Shape = [[0, 8], [10, 8], [10, 20], [18, 20], [18, 8], [30, 8], [30, 0], [0, 0]];

const areaOf = (p: Shape): number => Math.abs(p.reduce((a, [x, z], i) => a + x * p[(i + 1) % p.length][1] - p[(i + 1) % p.length][0] * z, 0)) / 2;

describe('roof planes', () => {
  const front = (p: Shape, speed?: number[]): Front => ({ x: p.map((q) => q[0]), z: p.map((q) => q[1]), speed: speed ?? p.map(() => 1), edge: p.map((_, i) => i) });

  function covered(rings: Front[], until = 100): { area: number; top: number; left: number } {
    let area = 0, top = 0;
    const left = sweepRoof(rings, 0, until, (_e, _s, _t0, ax, az, bx, bz, t1, cx, cz, dx, dz) => {
      area += Math.abs((bx - ax) * (dz - az) - (bz - az) * (dx - ax)) / 2 + Math.abs((dx - ax) * (cz - az) - (dz - az) * (cx - ax)) / 2;
      top = Math.max(top, t1);
    });
    return { area, top, left: left.length };
  }

  it.each([['square', SQUARE, 5], ['L', L, 4], ['T', T, 4]] as const)('covers a %s without gaps', (_name, p, top) => {
    const r = covered([front(p)]);
    expect(r.area).toBeCloseTo(areaOf(p), 1);
    expect(r.left).toBe(0);
    expect(r.top).toBeGreaterThanOrEqual(top - 0.01);
  });

  it('leaves gables where an edge stands still', () => {
    const r = covered([front(SQUARE, [1, 0, 1, 0])]);
    expect(r.area).toBeCloseTo(140, 1);
    expect(r.top).toBeCloseTo(5, 3);
  });

  it('goes round a courtyard', () => {
    const outer: Shape = [[0, 30], [30, 30], [30, 0], [0, 0]], hole: Shape = [[12, 12], [18, 12], [18, 18], [12, 18]];
    expect(covered([front(outer), front(hole)]).area).toBeCloseTo(900 - 36, 0);
  });

  it('stops at a height and returns the flat top', () => {
    const r = covered([front(SQUARE)], 2);
    expect(r.left).toBe(1);
    expect(r.area).toBeCloseTo(140 - 10 * 6, 1);
  });
});

describe('specification', () => {
  const tile = tileWith(Array.from({ length: 60 }, (_, i) => ({ p: SQUARE, edges: [EDGE.street | EDGE.shops | EDGE.door, EDGE.party, 0, EDGE.party], osm: 5000 + i * 7 })));
  const cihangir = defaultDistrictStyle('Beyoğlu', 'Cihangir Mahallesi');

  it('is the same every time and differs between neighbours', () => {
    const specs = Array.from({ length: 60 }, (_, i) => buildingSpec(recordOf(tile.buildings, i), cihangir));
    expect(buildingSpec(recordOf(tile.buildings, 7), cihangir)).toEqual(specs[7]);
    const looks = specs.map((s) => `${s.wall} ${s.floors} ${s.roof.kind} ${s.bay.toFixed(2)}`);
    expect(new Set(looks).size).toBeGreaterThan(55);
  });

  it('obeys heights, storeys and colours from the map', () => {
    const r = { ...recordOf(tile.buildings, 0), height: 21, wallColor: 0x1aabbcc };
    const s = buildingSpec(r, cihangir);
    expect(s.height).toBe(21);
    expect(s.wall).toBe(0xaabbcc);
    expect(buildingSpec(recordOf(tile.buildings, 0), cihangir, { floors: 4, facade: 'timber' })).toMatchObject({ floors: 4, style: 'timber' });
    // No stone inn has five storeys.
    const inns = { ...cihangir, facades: { ottoman: 1 } }, plot = { ...r, kind: 'yes' as const, width: 24, depth: 20, height: 0 };
    expect(buildingSpec({ ...plot, levels: 5 }, inns).style).toBe('levantine');
    expect(buildingSpec({ ...plot, levels: 2 }, inns).style).toBe('ottoman');
  });

  it('knows the neighbourhoods', () => {
    expect(defaultDistrictStyle('Fatih', 'Balat Mahallesi').facades.rowhouse).toBeGreaterThan(50);
    expect(defaultDistrictStyle('Nowhere', 'X').floors.typical).toBeGreaterThan(2);
  });
});

describe('plan', () => {
  it('packs eight bays', () => {
    const p = packBays([1, 2, 3]);
    expect([0, 1, 2, 3, 7].map((i) => bayKind(p, i))).toEqual([1, 2, 3, 1, 2]);
  });

  it('keeps every window inside its wall and every party wall blind', () => {
    const tile = tileWith([{ p: L, edges: [EDGE.street | EDGE.door, 0, 0, 0, EDGE.party, 0] }]), style = defaultDistrictStyle('Fatih', 'Balat');
    for (let osm = 0; osm < 200; osm++) {
      tile.buildings.osm[0] = osm * 31 + 1;
      const plan = planBuilding(tile, 0, buildingSpec(recordOf(tile.buildings, 0), style));
      for (const r of plan.runs) {
        expect(r.length).toBeGreaterThan(0);
        if (r.flags & EDGE.party && r.role !== 'cheek') expect(r.bays).toBe(0);
        if (r.bays && r.role !== 'front' && r.role !== 'cheek') expect(r.bays * r.bayW).toBeCloseTo(r.length, 3);
        if (r.role === 'front') expect(r.u0 + r.length).toBeLessThanOrEqual(r.bays * r.bayW + 1e-3);
      }
    }
  });

  it('lists shop fronts that look at the street and step down a slope', () => {
    const shapes = Array.from({ length: 30 }, (_, i) => ({ p: SQUARE, edges: [EDGE.street | EDGE.shops | EDGE.door, 0, 0, 0], osm: 900 + i })), flat = tileWith(shapes), steep = tileWith(shapes, 0.12);
    const styles = styleBook(flat.buildings, {}, [{ municipality: 'Fatih', name: 'Tahtakale' }]);
    let seen = 0, levels = new Set<string>();
    for (let i = 0; i < 30; i++) {
      for (const s of storefrontSlots(flat, i, styles)) {
        seen++;
        expect(Math.abs(Math.abs(s.yaw) - Math.PI)).toBeLessThan(1e-6);
        expect(s.z).toBeGreaterThan(8.5);
        expect(s.width).toBeGreaterThan(1.5);
      }
      levels = new Set([...levels, ...storefrontSlots(steep, i, styles).map((s) => s.y.toFixed(2))]);
    }
    expect(seen).toBeGreaterThan(40);
    expect(levels.size).toBeGreaterThan(5);
  });

  it('never hangs a shop above the pavement when the entrance is on the uphill side', () => {
    const tile = tileWith(Array.from({ length: 30 }, (_, i) => ({ p: SQUARE, edges: [EDGE.street | EDGE.shops, 0, 0, EDGE.door], osm: 900 + i, estimate: i % 3 ? 14.4 : 3.5 })));
    tile.buildings.yDoor.fill(2.4);
    const styles = styleBook(tile.buildings, {}, [{ municipality: 'Fatih', name: 'Tahtakale' }]), slots = Array.from({ length: 30 }, (_, i) => storefrontSlots(tile, i, styles)).flat();
    expect(slots.length).toBeGreaterThan(40);
    for (const s of slots) expect(Math.abs(s.y)).toBeLessThan(0.1);
  });
});

it('has a picture for every bay of every style', () => {
  const t = bayTable();
  for (const s of Object.values(STYLE_BAYS)) expect([s.upper.length, s.ground.length]).toEqual([8, 8]);
  for (let i = 0; i < t.length; i += 4) expect(t[i]).toBeGreaterThanOrEqual(0);
  expect(GROUND_BAY.door).toBe(4);
});
