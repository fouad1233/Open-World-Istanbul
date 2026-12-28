/**
 * The call to prayer is part of the sound of Istanbul, and it is not ours to imitate with a synthesiser.
 * There is a recording: a whole evening call from one mosque in Kalkan, heard from the harbour (99 s, Public Domain Mark 1.0,
 * https://archive.org/details/aporee_58326_66903). Whether the game shall have it is the decision of its owner.
 *
 * TO SWITCH IT ON: put the file into `public/sounds/adhan.mp3` and write `'adhan'` here. It is then heard once from the nearest mosque at
 * the times below, and everything else of the ambience steps back.
 */
export const ADHAN_FILE: string | null = null;
export const ADHAN_ID = 'ambience.adhan';

/** Rough prayer times of the year's middle, in game hours. Not at dawn: that call has one sentence more than the recorded one. */
const TIMES: readonly number[] = [13.1, 16.9, 19.9, 21.6];
/** Seconds the rest stays low. */
export const ADHAN_SECONDS = 100;

/** True when a prayer time lies in `(before, now]`; a jump of the clock of more than half an hour is not one. */
export function adhanDue(before: number, now: number): boolean {
  const passed = (now - before + 24) % 24;
  return passed > 0 && passed < 0.5 && TIMES.some((t) => (t - before + 24) % 24 <= passed && t !== before);
}
