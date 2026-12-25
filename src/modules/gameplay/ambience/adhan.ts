/**
 * The call to prayer is part of the sound of Istanbul, and it is not ours to imitate with a synthesiser.
 * Hook, disabled as shipped: whoever owns a respectful, properly licensed recording registers it as
 * `audio.register(ADHAN_ID, factory)`. From then on it is played once from the nearest mosque at the five
 * prayer times and everything else of the ambience steps back. Nothing in the game registers that id.
 */
export const ADHAN_ID = 'ambience.adhan';

/** Rough prayer times of the year's middle, in game hours. */
const TIMES: readonly number[] = [5.3, 13.1, 16.9, 19.9, 21.6];
/** Seconds the rest stays low. */
export const ADHAN_SECONDS = 90;

/** True when a prayer time lies in `(before, now]`; a jump of the clock of more than half an hour is not one. */
export function adhanDue(before: number, now: number): boolean {
  const passed = (now - before + 24) % 24;
  return passed > 0 && passed < 0.5 && TIMES.some((t) => (t - before + 24) % 24 <= passed && t !== before);
}
