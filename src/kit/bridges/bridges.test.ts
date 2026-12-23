import { describe, expect, it } from 'vitest';
import type { Lod, ModelBuilderApi, Vec3 } from '@contracts';
import { buildModel, checkModel } from '../model/index.ts';
import * as k from './index.ts';
import { blend } from './light-colors.ts';

const LODS: readonly Lod[] = [0, 1, 2];

const BRIDGES: Record<string, (b: ModelBuilderApi) => void> = {
  martyrs: (b) => void k.suspensionBridge(b, k.straightDeck(1560, 33.4, { y: 59, camber: 10 }), k.MARTYRS_BRIDGE),
  fatih: (b) => void k.suspensionBridge(b, k.straightDeck(1510, 39.4, { y: 60, camber: 9 }), { ...k.FATIH_BRIDGE, ground: 50 }),
  metro: (b) => {
    const deck = k.straightDeck(387, 12.6, { y: 13.5 });
    k.stayedBridge(b, deck, k.METRO_BRIDGE);
    k.bridgeStation(b, deck, { from: 104, to: 283, name: 'HALİÇ' });
  },
  galata: (b) => k.galataBridge(b, k.straightDeck(466, 42, { y: 6.2, camber: 1.6 })),
  ataturk: (b) => k.pontoonBridge(b, k.straightDeck(477, 25, { y: 5.4 }), { pontoons: 24 }),
  halic: (b) => k.viaduct(b, k.straightDeck(720, 32, { y: 14, camber: 8 }), k.HALIC_BRIDGE),
};

describe('deck', () => {
  const bend = k.deckLine([[0, 5, 0], [0, 5, -100], [100, 15, -100]], 10);

  it('measures the way and points right of it', () => {
    expect(bend.length).toBeCloseTo(200);
    expect(bend.at(50, 4)).toEqual([4, 5, -50]);
    expect(bend.at(150, 4)).toEqual([50, 10, -96]);
    expect(bend.yaw(50)).toBeCloseTo(0);
    expect(bend.yaw(150)).toBeCloseTo(-Math.PI / 2);
  });

  it('goes straight on before the start and behind the end', () => {
    expect(bend.at(-10)).toEqual([0, 5, 10]);
    expect(bend.at(210)[0]).toBeCloseTo(110);
  });

  it('keeps corners and drops points on a straight line', () => {
    const line = k.deckLine(Array.from({ length: 101 }, (_, i): Vec3 => [i, 0, i < 50 ? 0 : (i - 50) * 0.5]), 8);
    expect(line.path({ tolerance: 0.1 })).toHaveLength(3);
    expect(line.path({ tolerance: 0.1, step: 10 }).length).toBeGreaterThan(10);
  });

  it('drops double points and refuses a deck without length', () => {
    expect(k.deckLine([[0, 0, 0], [0, 0, 0], [5, 0, 0]], 3).length).toBeCloseTo(5);
    expect(() => k.deckLine([[0, 0, 0], [0, 1, 0]], 3)).toThrow(/2 different/);
  });
});

describe('suspension bridge', () => {
  it('hangs the cable between the saddles', () => {
    let layout!: k.SuspensionLayout;
    buildModel((b) => { layout = k.suspensionBridge(b, k.straightDeck(1560, 33.4, { y: 59, camber: 10 }), k.MARTYRS_BRIDGE); }, { lod: 2 });
    const [a, c] = layout.towers;
    expect(c - a).toBeCloseTo(1074);
    expect(layout.cable(1, a)[1]).toBeCloseTo(165);
    expect(layout.cable(-1, (a + c) / 2)[1]).toBeCloseTo(72);
    expect(Math.abs(layout.cable(1, a)[2] - layout.cable(-1, a)[2])).toBeCloseTo(28);
  });

  it('puts its light strips into one part of their own', () => {
    const m = buildModel(BRIDGES.martyrs!, { lod: 1 });
    expect(m.nodes.filter((n) => n.name === 'glow')).toHaveLength(1);
    const dark = buildModel((b) => void k.suspensionBridge(b, k.straightDeck(1560, 33.4, { y: 60 }), { ...k.MARTYRS_BRIDGE, glow: [] }), { lod: 1 });
    expect(dark.nodes.some((n) => n.name === 'glow')).toBe(false);
  });

  it('knows the zigzag hangers of the first years', () => {
    const count = (kind: 'vertical' | 'inclined'): number => buildModel((b) => void k.suspensionBridge(b, k.straightDeck(1560, 33.4, { y: 60 }), { ...k.MARTYRS_BRIDGE, hangers: { kind, step: 17.9 } }), { lod: 1 }).triangles;
    expect(count('inclined')).toBeGreaterThan(count('vertical'));
  });
});

describe.each(Object.entries(BRIDGES))('%s', (_, build) => {
  it.each(LODS)('is sound and within the budget at LOD %i', (lod) => {
    const model = buildModel(build, { lod });
    // Lamps below ceilings and signs in front of glass hang free on purpose.
    const { problems } = checkModel(model, { kind: 'landmark', lod, loose: Infinity });
    expect(problems.filter((p) => !p.includes('no area'))).toEqual([]);
  });
});

it('lifts the leaves of the Galata Bridge around their hinges', () => {
  const m = buildModel(BRIDGES.galata!, { lod: 1 }), leaves = m.nodes.filter((n) => n.name.startsWith('leaf.'));
  expect(leaves).toHaveLength(4);
  for (const l of leaves) expect(l.rotation.every((r) => Math.abs(r) < 1e-6)).toBe(true);
});

it('leaves gates open in a railing', () => {
  const m = buildModel((b) => k.railing(b, k.straightDeck(20, 4), { x: 0, gaps: [{ from: 8, to: 12 }] }));
  const boxes = m.colliders.flatMap((c) => (c.shape === 'box' ? [c] : []));
  expect(boxes.map((c) => Math.round(c.center[0])).sort((p, q) => p - q)).toEqual([-6, 6]);
});

it('refuses arches that do not fit', () => {
  expect(() => buildModel((b) => k.stoneBridge(b, k.straightDeck(10, 4, { y: 5 }), { arches: 6 }))).toThrow(/do not fit/);
});

it('mixes a row of colours', () => {
  expect(blend(['#000000', '#ffffff'], 0.5)).toBe('#808080');
  expect(blend(['#102030'], 0.7)).toBe('#102030');
  expect(blend(['#000000', '#ff0000', '#0000ff'], 1)).toBe('#0000ff');
});
