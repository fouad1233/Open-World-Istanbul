/** What a look says about the body behind it: mixture of the scanned shapes, and a face of one's own. */
import type { CharacterLook } from '@contracts';

/** Faces per sex and age. Enough to never meet a twin, few enough to share geometry in a crowd. */
export const FACES = 48;
/** Steps between slim and heavy. */
const BUILDS = 8;

/** 0..1 from two integers. */
function noise(seed: number, n: number): number {
  let h = Math.imul(seed ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul(n + 1, 0xc2b2ae35);
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d);
  h = Math.imul(h ^ (h >>> 12), 0x297a2d39);
  return ((h ^ (h >>> 15)) >>> 0) / 4294967296;
}

export type Luck = (n: number) => number;

/** The same person keeps the same luck when clothes, hair and hat change. */
export function luckOf(look: CharacterLook): Luck {
  let h = 2166136261;
  for (const c of `${look.sex}${look.age}${Math.round(look.height * 1000)}${look.skin}${look.build.toFixed(3)}`) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return (n) => noise(h, n);
}

export interface Body {
  /** Weight of every corner shape, by name. */
  readonly shapes: readonly (readonly [name: string, weight: number])[];
  readonly face: number;
  readonly key: string;
}

export function bodyOf(look: CharacterLook): Body {
  const build = Math.round(Math.min(1, Math.max(0, look.build)) * BUILDS) / BUILDS;
  const weights = build < 0.5 ? [['slim', 1 - build * 2], ['average', build * 2]] as const : [['average', 2 - build * 2], ['heavy', build * 2 - 1]] as const;
  const ages = ({ child: [['child', 1]], young: [['young', 1]], adult: [['young', 0.68], ['old', 0.32]], elder: [['old', 1]] } as const)[look.age];
  const shapes = ages.flatMap(([age, a]) => weights.filter(([, w]) => w > 0).map(([weight, w]) => [`${look.sex}/${age}/${weight}`, a * w] as const));
  const face = Math.floor(luckOf(look)(0) * FACES);
  return { shapes, face, key: `${look.sex}-${look.age}-${build}-${face}` };
}

/** How far a face may go on each axis; axes that are missing here stay at zero. */
const REACH: Readonly<Record<string, number>> = {
  'nose-hump': 0.75, 'nose-curve': 0.5, 'nose-wide': 0.55, 'nose-long': 0.6, 'nose-deep': 0.6, 'nose-tip': 0.6, 'nose-bridge': 0.6, nostrils: 0.5,
  'cheek-bones': 0.7, 'cheek-volume': 0.7, 'cheek-inner': 0.6, 'chin-wide': 0.6, 'chin-tall': 0.5, 'chin-forward': 0.55, jaw: 0.8, 'jaw-forward': 0.35,
  'mouth-wide': 0.55, 'lip-upper': 0.65, 'lip-lower': 0.65, 'mouth-height': 0.35, 'mouth-corners': 0.45,
  'eye-size': 0.4, 'eye-tilt': 0.6, 'eye-open': 0.5, 'eye-apart': 0.35, 'eye-bag': 0.5, 'brow-height': 0.5, 'brow-angle': 0.6, 'brow-ridge': 0.5,
  'head-wide': 0.4, 'head-long': 0.45, 'head-fat': 0.6, 'head-square': 0.5, 'ear-size': 0.5, 'ear-wing': 0.6,
};

/** -reach..reach per axis, most people near the middle. `dark` = 0..1 from the skin colour. */
export function faceOf(axes: readonly string[], look: CharacterLook, face: number): Float32Array {
  const seed = face + (look.sex === 'male' ? 1000 : 2000) + { child: 100, young: 200, adult: 300, elder: 400 }[look.age];
  const soft = look.age === 'child' ? 0.45 : look.sex === 'female' ? 0.8 : 1, luck = (n: number): number => noise(seed, n);
  return Float32Array.from(axes, (axis, i) => {
    if (axis === 'african') return luck(900) < 0.08 ? 0.5 : 0;
    if (axis === 'asian') return luck(901) < 0.12 ? 0.5 : 0;
    const spread = luck(i * 3 + 1) + luck(i * 3 + 2) + luck(i * 3 + 3) - 1.5;
    // Wide open eyes look frightened.
    const open = axis === 'eye-open' && spread > 0 ? 0.2 : 1;
    return Math.max(-1, Math.min(1, spread * 1.25)) * (REACH[axis] ?? 0) * soft * open;
  });
}
