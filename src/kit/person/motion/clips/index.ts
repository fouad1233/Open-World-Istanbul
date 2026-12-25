import type { ClipDef } from '../clip.ts';
import { BODY } from './body.ts';
import { FIGHT } from './fight.ts';
import { FOOD } from './food.ts';
import { HOLD } from './hold.ts';
import { LOCOMOTION } from './locomotion.ts';
import { SIT } from './sit.ts';
import { SOCIAL } from './social.ts';
import { STAND } from './stand.ts';
import { WORK } from './work.ts';

const ALL = { ...LOCOMOTION, ...STAND, ...SOCIAL, ...SIT, ...FOOD, ...WORK, ...BODY, ...FIGHT, ...HOLD };

export type ClipId = keyof typeof ALL;

/** Every clip by id. */
export const CLIPS: Readonly<Record<ClipId, ClipDef>> = ALL;
