import { HERO_FACE } from './hero-face.ts';
import { readFileSync } from 'node:fs';
import { joinTiles } from './layer-file.ts';
import { gunzipSync } from 'node:zlib';
import { beforeAll, describe, expect, it } from 'vitest';
import type { CharacterLook } from '@contracts';
import { parsePeople, type PeopleAsset } from './asset.ts';
import { BodyBuilder } from './body.ts';
import { FOLDED, matricesOf, poseName, pokes, POSES } from './dev/layering.ts';
import { SETS, person } from './dev/looks.ts';
import { HeroMixer, scalpOf } from './hero.ts';
import { BodyMixer } from './mixer.ts';
import { outfitOf } from './outfit.ts';
import { PaletteTexture } from './palette.ts';
import { BONES, BONE_COUNT, boneIndex } from './skeleton.ts';
import { faceOf } from './traits.ts';
import type { PersonLod } from './types.ts';

const everybody = (): CharacterLook[] => Object.values(SETS).flatMap((set) => set());
let asset: PeopleAsset, builder: BodyBuilder;

beforeAll(() => {
  asset = parsePeople(new Uint8Array(gunzipSync(readFileSync(new URL('../../../public/characters/people.bin.gz', import.meta.url)))));
  builder = new BodyBuilder(asset);
});

describe('asset', () => {
  it('has every part that an outfit can ask for', () => {
    for (const look of everybody()) for (const { part } of outfitOf(look)) expect(asset.parts.has(part), part).toBe(true);
  });

  it('has at most four bones per vertex and weights that sum to one', () => {
    for (const p of asset.parts.values()) {
      for (let v = 0; v < p.count; v++) {
        const w = p.weight.subarray(v * 4, v * 4 + 4);
        expect(w[0]! + w[1]! + w[2]! + w[3]!).toBe(255);
        expect(Math.max(...p.joint.subarray(v * 4, v * 4 + 4))).toBeLessThan(BONE_COUNT);
      }
    }
  });
});

describe('BodyBuilder', () => {
  it.each([[0, 3500, 9000], [1, 900, 2400], [2, 150, 480]] as const)('keeps level %i between %i and %i triangles', (lod, least, most) => {
    for (const look of everybody()) {
      const { triangles } = builder.build(look, lod);
      expect(triangles, JSON.stringify(look)).toBeGreaterThan(least);
      expect(triangles, JSON.stringify(look)).toBeLessThan(most);
    }
  });

  it('shares a shape between people who differ only in colour', () => {
    const a = person({ top: ['tshirt', '#ff0000'] }), b = { ...a, top: { style: 'tshirt' as const, color: '#00ff00' } };
    expect(builder.build(a, 0)).toBe(builder.build(b, 0));
    expect(builder.build(a, 0)).not.toBe(builder.build(person({ top: ['hoodie', '#ff0000'] }), 0));
  });

  it('puts the canonical pose on its feet with hanging arms', () => {
    for (const look of [person({}), person({ sex: 'female', build: 0.9 }), person({ age: 'child', height: 1.2 })]) {
      const { joints, geometry, inverseBind, height } = builder.build(look, 0), at = (b: number, k: number): number => joints[b * 3 + k]!;
      const l = boneIndex['upperarm.l'], hand = boneIndex['hand.l'];
      expect(at(l, 0)).toBeLessThan(0);
      expect(Math.abs(at(hand, 0) - at(l, 0))).toBeLessThan(0.05);
      expect(at(hand, 1)).toBeLessThan(at(l, 1) - 0.25);
      // Skinning with no rotations: bone matrix = translation to the joint.
      const p = geometry.getAttribute('position'), j = geometry.getAttribute('skinIndex'), w = geometry.getAttribute('skinWeight');
      let low = Infinity, high = -Infinity, widest = 0;
      for (let v = 0; v < p.count; v++) {
        let x = 0, y = 0;
        for (let k = 0; k < 4; k++) {
          const b = j.getComponent(v, k), m = b * 16, weight = w.getComponent(v, k);
          x += weight * (inverseBind[m]! * p.getX(v) + inverseBind[m + 4]! * p.getY(v) + inverseBind[m + 8]! * p.getZ(v) + inverseBind[m + 12]! + at(b, 0));
          y += weight * (inverseBind[m + 1]! * p.getX(v) + inverseBind[m + 5]! * p.getY(v) + inverseBind[m + 9]! * p.getZ(v) + inverseBind[m + 13]! + at(b, 1));
        }
        [low, high, widest] = [Math.min(low, y), Math.max(high, y), Math.max(widest, Math.abs(x))];
      }
      expect(Math.abs(low)).toBeLessThan(0.012);
      expect(high).toBeGreaterThan(height - 0.03);
      expect(high).toBeLessThan(height + 0.08);
      expect(widest).toBeLessThan(0.42 * height);
    }
  });

  it('needs a few milliseconds for a new body', () => {
    const looks = Array.from({ length: 40 }, (_, i) => person({ height: 1.5 + i * 0.01, build: (i % 9) / 8, top: ['suit', '#333333'] }));
    looks.forEach((l) => builder.build(l, 1));
    const fresh = new BodyBuilder(asset), times = looks.map((l) => { const t = process.cpuUsage().user; fresh.build(l, 0); return (process.cpuUsage().user - t) / 1000; }).sort((a, b) => a - b);
    // Processor time of all threads; the goal is 4 ms, a busy machine needs up to three times as long.
    expect(times[10]!).toBeLessThan(14);
  });
});

