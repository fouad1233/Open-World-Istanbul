import { handsOf, standing } from './acts.ts';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import type { CharacterArchetype, CharacterLook } from '@contracts';
import { SeededRng } from '@core';
import { parsePeople } from '@kit/person/asset.ts';
import { BodyMixer } from '@kit/person/mixer.ts';
import { boneIndex } from '@kit/person/skeleton.ts';
import { createPose } from '@kit/person/motion/index.ts';
import { citizen } from '@kit/person/wardrobe.ts';
import { actOf, bringsTo, carryOf, gaitAt, stepsOf, upperOf } from './acts.ts';
import { BodyClass } from './body-class.ts';
import { packClip } from './clip-rows.ts';
import { GRIP_L, GRIP_R, PIECE, ROW, SPAN } from './format.ts';
import { fromHalf, toHalf } from './half.ts';
import { packBody, pieces } from './pack.ts';
import { Ranges } from './tables.ts';

const look: CharacterLook = {
  sex: 'male', age: 'young', height: 1.78, build: 0.4, skin: '#d29c77', hair: { style: 'short', color: '#221813' },
  top: { style: 'jacket', color: '#3d4a3f' }, bottom: { style: 'jeans', color: '#2c3a52' }, shoes: { color: '#ece9e2' },
};
const mixer = new BodyMixer(parsePeople(new Uint8Array(gunzipSync(readFileSync(new URL('../../../../public/characters/people.bin.gz', import.meta.url))))));
const arrays = mixer.mix(look, 1), body = new BodyClass('male-young', arrays.joints, arrays.inverseBind);

describe('ranges', () => {
  it('gives every unit once and heals', () => {
    const r = new Ranges(3, 100), rng = new SeededRng('ranges'), taken: [number, number][] = [];
    for (let i = 0; i < 2000; i++) {
      if (taken.length && rng.chance(0.48)) {
        const [at, n] = taken.splice(rng.int(0, taken.length - 1), 1)[0]!;
        r.give(at, n);
      } else {
        const n = rng.int(1, 40), at = r.take(n);
        if (at < 0) continue;
        expect(Math.floor(at / 100)).toBe(Math.floor((at + n - 1) / 100));
        for (const [b, m] of taken) expect(at + n <= b || b + m <= at).toBe(true);
        taken.push([at, n]);
      }
    }
    for (const [at, n] of taken) r.give(at, n);
    expect(r.used).toBe(0);
    expect([r.take(100), r.take(100), r.take(100), r.take(1)]).toEqual([0, 100, 200, -1]);
  });
});

describe('half floats', () => {
  it('keeps matrices to a millimetre', () => {
    for (let x = -3; x < 3; x += 0.00137) expect(Math.abs(fromHalf(toHalf(x)) - x)).toBeLessThan(0.0011);
    expect([fromHalf(toHalf(1)), fromHalf(toHalf(0)), fromHalf(toHalf(-0.5))]).toEqual([1, 0, -0.5]);
  });
});

describe('packed bodies', () => {
  it('keeps places, bones and triangles', () => {
    const p = packBody({ ...arrays, joint: arrays.joint.slice(), weight: arrays.weight.slice() }, 1), n = arrays.position.length / 3;
    expect(p.corners.length % PIECE).toBe(0);
    expect(Array.from(p.corners.subarray(0, arrays.index.length))).toEqual(Array.from(arrays.index));
    for (let v = 0; v < n; v += 7) {
      const x = ((p.vertices[v * 4]! & 65535) / 65535) * 2 * SPAN - SPAN, y = ((p.vertices[v * 4]! >>> 16) / 65535) * 2 * SPAN - SPAN;
      expect(Math.abs(x - arrays.position[v * 3]!)).toBeLessThan(1e-4);
      expect(Math.abs(y - arrays.position[v * 3 + 1]!)).toBeLessThan(1e-4);
      const w = p.skin[v * 2 + 1]!;
      expect((w & 255) + ((w >>> 8) & 255)).toBe(255);
      expect(w >>> 16).toBe(0);
    }
  });

  it('fills the last piece with nothing', () => {
    expect(Array.from(pieces([0, 1, 2]).slice(0, 5))).toEqual([0, 1, 2, 2, 2]);
  });

  it('has texture coordinates that fit', () => {
    for (const lod of [0, 1, 2] as const) for (const t of mixer.mix(look, lod).uv) expect(Math.abs(t)).toBeLessThan(SPAN);
  });
});

