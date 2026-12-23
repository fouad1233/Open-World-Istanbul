import type { ClipDef } from '../clip.ts';
import { LOCOMOTION } from './locomotion.ts';

const ALL = { ...LOCOMOTION };

export type ClipId = keyof typeof ALL;

/** Every clip by id. */
export const CLIPS: Readonly<Record<ClipId, ClipDef>> = ALL;
