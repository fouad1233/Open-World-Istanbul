import { describe, expect, it } from 'vitest';
import type { AnimalKind } from '@contracts/ext/animals.ts';
import { bakeMotion, meshOf } from './bake.ts';
import { toHalf } from './half.ts';
import { paintCoat } from './coat/paint.ts';
import { BEAST, boneCount } from './rig/bones.ts';
import { BEAST_CLIPS, clipRows, COATS, coatLayer, motionRow, rowsPerSpecies, SPECIES, speciesOf, type ClipId } from './species.ts';

const motions = new Map<AnimalKind, Float32Array>();
const motion = (kind: AnimalKind): Float32Array => {
  let m = motions.get(kind);
  if (!m) motions.set(kind, (m = bakeMotion(SPECIES[kind].family, SPECIES[kind].row)));
  return m;
};

/** Skins the near mesh for one frame. */
function posed(kind: AnimalKind, clip: ClipId, frame: number): Float32Array {
  const s = SPECIES[kind], g = meshOf(s.family, s.row, 0), m = motion(kind), o = (clipRows(s.family, clip).start + frame) * boneCount[s.family] * 12, out = new Float32Array(g.positions.length);
  for (let i = 0; i < out.length / 3; i++) {
    for (const [bone, w] of [[g.skin[i * 4]!, 1 - g.skin[i * 4 + 2]!], [g.skin[i * 4 + 1]!, g.skin[i * 4 + 2]!]] as const) {
      for (let r = 0; r < 3; r++) {
        const k = o + bone * 12 + r * 4;
        out[i * 3 + r]! += w * (m[k]! * g.positions[i * 3]! + m[k + 1]! * g.positions[i * 3 + 1]! + m[k + 2]! * g.positions[i * 3 + 2]! + m[k + 3]!);
      }
    }
  }
  return out;
}

describe('species', () => {
  it('gives every species of a family the same topology', () => {
    for (const family of ['beast', 'bird'] as const) {
      const first = meshOf(family, 0, 0);
      for (const s of speciesOf(family)) {
        const mesh = meshOf(family, s.row, 0);
        expect(mesh.indices).toEqual(first.indices);
        expect(mesh.positions.every(Number.isFinite)).toBe(true);
      }
    }
  });

  it('keeps the clips apart in the motion texture', () => {
    const last = clipRows('beast', 'swim');
    expect(last.start + last.frames + 1).toBe(rowsPerSpecies('beast'));
    expect(motionRow('dog', 'stand', 0)).toBe(rowsPerSpecies('beast'));
  });

  it('packs half floats', () => {
    expect(toHalf(1)).toBe(0x3c00);
    expect(toHalf(-2)).toBe(0xc000);
    expect(toHalf(0)).toBe(0);
    expect(toHalf(0.5)).toBe(0x3800);
  });
});

describe('movement', () => {
  it.each(['cat', 'dog', 'horse'] as const)('a walking %s does not slide', (kind) => {
    const { frames, start } = clipRows('beast', 'walk'), stride = SPECIES[kind].stride.walk!, m = motion(kind), bones = boneCount.beast;
    const mesh = meshOf('beast', SPECIES[kind].row, 0), leg = SPECIES[kind].height * 0.65;
    // The lowest vertex that belongs to the toes of the right front leg.
    let toe = 0;
    for (let i = 0; i < mesh.head.length; i++) if (mesh.skin[i * 4 + 1] === BEAST['toes.r'] && mesh.skin[i * 4 + 2]! > 0.99 && mesh.positions[i * 3 + 1]! < (toe ? mesh.positions[toe * 3 + 1]! : 9)) toe = i;
    const at = (f: number): [number, number] => {
      const o = (start + f) * bones * 12 + BEAST['toes.r'] * 12, p = mesh.positions, dot = (r: number): number => m[o + r * 4]! * p[toe * 3]! + m[o + r * 4 + 1]! * p[toe * 3 + 1]! + m[o + r * 4 + 2]! * p[toe * 3 + 2]! + m[o + r * 4 + 3]!;
      // In the world the animal moves towards -Z.
      return [dot(2) - (f / frames) * stride, dot(1)];
    };
    let standing = 0;
    for (let f = 0; f < frames; f++) {
      const [z, y] = at(f), [z2, y2] = at(f + 1);
      if (Math.max(y, y2) > leg * 0.02) continue;
      standing++;
      expect(Math.abs(z2 - z)).toBeLessThan(leg * 0.03);
    }
    expect(standing).toBeGreaterThan(frames * 0.35);
  });

  it.each(['cat', 'dog'] as const)('no part of a %s sinks into the ground or floats', (kind) => {
    for (const clip of Object.keys(BEAST_CLIPS) as ClipId[]) {
      if (clip === 'leap' || clip === 'swim') continue;
      const p = posed(kind, clip, 3), size = SPECIES[kind].height;
      let low = Infinity;
      for (let i = 1; i < p.length; i += 3) low = Math.min(low, p[i]!);
      expect(low, clip).toBeGreaterThan(-size * 0.06);
      if (clip !== 'run' && clip !== 'trot') expect(low, clip).toBeLessThan(size * 0.05);
    }
  });

  it('curls a sleeping cat into a ball', () => {
    const p = posed('cat', 'sleep', 0), s = posed('cat', 'stand', 0);
    const length = (q: Float32Array): number => {
      let a = Infinity, b = -Infinity;
      for (let i = 2; i < q.length; i += 3) [a, b] = [Math.min(a, q[i]!), Math.max(b, q[i]!)];
      return b - a;
    };
    expect(length(p)).toBeLessThan(length(s) * 0.62);
  });

  it('spreads and folds wings', () => {
    const width = (clip: ClipId): number => Math.max(...posed('gull', clip, 0).filter((_, i) => i % 3 === 0));
    expect(width('glide')).toBeGreaterThan(0.6);
    expect(width('stand')).toBeLessThan(0.12);
  });
});

describe('coats', () => {
  it('has a painter for every coat', () => {
    const picture = new Uint8Array(256 * 256 * 4);
    for (const id of ['tabby', 'sandy', 'crow', 'dolphin']) {
      const layer = COATS.findIndex((c) => c.id === id);
      paintCoat(layer, picture);
      expect(picture.every((v) => v === picture[0])).toBe(false);
    }
    expect(coatLayer('dog', 0)).toBe(SPECIES.cat.coats.length);
  });
});