describe('skeleton', () => {
  const at = (row: Float32Array, bone: number): number[] => {
    const o = body.origins, m = row.subarray(bone * 12, bone * 12 + 12), [x, y, z] = [o[bone * 3]!, o[bone * 3 + 1]!, o[bone * 3 + 2]!];
    return [0, 1, 2].map((r) => m[r * 4]! * x + m[r * 4 + 1]! * y + m[r * 4 + 2]! * z + m[r * 4 + 3]!);
  };

  it('finds joints again and puts the fists into the hands', () => {
    const row = new Float32Array(ROW);
    body.writeRow(row, 0, createPose());
    for (const bone of [boneIndex.head, boneIndex['hand.r'], boneIndex['foot.l']]) at(row, bone).forEach((v, k) => expect(v).toBeCloseTo(body.joints[bone * 3 + k]! + (bone < 0 ? 0 : 0), 2));
    const hand = at(row, boneIndex['hand.r']), grip = [0, 1, 2].map((r) => row[GRIP_R * 12 + r * 4 + 3]!), left = [0, 1, 2].map((r) => row[GRIP_L * 12 + r * 4 + 3]!);
    // Below the wrist, towards the thigh.
    expect(grip[1]! - hand[1]!).toBeCloseTo(-0.082, 3);
    expect(grip[0]! - hand[0]!).toBeCloseTo(-0.026, 3);
    expect(left[0]!).toBeCloseTo(-grip[0]!, 2);
    // A hanging arm: what points forward in a level fist (-Z) points down, the thumb (+Y) points to the front.
    expect([row[GRIP_R * 12 + 6]!, row[GRIP_R * 12 + 9]!].map(Math.round)).toEqual([1, -1]);
  });

  it('packs clips and pairs of clips', () => {
    const walk = packClip(body, 'walk'), pair = packClip(body, 'walk+hold.level');
    expect(walk.rows.length).toBe((walk.frames + 1) * ROW);
    expect(walk.speed).toBeGreaterThan(1.2);
    expect(pair.seconds / walk.seconds).toBeCloseTo(Math.round(pair.seconds / walk.seconds), 5);
    expect(pair.cycles).toBe(Math.round(pair.seconds / walk.seconds));
    const first = walk.rows.subarray(0, ROW), last = walk.rows.subarray(walk.frames * ROW);
    expect(Array.from(first)).toEqual(Array.from(last));
    // Legs of the walk, arm of the second clip.
    const foot = boneIndex['foot.r'] * 12, hand = boneIndex['hand.r'] * 12;
    expect(Array.from(pair.rows.subarray(foot, foot + 12))).toEqual(Array.from(walk.rows.subarray(foot, foot + 12)));
    expect(Math.abs(fromHalf(pair.rows[hand + 7]!) - fromHalf(walk.rows[hand + 7]!))).toBeGreaterThan(0.1);
  });
});

describe('acts', () => {
  const plain = stepsOf(look, true);
  it('turns rates into speeds over the ground', () => {
    expect(actOf('walk', { speed: 1 }, 0, plain)).toMatchObject({ gait: true, ground: 1.35 });
    expect(actOf('run', { speed: -0.5 }, 0, plain).ground).toBeCloseTo(-1.7);
    expect(actOf('crouch', { speed: 0 }, 0, plain).clip).toBe('crouch');
    expect(actOf('crouch', { speed: 1 }, 0, plain).clip).toBe('crouch.walk');
    expect(actOf('knockdown', { once: true }, 0, plain).hold).toBe(true);
  });

  it('chooses gaits by speed and lets busy arms alone', () => {
    expect([0, 1.2, 3, 7].map((v) => gaitAt(plain, v))).toEqual(['idle', 'walk', 'run', 'sprint']);
    expect(upperOf('aim', 0, 'rifle')).toBe('aim.long');
    const stands = actOf('idle', {}, 0, plain);
    expect([bringsTo(0, stands, 'phone.text'), bringsTo(1, stands, 'phone.text'), bringsTo(0, stands, null), bringsTo(1, actOf('play-saz', {}, 0, plain), null)]).toEqual(['phone', null, null, 'saz']);
    expect([carryOf(stands, 'tea'), carryOf(stands, 'umbrella'), carryOf(stands, 'shopping-bag'), carryOf(actOf('sit-tea', {}, 0, plain), 'tea')]).toEqual(['hold.level', 'hold.high', null, null]);
  });
});

describe('looks', () => {
  const kinds = Object.values(import.meta.glob<CharacterArchetype>('../../../content/characters/*/index.ts', { eager: true, import: 'default' }));
  it('gives the same person for the same seed and everybody has a body', () => {
    expect(kinds.length).toBeGreaterThanOrEqual(6);
    for (const kind of kinds) {
      expect(kind.look(new SeededRng(7))).toEqual(kind.look(new SeededRng(7)));
      for (let i = 0; i < 12; i++) {
        const l = kind.look(new SeededRng(i));
        expect(mixer.mix(l, 2).index.length).toBeGreaterThan(300);
        for (const c of [l.skin, l.hair.color, l.top.color, l.bottom.color, l.shoes.color]) expect(c).toMatch(/^#[0-9a-f]{6}$/);
      }
      for (const line of kind.lines) expect(line.tr.length * line.en.length).toBeGreaterThan(0);
    }
  });

  it('mixes the city', () => {
    const all = Array.from({ length: 600 }, (_, i) => citizen(new SeededRng(i))), share = (f: (l: CharacterLook) => boolean): number => all.filter(f).length / all.length;
    expect(share((l) => l.sex === 'female')).toBeGreaterThan(0.42);
    expect(share((l) => l.hair.style === 'headscarf')).toBeGreaterThan(0.08);
    expect(share((l) => l.hair.style === 'headscarf')).toBeLessThan(0.28);
    expect(share((l) => l.sex === 'female' && (l.beard ?? 'none') !== 'none')).toBe(0);
  });
});

describe('hands', () => {
  it('carry a bag on the left, so a wave of the right arm does not swing it', () => {
    expect(handsOf('shopping-bag', null, standing(), 'wave')).toEqual([null, 'shopping-bag']);
    expect(handsOf('tea', null, standing(), null)).toEqual(['tea', null]);
    expect(handsOf('handbag', 'simit', standing(), null)).toEqual(['handbag', 'simit']);
  });
});
