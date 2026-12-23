import { describe, expect, it } from 'vitest';
import type { Lod, ModelBuilderApi, Vec3 } from '@contracts';
import { buildModel, checkModel } from '../model/index.ts';
import * as k from './index.ts';

const LODS: readonly Lod[] = [0, 1, 2];

/** Every part with its budget of triangles at the three levels of detail. */
const PARTS: Record<string, [build: (b: ModelBuilderApi) => void, budget: [number, number, number]]> = {
  quay: [(b) => k.quayWall(b, 60, { tyres: 4, rings: 6 }), [20000, 3000, 200]],
  promenade: [(b) => k.promenade(b, 60), [30000, 5000, 400]],
  steps: [(b) => k.quaySteps(b, { style: 'seats' }), [3000, 600, 100]],
  teaGarden: [(b) => k.teaGarden(b), [60000, 9000, 1200]],
  fishBoat: [(b) => k.fishSandwichBoat(b), [32000, 5000, 600]],
  buyukada: [(b) => k.ottomanPier(b, k.BUYUKADA_PIER), [60000, 9000, 600]],
  haydarpasa: [(b) => k.ottomanPier(b, k.HAYDARPASA_PIER), [70000, 9000, 600]],
  moda: [(b) => k.ottomanPier(b, k.MODA_PIER), [45000, 7000, 600]],
  bostanci: [(b) => k.ottomanPier(b, k.BOSTANCI_PIER), [45000, 7000, 600]],
  timber: [(b) => k.timberPier(b), [25000, 5000, 400]],
  eminonu: [(b) => k.glassPier(b), [20000, 5000, 200]],
  kadikoy: [(b) => k.glassPier(b, { roof: 'vault' }), [20000, 5000, 200]],
  besiktas: [(b) => k.glassPier(b, { roof: 'wave' }), [20000, 5000, 200]],
  marina: [(b) => k.marina(b), [25000, 5000, 600]],
  shipyard: [(b) => k.shipyard(b), [12000, 3000, 300]],
  shelter: [(b) => k.fishingShelter(b), [45000, 6000, 1500]],
  fishStall: [(b) => k.fishStall(b), [20000, 1500, 100]],
  restaurant: [(b) => k.pileRestaurant(b), [45000, 9000, 1500]],
  breakwater: [(b) => k.breakwater(b, 60, { kind: 'both' }), [60000, 12000, 500]],
  lighthouse: [(b) => k.lighthouse(b, k.FENERBAHCE_LIGHT), [20000, 3000, 500]],
  radar: [(b) => k.radarTower(b), [15000, 3000, 500]],
  berth: [(b) => k.containerBerth(b), [40000, 9000, 1500]],
  cruise: [(b) => k.cruiseTerminal(b), [20000, 4000, 300]],
  seaBath: [(b) => k.seaBath(b), [25000, 5000, 400]],
  bathingDeck: [(b) => k.bathingDeck(b), [15000, 3000, 200]],
};

describe.each(Object.entries(PARTS))('%s', (_, [build, budget]) => {
  it.each(LODS)('is sound and within its budget at LOD %i', (lod) => {
    const model = buildModel(build, { lod });
    // Lamps, signs and floats hang free on purpose.
    const { problems } = checkModel(model, { kind: 'landmark', lod, loose: Infinity, triangles: budget[lod] });
    expect(problems.filter((p) => !p.includes('no area'))).toEqual([]);
    expect(model.warnings ?? []).toEqual([]);
  });
});

describe('shore', () => {
  it('puts the sea at -Z of a straight edge and on the right of a line', () => {
    expect(k.shoreLine(10).at(5, 2)[2]).toBeCloseTo(-2);
    const line: Vec3[] = [[0, 0, 0], [0, 0, -20]];
    expect(k.shoreLine(line).at(10, 3)[0]).toBeCloseTo(3);
    const [place] = k.shorePlaces(line, 50, { ends: false });
    // The front (-Z) turned by this yaw looks to +X, out to sea.
    expect(-Math.sin(place!.ry)).toBeCloseTo(1);
  });

  it('lets people pass through doors only', () => {
    const wall = (door: boolean): number => buildModel((b) => k.hallWall(b, 10, 3, [{ x: 5, y: door ? 0 : 1, w: 2, h: 2 }], { mat: 'plaster' })).colliders.length;
    expect(wall(true)).toBe(2);
    expect(wall(false)).toBe(1);
  });

  it('spreads around the middle', () => expect(k.spread(3, 4)).toEqual([-4, 0, 4]));
});

it('offers seats, berths and gangways by name', () => {
  const names = (fn: (b: ModelBuilderApi) => void): string[] => { const m = buildModel(fn); return [...m.anchors.map((a) => a.name), ...m.nodes.map((n) => n.name)]; };
  expect(names((b) => k.teaGarden(b))).toContain('sit.1.1');
  expect(names((b) => k.marina(b))).toContain('berth.2.1');
  expect(names((b) => k.ottomanPier(b, k.BUYUKADA_PIER))).toEqual(expect.arrayContaining(['gangway.3', 'door.sea', 'door.street', 'turnstile.1', 'npc.clerk']));
  expect(names((b) => k.radarTower(b))).toContain('radar');
});

it('draws every buoy', () => {
  for (const kind of ['port', 'starboard', 'north', 'east', 'south', 'west', 'safe', 'special', 'mooring', 'swim'] as const) for (const lod of LODS) expect(buildModel((b) => k.buoy(b, { kind }), { lod }).triangles).toBeGreaterThan(4);
});
