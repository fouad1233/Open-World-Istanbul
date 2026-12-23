/** How people move. Everything outside this folder imports from here. */
export { createPose, blendPose, blendMasked, addPose, mirrorPose, createMask, lerpPose, MASKS, POSE_SIZE, ROOT, type Pose, type BoneMask } from './pose.ts';
export { REFERENCE_RIG, REFERENCE_JOINTS, GRIP, B, makeRig, solveSkeleton, carried, soleHeights, type Rig, type JointTable } from './rig.ts';
export { bakeClip, sampleClip, type Clip, type ClipDef, type Step, type Foot } from './clip.ts';
export { CLIPS, type ClipId } from './clips/index.ts';
export { CHAIR, DRIVE_WHEEL, BICYCLE } from './clips/sit.ts';
export { TABLE } from './clips/food.ts';
export { ROD } from './clips/work.ts';
export { WATERLINE, CAR_DOOR } from './clips/body.ts';
export { VARIANTS, clipFor } from './variants.ts';
export { ClipLibrary } from './library.ts';
export { Stride, type Gait } from './stride.ts';
export { Animator, type PlayOptions } from './animator.ts';
export { breathe, lean, aimTorso, Gaze, Recoil } from './layers.ts';
export { readPose, ankles, pelvisDrop, plantFeet, moveFoot, moveHand, reachHand, type Ground } from './ik.ts';
export { Footing, type GroundAt } from './footing.ts';
export { bakeCrowd, crowdRow, writeMatrices, CROWD_WIDTH, type CrowdClip, type CrowdTable } from './crowd.ts';