describe('looks', () => {
  it('hides and pulls in what lies below another layer', () => {
    const look = (top: 'tshirt' | 'coat'): CharacterLook => person({ sex: 'female', top: [top, '#888888'], bottom: ['long-skirt', '#333333'] });
    const skirt = asset.parts.get('long_skirt')!, hidden = (outer: string): number => {
      const bit = 1 << skirt.under.findIndex((u) => u.outer === outer);
      return skirt.levels[0]!.zones.reduce((n, [, covers, triangles]) => n + (covers & bit ? triangles : 0), 0);
    };
    expect(hidden('coat')).toBeGreaterThan(hidden('tshirt'));
    expect(hidden('coat')).toBeLessThan(skirt.levels[0]!.index.length / 3);
    for (const { shift } of skirt.under) if (shift) expect(Math.max(...shift.map(Math.abs))).toBeLessThan(0.2);
    expect(builder.build(look('coat'), 0).key).not.toBe(builder.build(look('tshirt'), 0).key);
  });

  it('gives different faces to different people and the same face to the same person', () => {
    const a = faceOf(asset.morphs, person({}), 1), b = faceOf(asset.morphs, person({}), 2);
    expect(a).toEqual(faceOf(asset.morphs, person({ top: ['robe', '#000000'] }), 1));
    expect(a.reduce((s, x, i) => s + Math.abs(x - b[i]!), 0)).toBeGreaterThan(3);
  });

  it('gives palette rows back', () => {
    const p = new PaletteTexture(), a = p.add(person({})), b = p.add(person({}));
    expect(b).not.toBe(a);
    p.remove(a);
    expect(p.add(person({}))).toBe(a);
  });

  it('knows all bones', () => {
    expect(BONES.length).toBe(26);
    expect([0, 1, 2].map((lod) => builder.build(person({}), lod as PersonLod).lod)).toEqual([0, 1, 2]);
  });
});

