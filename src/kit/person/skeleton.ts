/**
 * The one human skeleton. The body builder, the motion clips and the renderer agree on this table and on nothing else.
 *
 * Canonical pose = standing straight, feet hip-wide, arms hanging down, palms towards the thighs, looking to -Z.
 * In that pose every bone frame is parallel to the model frame (+X right, +Y up, -Z front): all joint rotations are
 * the identity. A clip stores rotations relative to the canonical pose, whatever pose the mesh was bound in.
 * Examples: +X on `thigh.*` swings the leg forward, +X on `forearm.*` bends the elbow, -X on `shin.*` bends the knee.
 * `.l` is the person's own left, at -X.
 */
export const BONES = [
  ['hips', -1],
  ['spine', 0], ['chest', 1], ['neck', 2], ['head', 3], ['jaw', 4],
  ['shoulder.l', 2], ['upperarm.l', 6], ['forearm.l', 7], ['hand.l', 8], ['fingers.l', 9], ['thumb.l', 9],
  ['shoulder.r', 2], ['upperarm.r', 12], ['forearm.r', 13], ['hand.r', 14], ['fingers.r', 15], ['thumb.r', 15],
  ['thigh.l', 0], ['shin.l', 18], ['foot.l', 19], ['toes.l', 20],
  ['thigh.r', 0], ['shin.r', 22], ['foot.r', 23], ['toes.r', 24],
] as const satisfies ReadonlyArray<readonly [name: string, parent: number]>;

export type BoneName = (typeof BONES)[number][0];
export const BONE_COUNT = BONES.length;
export const boneIndex = Object.fromEntries(BONES.map(([name], i) => [name, i])) as Record<BoneName, number>;
