import { describe, expect, it } from 'vitest';
import type { Lod, ModelBuilderApi } from '@contracts';
import { buildModel, checkModel } from '../model/index.ts';
import * as kit from './index.ts';

const LODS = [0, 1, 2] as const satisfies readonly Lod[];

const C = kit.BYZANTINE_CHURCHES;
const PARTS: Record<string, (b: ModelBuilderApi) => void> = {
  greatBasilica: (b) => kit.greatBasilica(b), chora: (b) => kit.byzantineChurch(b, C.chora), pammakaristos: (b) => kit.byzantineChurch(b, C.pammakaristos),
  zeyrek: (b) => kit.byzantineChurch(b, C.zeyrek), littleHagiaSophia: (b) => kit.byzantineChurch(b, C.littleHagiaSophia),
  ironChurch: (b) => kit.ironChurch(b), ironBellTower: (b) => kit.ironBellTower(b), gothicChurch: (b) => kit.gothicChurch(b), courtGate: (b) => kit.courtGate(b),
  neoByzantineChurch: (b) => kit.neoByzantineChurch(b), chapelFront: (b) => kit.chapelFront(b),
  greekParish: (b) => kit.walledChurch(b, { width: 30, depth: 36 }), armenianParish: (b) => kit.walledChurch(b, { width: 28, depth: 34, community: 'armenian' }),
  redBrickSchool: (b) => kit.redBrickSchool(b), stoneCollege: (b) => kit.stoneCollege(b), towerSchool: (b) => kit.towerSchool(b),
  monumentalGate: (b) => kit.monumentalGate(b), timberInstitution: (b) => kit.timberInstitution(b), communitySchool: (b) => kit.communitySchool(b),
  synagogueModern: (b) => kit.synagogueFront(b, { style: 'modern' }), synagogueOrnate: (b) => kit.synagogueFront(b, { style: 'ornate' }), synagogue: (b) => kit.synagogue(b),
  bellTower: (b) => kit.bellTower(b, { h: 18 }), spireTower: (b) => kit.bellTower(b, { h: 24, cap: 'spire' }), coneTower: (b) => kit.bellTower(b, { h: 14, cap: 'cone' }),
  byzantineDrum: (b) => kit.byzantineDrum(b, { r: 3, h: 3 }), byzantineApse: (b) => kit.byzantineApse(b, { r: 3, h: 8 }), precinctWall: (b) => kit.precinctWall(b, { length: 10 }),
};

describe('church kit', () => {
  for (const [name, draw] of Object.entries(PARTS)) it(`${name} is sound at every level of detail`, () => {
    let last = Infinity;
    for (const lod of LODS) {
      const m = buildModel(draw, { lod });
      expect(checkModel(m, { lod, triangles: [120_000, 15_000, 1_500][lod] }).problems).toEqual([]);
      expect(m.triangles).toBeLessThanOrEqual(last);
      expect(m.warnings ?? []).toEqual([]);
      last = m.triangles;
    }
  });

  it('draws graves from near and nothing on the skyline', () => {
    const graves = (b: ModelBuilderApi) => kit.cemetery(b, { width: 8, depth: 8 });
    expect(buildModel(graves, { lod: 0 }).triangles).toBeGreaterThan(100);
    expect(buildModel(graves, { lod: 2 }).triangles).toBe(0);
  });

  it('keeps the dome of the great basilica at its height', () => {
    const top = buildModel((b) => kit.greatBasilica(b, { minarets: 0 }), { lod: 0 }).bounds.max[1];
    expect(top).toBeGreaterThan(55);
    expect(top).toBeLessThan(61);
  });

  it('keeps the asked height of the iron tower', () => {
    expect(buildModel((b) => kit.ironChurch(b, { towerH: 40 }), { lod: 0 }).bounds.max[1]).toBeCloseTo(40, 0);
  });
});
