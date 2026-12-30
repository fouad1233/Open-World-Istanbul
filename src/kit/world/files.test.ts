/** The decoders against real files: one tile of the Ortaköy shore, and small graphs written here. */
import { readFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import type { PolygonSet } from '@contracts';
import { applyEdits, centre, decodeTile, EDGE, GROUND, groundIndex, HEIGHT_ROW, openRails, openRoads, RAIL_FLAGS, ROAD_FLAGS, roadClass, sampleHeight, TILE_SIZE } from './index.ts';
import { paintPolygons } from './paint.ts';
import { gunzip } from '../../core/columns/columns.ts';
import measured from '../../../worlds/istanbul/measured.json' with { type: 'json' };
import world from '../../../worlds/istanbul/world.json' with { type: 'json' };

const buffer = (b: Uint8Array): ArrayBuffer => b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer;

describe('a real tile', async () => {
  const types = Array.from({ length: 1000 }, (_, i) => `type.${i}`);
  const t = decodeTile(await gunzip(buffer(readFileSync(new URL('./ortakoy.owt', import.meta.url)))), types);
  const b = t.buildings;

  it('has its place, heights and a complete class raster', () => {
    expect([t.key, t.x, t.z]).toEqual(['7_-6', 3584, -3072]);
    expect(t.heights).toHaveLength(HEIGHT_ROW ** 2);
    expect(t.heights.every((h) => h > -120 && h < 120)).toBe(true);
    expect(t.ground).toHaveLength(TILE_SIZE ** 2);
    expect(t.ground.every((g) => g < GROUND.length)).toBe(true);
    const seen = new Set([...t.ground].map((g) => GROUND[g].id));
    for (const id of ['sea', 'building', 'quay', 'road'] as const) expect(seen.has(id), id).toBe(true);
  });

  it('water is low, land is high', () => {
    let wrong = 0, sea = 0;
    for (let z = 2; z < TILE_SIZE; z += 4) for (let x = 2; x < TILE_SIZE; x += 4) {
      if (t.ground[z * TILE_SIZE + x] !== groundIndex('sea')) continue;
      sea++;
      if (sampleHeight(t.heights, x, z) > 0.5) wrong++;
    }
    expect(sea).toBeGreaterThan(1000);
    expect(wrong / sea).toBeLessThan(0.02);
  });

  it('buildings stand on the ground, have one door and are painted into the raster', () => {
    expect(b.count).toBeGreaterThan(5);
    for (let p = 0; p < b.count; p++) {
      let doors = 0;
      for (let v = b.ringStart[b.polyStart[p]]; v < b.ringStart[b.polyStart[p + 1]]; v++) {
        const x = b.xz[v * 2], z = b.xz[v * 2 + 1];
        if (x > 0 && z > 0 && x < TILE_SIZE && z < TILE_SIZE) expect(b.yBase[p]).toBeLessThan(sampleHeight(t.heights, x, z) + 0.05);
        if (b.edges[v] & EDGE.door) doors++;
      }
      expect(doors).toBe(1);
      expect(b.yDoor[p]).toBeGreaterThanOrEqual(b.yBase[p]);
      expect(Math.max(b.height[p], b.estimate[p])).toBeGreaterThan(1.5);
    }
    expect([...b.osm].every((id, i) => i === 0 || Math.abs(id) >= Math.abs(b.osm[i - 1]) || id < 0)).toBe(true);
  });

  it('surfaces lie in the tile, turn the right way and match the raster', () => {
    const s = t.surfaces;
    expect(s.count).toBeGreaterThan(5);
    expect(s.xz.every((v) => v >= 0 && v <= TILE_SIZE)).toBe(true);
    for (let p = 0; p < s.count; p++) expect(area(s, p)).toBeLessThan(0);
    expect(t.pois.every((q) => q.building < b.count && q.type.startsWith('type.'))).toBe(true);
    expect(t.deckMarks).toBeDefined();
  });

  it('clear zones also work on real polygons', () => {
    const [x, z] = centre(b, 0);
    const out = applyEdits(t, { patches: [], clears: [{ circle: [t.x + x, t.z + z, 3], what: ['buildings', 'roads'] }] });
    expect(out.buildings.count).toBe(b.count - 1);
  });
});

/** Shoelace sum of the outline; negative = counter-clockwise with north up. */
function area(s: PolygonSet, p: number): number {
  const a = s.ringStart[s.polyStart[p]], e = s.ringStart[s.polyStart[p] + 1];
  let sum = 0;
  for (let v = a; v < e; v++) {
    const n = v + 1 < e ? v + 1 : a;
    sum += s.xz[v * 2] * s.xz[n * 2 + 1] - s.xz[n * 2] * s.xz[v * 2 + 1];
  }
  return sum;
}

describe('paintPolygons', () => {
  it('fills by cell centres, leaves holes and follows the neighbour where two overlap', () => {
    const square = (x0: number, z0: number, x1: number, z1: number, hole = false): number[] => (hole ? [x0, z0, x1, z0, x1, z1, x0, z1] : [x0, z0, x0, z1, x1, z1, x1, z0]);
    const set: PolygonSet = { count: 2, polyStart: Uint32Array.of(0, 2, 3), ringStart: Uint32Array.of(0, 4, 8, 12), xz: Float32Array.from([...square(1, 1, 9, 9), ...square(4, 4, 6, 6, true), ...square(8, 1, 12, 3)]) };
    const cells = new Uint8Array(TILE_SIZE ** 2).fill(7);
    paintPolygons(cells, set, (p) => p + 1);
    const at = (x: number, z: number): number => cells[z * TILE_SIZE + x];
    expect([at(0, 1), at(1, 1), at(8, 5), at(9, 5), at(4, 4), at(5, 5), at(6, 6)]).toEqual([7, 1, 1, 7, 7, 7, 1]);
    expect([at(7, 1), at(8, 1), at(9, 1), at(11, 2), at(12, 2)]).toEqual([1, 1, 2, 2, 7]);
  });
});

/** Smallest possible writer of the container: no codecs. */
function container(meta: object, columns: Record<string, Uint8Array | Uint16Array | Uint32Array | Int32Array | Int16Array | Float32Array>): ArrayBuffer {
  const type = (a: object): string => ({ Uint8Array: 'u8', Uint16Array: 'u16', Uint32Array: 'u32', Int32Array: 'i32', Int16Array: 'i16', Float32Array: 'f32' })[a.constructor.name]!;
  let at = 0;
  const infos = Object.entries(columns).map(([name, a]) => {
    const info = { name, type: type(a), count: a.length, at };
    at += (a.byteLength + 3) & ~3;
    return info;
  });
  const header = new TextEncoder().encode(JSON.stringify({ meta, columns: infos })), base = (8 + header.length + 3) & ~3;
  const out = new Uint8Array(base + at);
  out.set(new TextEncoder().encode('OWC1'));
  new DataView(out.buffer).setUint32(4, header.length, true);
  out.set(header, 8);
  infos.forEach((info) => out.set(new Uint8Array(columns[info.name].buffer), base + info.at));
  return buffer(gzipSync(out));
}

describe('roads.owc', () => {
  it('turns counts into offsets', async () => {
    const one = (...v: number[]): Uint8Array => Uint8Array.from(v);
    const roads = await openRoads(container({ v: 1, names: ['', 'İstiklal Caddesi'] }, {
      'n.xz': Int32Array.of(0, 0, 100, 0, 100, 50), 'n.flags': one(0, 1, 0), 'e.from': Uint32Array.of(0, 1), 'e.to': Uint32Array.of(1, 2), 'e.class': one(2, 8), 'e.lanesF': one(2, 0), 'e.lanesB': one(0, 0),
      'e.speed': one(50, 5), 'e.width': Float32Array.of(7, 6), 'e.flags': one(ROAD_FLAGS.cars, ROAD_FLAGS.pedestrians), 'e.name': Uint32Array.of(0, 1), 'e.osm': Uint32Array.of(5, 6), 'e.size': Uint16Array.of(3, 2),
      'pt.xz': Int32Array.of(0, 0, 50, 1, 100, 0, 100, 0, 100, 50), 'pt.y': Int16Array.of(1, 2, 3, 3, 4),
    }));
    expect([...roads.edges.start]).toEqual([0, 3, 5]);
    expect(roads.points.count).toBe(5);
    expect(roads.names[roads.edges.name[1]]).toBe('İstiklal Caddesi');
    expect([roadClass(roads, 0), roadClass(roads, 1)]).toEqual(['primary', 'pedestrian']);
  });
});

it('a point that somebody measured elsewhere moves with the streets that meet there', async () => {
  const local = ([lat, lon]: readonly number[]): [number, number] => [(lon! - world.origin[1]!) * world.metresPerDegree.lon, (world.origin[0]! - lat!) * world.metresPerDegree.lat];
  const { from, to } = measured.points[0]!, [x, z] = local(from), one = (...v: number[]): Uint8Array => Uint8Array.from(v), [width, wide] = Object.entries(measured.widths)[0]!;
  const roads = await openRoads(container({ v: 1, names: [''] }, {
    'n.xz': Float32Array.of(x, z, x + 100, z), 'n.flags': one(0, 0), 'e.from': Uint32Array.of(0), 'e.to': Uint32Array.of(1), 'e.class': one(2), 'e.lanesF': one(1), 'e.lanesB': one(1), 'e.speed': one(20), 'e.width': Float32Array.of(3),
    'e.flags': one(0), 'e.name': Uint32Array.of(0), 'e.osm': Uint32Array.of(Number(width)), 'e.size': Uint16Array.of(3), 'pt.xz': Float32Array.of(x, z, x + 50, z, x + 100, z), 'pt.y': Int16Array.of(1, 2, 3),
  }));
  const [toX, toZ] = local(to), place = [...roads.points.xz];
  expect(place[0]).toBeCloseTo(toX, 1);
  expect(place[1]).toBeCloseTo(toZ, 1);
  expect(place.slice(2)).toEqual([x + 50, z, x + 100, z].map(Math.fround));
  expect([...roads.nodes.xz.slice(0, 2)]).toEqual(place.slice(0, 2));
  expect(roads.edges.width[0]).toBe(wide);
});

describe('rails.owc', () => {
  it('gives every direction its own track and measures along the slope', async () => {
    const line = { id: 't', name: { tr: 'Tünel', en: 'Tünel' }, kind: 'funicular', color: '#fff', loop: false, leaves: [false, true] };
    const [l, cable] = await openRails(container({ v: 1, lines: [{ ...line, stations: [{ name: 'A', s: 0 }, { name: 'B', s: 30 }], back: { track: 2, stations: [{ name: 'B', s: 0 }], leaves: [true, false] } }, { ...line, id: 'c', stations: [] }] }, {
      'l.size': Uint32Array.of(3, 2, 2), 'pt.xz': Int32Array.of(0, 0, 30, 0, 60, 0, 0, 0, 0, 9, 60, 4, 0, 4), 'pt.y': Int16Array.of(0, 40, 40, 5, 5, 40, 0), 'pt.flags': Uint8Array.of(0, RAIL_FLAGS.tunnel, 2, 1, 1, 0, 0),
    }));
    expect(l.out.length).toBeCloseTo(80, 4);
    expect(l.out.stations.map((s) => s.s)).toEqual([0, 50]);
    expect([...l.back!.points]).toEqual([60, 40, 4, 0, 0, 4]);
    expect([l.out.leavesAtEnd, l.back!.leavesAtStart]).toEqual([true, true]);
    expect(cable.back).toBeNull();
    expect(cable.out.length).toBe(9);
  });
});
