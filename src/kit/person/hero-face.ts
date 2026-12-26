/** The face of the player. Drawn by hand on the axes of the morphs, where the people of the street leave it to luck. No three.js: it runs in workers. */
import type { CharacterLook } from '@contracts';
import { bodyOf, faceOf } from './traits.ts';

/** A young man from Istanbul: straight strong nose, clear jaw, calm eyes. Axes: `tools/human/morphs.py`, -1..1. */
export const HERO_FACE: Record<string, number> = {
  'nose-hump': 0.22, 'nose-curve': 0.05, 'nose-wide': -0.3, 'nose-long': -0.1, 'nose-deep': 0.05, 'nose-tip': 0.15, 'nose-bridge': -0.1, nostrils: -0.2,
  'cheek-bones': 0.4, 'cheek-volume': -0.2, 'cheek-inner': -0.2, 'chin-wide': 0.1, 'chin-tall': 0.05, 'chin-forward': 0.25, jaw: 0.35,
  'mouth-wide': -0.1, 'lip-upper': 0.2, 'lip-lower': 0.25, 'mouth-height': 0.1, 'mouth-corners': 0.35,
  'eye-size': 0.2, 'eye-tilt': 0.1, 'eye-open': 0.25, 'eye-bag': -0.35, 'brow-height': -0.15, 'brow-angle': 0.1, 'brow-ridge': 0.25,
  'head-fat': -0.35, 'head-square': 0.15, 'ear-size': -0.2, 'ear-wing': -0.35,
};
/** How much of the face that a passer-by would have for this look stays visible. */
const OWN = 0.22;

export function heroFace(axes: readonly string[], look: CharacterLook): Float32Array {
  const face = faceOf(axes, look, bodyOf(look).face);
  return look.sex === 'male' && look.age !== 'child' ? face.map((v, i) => (HERO_FACE[axes[i]!] ?? 0) + v * OWN) : face;
}
