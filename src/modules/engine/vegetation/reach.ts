/** Distances of the levels of detail. The shaders and the lists of the processor use the same formulas. */

/** Plants below this rank belong to both rings of the map; the others only to near tiles, where they are gone before the ring ends. */
export const BASE_RANK = 0.6;
/** Metres at which a 12 m tree changes to fewer leaves, to a picture, and from which on a wood thins out. */
export const TO_LOD1 = 34;
export const TO_PICTURE = 112;
/** Part of a distance over which two levels blend. */
export const BLEND = 0.14;
/** Up to here (12 m tree) the leaves throw their own shadow, beyond that the picture of the tree does. */
export const LEAF_SHADOW = 42;
export const THIN = 1.2;

/** Small plants change earlier: what counts is the size on the screen. */
export const sizeFactor = (height: number): number => Math.min(1.5, Math.max(0.16, (height / 12) ** 0.75));

/** Where a plant of this rank disappears; `full` = distance up to which all of them stand. */
export const reach = (rank: number, full: number): number => full * Math.max(rank, 0.5 / 32) ** (-1 / THIN);
export const fullWood = (nearRadius: number): number => nearRadius * 0.65;
