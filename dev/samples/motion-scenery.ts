/** What people touch in the contact sheets: chairs, wheels, rods. Only for judging the clips. */
import type { ClipId, Pose } from '../../src/kit/person/motion/index.ts';
import type { Stick } from './motion-figure.ts';

export const SCENERY: Partial<Record<ClipId, (u: number, pose: Pose) => Stick[]>> = {};
