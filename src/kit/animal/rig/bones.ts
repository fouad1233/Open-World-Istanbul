/**
 * Two skeletons. In the bind pose every bone frame is parallel to the model frame (+X right, +Y up, -Z front), so all
 * rotations are zero. +X pitches the nose up, +Y turns left, +Z leans onto the left side. `.l` is the animal's own left (-X).
 */
export const BEAST_BONES = [
  ['hips', -1], ['spine', 0], ['loin', 1], ['chest', 2], ['neck', 3], ['head', 4], ['jaw', 5],
  ['tail.1', 0], ['tail.2', 7], ['tail.3', 8], ['tail.4', 9],
  ['arm.l', 3], ['forearm.l', 11], ['pastern.l', 12], ['toes.l', 13],
  ['arm.r', 3], ['forearm.r', 15], ['pastern.r', 16], ['toes.r', 17],
  ['thigh.l', 0], ['shin.l', 19], ['hock.l', 20], ['hindtoes.l', 21],
  ['thigh.r', 0], ['shin.r', 23], ['hock.r', 24], ['hindtoes.r', 25],
] as const satisfies ReadonlyArray<readonly [string, number]>;

/** `wing.*` = arm, hand, tip of the open wing; `folded.*` = the closed wing that lies on the body. One of the two has size 0. */
export const BIRD_BONES = [
  ['body', -1], ['neck', 0], ['head', 1], ['bill', 2], ['tail', 0],
  ['wing.l.1', 0], ['wing.l.2', 5], ['wing.l.3', 6], ['wing.r.1', 0], ['wing.r.2', 8], ['wing.r.3', 9],
  ['folded.l', 0], ['folded.r', 0],
  ['leg.l', 0], ['foot.l', 13], ['leg.r', 0], ['foot.r', 15],
] as const satisfies ReadonlyArray<readonly [string, number]>;

export type BeastBone = (typeof BEAST_BONES)[number][0];
export type BirdBone = (typeof BIRD_BONES)[number][0];

const index = <T extends string>(bones: ReadonlyArray<readonly [T, number]>): Record<T, number> => Object.fromEntries(bones.map(([n], i) => [n, i])) as Record<T, number>;
export const BEAST = index<BeastBone>(BEAST_BONES);
export const BIRD = index<BirdBone>(BIRD_BONES);
export const boneCount = { beast: BEAST_BONES.length, bird: BIRD_BONES.length } as const;
