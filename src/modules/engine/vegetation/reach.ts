/** Distances of the levels of detail. The shaders and the lists of the processor use the same formulas. */

/** Plants below this rank belong to both rings of the map; the others only to near tiles, where they are gone before the ring ends. */
export const BASE_RANK = 0.6;
type Way = readonly [from: number, to: number];
/** Metres over which a 12 m tree changes to fewer leaves, and from those to a picture. */
export const FEWER: Way = [18.5, 30], PICTURE: Way = [82, 100];
/** The same for its shadow, from fewer leaves to the picture. */
export const SHADOW: Way = [32, 42];
/** So much of the distance every plant changes earlier or later than its neighbours. */
const OWN = 0.06;
export const THIN = 1.2;

/** Small plants change earlier: what counts is the size on the screen. */
export const sizeFactor = (height: number): number => Math.min(1.5, Math.max(0.3, (height / 12) ** 0.75));
/** The same for a single plant; `turn` = 0..1, the way it looks. */
export const ownFactor = (turn: number): number => 1 + (turn * 2 - 1) * OWN;
export const LATEST = 1 + OWN;

/** Part of a change that one card takes to grow or to shrink, and how much later than the large card its twigs begin. */
export const STEP = 0.2, LATER = 0.17;
/** The picture of a plant is complete after the first number of its change; its leaves begin to go at the second. */
export const COMPLETE = 0.75, LEAVE = 0.35;
const ramp = (from: number, way: number): number => {
  const t = Math.min(1, Math.max(0, (way - from) / STEP));
  return t * t * (3 - 2 * t);
};
/**
 * Sizes of cards while two levels change: `way` = 0..1 how far the change is, `turn` = 0..1 the place of a card in the row. First the large card grows, then the
 * twigs shrink that it stands for. So no place is ever empty, and there is no pattern of pixels that shows the sky.
 */
export const grown = (way: number, turn: number): number => ramp(turn * (1 - STEP - LATER), way);
export const left = (way: number, turn: number): number => 1 - ramp(turn * (1 - STEP - LATER) + LATER, way);

/** Where a plant of this rank disappears; `full` = distance up to which all of them stand. */
export const reach = (rank: number, full: number): number => full * Math.max(rank, 0.5 / 32) ** (-1 / THIN);
export const fullWood = (nearRadius: number): number => nearRadius * 0.65;

/** Patches of grass are drawn up to this many times, each time with other tufts. */
export const GRASS_PASSES = 4;
/** Share of the tufts that stands `d` metres away: a lawn at the feet, single tufts on the ground picture farther out. */
export const grassShare = (d: number, radius: number): number => Math.max(0, 1 - (d / radius) ** 4) / (1 + (d / 9) ** 2);
