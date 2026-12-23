import { describe, expect, it } from 'vitest';
import type { Lod, ModelBuilderApi, ModelData } from '@contracts';
import { buildModel, checkModel } from '../model/index.ts';
import { MATERIALS } from '../materials/table.ts';
import * as kit from './index.ts';
import { facesOf } from './shell.ts';

type Draw = (b: ModelBuilderApi) => void;
const build = (draw: Draw, lod: Lod): ModelData => buildModel(draw, { lod, seed: 3 });

/** Everything big in the kit with the triangles it may cost at detail level 0, 1 and 2. */
const WORKS: Record<string, { draw: Draw; budget: readonly [number, number, number] }> = {
  ...Object.fromEntries((Object.keys(kit.FACADES) as kit.FacadeName[]).map((facade) => [`tower ${facade}`, { draw: (b: ModelBuilderApi) => void kit.tower(b, { facade }), budget: [30000, 14000, 1000] as const }])),
  'tower twisted': { draw: (b) => void kit.tower(b, { twist: 1, taper: 0.8, facade: 'fins', crown: 'screen', podium: {} }), budget: [60000, 15000, 1500] },
  'tower round': { draw: (b) => void kit.tower(b, { plan: kit.ovalPlan(36, 36), facade: 'fins', gardens: [{ at: 0.4 }] }), budget: [60000, 15000, 1500] },
  ...Object.fromEntries((['screen', 'slope', 'blades', 'steps', 'pyramid', 'lantern', 'dome'] as const).map((crown) => [`crown ${crown}`, { draw: (b: ModelBuilderApi) => void kit.tower(b, { plan: kit.chamferPlan(34, 30, 5), floors: 24, crown: { kind: crown, glow: '#9fd6ff' }, mast: 12 }), budget: [30000, 14000, 1300] as const }])),
  hotelSlab: { draw: (b) => void kit.hotelSlab(b), budget: [40000, 13000, 1300] },
  officeBlock70s: { draw: (b) => void kit.officeBlock70s(b), budget: [30000, 8000, 900] },
  hospitalBlock: { draw: (b) => kit.hospitalBlock(b), budget: [30000, 9000, 1000] },
  shoppingMall: { draw: (b) => kit.shoppingMall(b), budget: [50000, 9000, 1200] },
  carPark: { draw: (b) => void kit.carPark(b), budget: [40000, 6000, 1200] },
  exhibitionHall: { draw: (b) => kit.exhibitionHall(b), budget: [30000, 9000, 900] },
  tvTower: { draw: (b) => kit.tvTower(b), budget: [30000, 9000, 1500] },
  constructionTower: { draw: (b) => kit.constructionTower(b), budget: [80000, 14000, 1300] },
};

describe('towers', () => {
  for (const [name, { draw, budget }] of Object.entries(WORKS)) {
    it(`${name} keeps budget, size and form at every level`, () => {
      const all = ([0, 1, 2] as const).map((lod) => build(draw, lod));
      if (process.env['SHOW']) console.log(name, all.map((m) => `${m.triangles} t ${m.instances.length} i`).join(' | '));
      all.forEach((m, lod) => {
        expect(m.warnings ?? [], `lod ${lod}`).toEqual([]);
        expect(m.triangles, `lod ${lod}`).toBeLessThan(budget[lod]!);
        for (const k of [0, 1, 2] as const) expect(Math.abs(m.bounds.max[k] - all[0]!.bounds.max[k]), `lod ${lod} axis ${k}`).toBeLessThan(8);
      });
      const { problems } = checkModel(all[0]!, { kind: 'landmark', lod: 0 });
      expect(problems).toEqual([]);
    });
  }

  it('plans run the same way round and start with the front', () => {
    for (const p of [kit.rectPlan(20, 10), kit.chamferPlan(20, 10, 2), kit.roundedPlan(20, 10, 3), kit.ovalPlan(20, 10), kit.lensPlan(20, 8), kit.trianglePlan(30), kit.ellPlan(30, 20, 8), kit.teePlan(30, 20, 8)]) {
      expect(kit.asPlan(p)).toEqual(p);
      const out = kit.extent(kit.grow(p, 1)), size = kit.extent(p);
      expect(out.w).toBeGreaterThan(size.w + 1);
      expect(facesOf(p).reduce((a, f) => a + f.length, 0)).toBeGreaterThan(size.w * 2);
    }
    expect(facesOf(kit.rectPlan(20, 10)).map((f) => Math.round((f.heading * 180) / Math.PI))).toEqual([0, 90, 180, -90].map((v) => expect.closeTo(v, 0)));
    expect(facesOf(kit.ovalPlan(20, 20))).toHaveLength(1);
    expect(facesOf(kit.lensPlan(40, 16))).toHaveLength(2);
  });

  it('the lit storeys stop where the texture is dark, so the share of light can be chosen', () => {
    const lit = (night: number): number => {
      const m = build((b) => void kit.tower(b, { floors: 40, lobby: false, mechanical: [], facade: { ...kit.FACADES.unitised, night } }), 0), mesh = m.nodes[0]!.meshes.solid!;
      let area = 0;
      for (let i = 0; i < mesh.indices.length; i += 3) {
        const [a, c] = [mesh.indices[i]!, mesh.indices[i + 2]!], v = (mesh.uvs[a * 2 + 1]! + mesh.uvs[c * 2 + 1]!) / 2;
        if (MATERIALS[Math.floor(mesh.materials[a]!)]!.id === 'curtain-wall' && v % 3 > 0.75) area++;
      }
      return area;
    };
    expect(lit(0)).toBe(0);
    expect(lit(0.4)).toBeGreaterThan(lit(0.15));
  });

  it('a hall has a gap in its walls where the door is', () => {
    const m = build((b) => void kit.tower(b, { plan: kit.rectPlan(40, 30), floors: 4 }), 0);
    const hits = m.colliders.filter((c) => c.shape === 'box' && c.center[1] < 5 && Math.abs(c.center[0]) - c.halfExtents[0] < 2 && Math.abs(c.center[2] + 15) < 0.5);
    expect(hits).toEqual([]);
    expect(m.anchors.map((a) => a.name)).toContain('door.main');
  });

  it('the car park can be driven: every bay lies on a deck and the ramp climbs one storey per turn', () => {
    let bays: kit.ParkingBay[] = [];
    const m = build((b) => void (bays = kit.carPark(b, { decks: 3, storey: 3 })), 0);
    expect(new Set(bays.map((p) => p.y))).toEqual(new Set([0, 3, 6, 9]));
    const ramp = m.colliders.find((c) => c.shape === 'mesh')!;
    expect(ramp.shape === 'mesh' && Math.max(...ramp.positions.filter((_, i) => i % 3 === 1))).toBeCloseTo(10, 0);
  });
});