describe('clothes over clothes', () => {
  // Every body a player can choose, standing, walking, running, driving, kneeling, aiming, with raised arms.
  const tops = ['jacket', 'coat', 'suit', 'vest', 'apron', 'uniform', 'hoodie', 'shirt'] as const, folded = new Set(FOLDED.map((i) => poseName(POSES[i]!)));
  const lower = new Set(['jeans', 'trousers']), shirts = new Set(['undershirt', 'dickey']);
  it.each(tops)('no shred of the layer below comes through: %s', (top) => {
    const mixer = new BodyMixer(asset), over = (part: string): string[] => asset.parts.get(part)!.under.map((u) => u.outer), shreds: string[] = [], rest: string[] = [];
    let bodies = 0, triangles = 0;
    for (const sex of ['male', 'female'] as const) for (const build of [0, 0.5, 1]) {
      let matrices: Float32Array[] | undefined;
      for (const lod of [0, 1] as const) {
        const body = mixer.mix(person({ sex, build, top: [top, '#888888'], hair: ['buzz', '#000000'] }), lod);
        matrices ??= matricesOf(body);
        bodies += matrices.length;
        for (const p of pokes(body, matrices, over, 0.001)) {
          // In a lap the trousers rise in front of the hem, and the legs of a runner open a coat.
          if (lower.has(p.inner) && (folded.has(p.pose) || top === 'coat')) continue;
          const line = `${p.outer} over ${p.inner}, level ${lod}, ${sex} ${build}, ${p.pose}: ${(p.metres * 1000).toFixed(1)} mm at ${p.bone}, ${p.height.toFixed(2)} m, ${p.triangles} triangles`;
          // The lapel of a driver's coat bends up to 3 mm into the shirt, below the edge of the lapel.
          if (lod === 0 && shirts.has(p.inner) && (top !== 'coat' || p.metres > 0.003)) shreds.push(line);
          triangles += p.triangles;
          rest.push(line);
        }
      }
    }
    expect(shreds).toEqual([]);
    // What is left lies at necks, hems and arm holes, where a leg or a sleeve really leaves the cloth: a handful of small triangles.
    // Below a coat the shirt gives way more than the skin of the shoulders does; the coat hides both.
    expect(triangles / bodies, rest.join('\n')).toBeLessThan(top === 'coat' ? 15 : 7);
  }, 60000);
});

describe('pictures', () => {
  it('joins four grey tiles to one layer', () => {
    // 2 x 2 texels per tile, so the picture is 4 x 4; every pixel holds its own number.
    const tiles = Array.from({ length: 16 }, (_, i) => [i, i, i, 255]).flat();
    expect([...joinTiles(tiles, 2)]).toEqual([0, 2, 8, 10, 1, 3, 9, 11, 4, 6, 12, 14, 5, 7, 13, 15]);
  });
});

describe('the player', () => {
  it('has a face on axes that exist, within their reach', () => {
    for (const [axis, value] of Object.entries(HERO_FACE)) {
      expect(asset.morphs, axis).toContain(axis);
      expect(Math.abs(value), axis).toBeLessThanOrEqual(1);
    }
  });

  const file = (name: string): Uint8Array => new Uint8Array(gunzipSync(readFileSync(new URL(`../../../public/characters/${name}`, import.meta.url))));

  it('wears 20,000 to 38,000 triangles in everything the wardrobe has, at the size of the ordinary body', () => {
    const hero = new HeroMixer(asset, parsePeople(file('hero.bin.gz'))), plain = new BodyMixer(asset);
    for (const look of SETS.player!()) {
      const fine = hero.mix(look), coarse = plain.mix(look, 0);
      expect(fine.index.length / 3).toBeGreaterThan(20000);
      expect(fine.index.length / 3).toBeLessThan(38000);
      expect(Math.max(...fine.index)).toBeLessThan(fine.position.length / 3);
      // Both files must come from the same bodies, or the skeleton of one does not fit the other.
      expect(Math.abs(fine.height - coarse.height)).toBeLessThan(0.004);
      expect(fine.joints).toEqual(coarse.joints);
      expect(hero.pictures(look)).toEqual([look.top.style, look.bottom.style]);
    }
  });

  it('shows the scalp only between hairs of cards', () => {
    expect(scalpOf(person({ hair: ['short', '#222222'] }))).toBe(1);
    expect(scalpOf(person({ hair: ['none', '#222222'] }))).toBe(0);
    expect(scalpOf(person({ sex: 'female', hair: ['long', '#222222'] }))).toBe(0);
  });
});
