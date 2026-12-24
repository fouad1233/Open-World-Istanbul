/** Clips as rows of matrices for the crowd: single ones, and a second one on the upper body. Runs in a worker. */
import type { PackedClip } from '@contracts/ext/characters.ts';
import { blendMasked, createPose, MASKS, sampleClip, type BoneMask, type ClipId } from '@kit/person/motion/index.ts';
import type { BodyClass } from './body-class.ts';
import { ROW } from './format.ts';
import { toHalf } from './half.ts';

/** Clips `hold.*` move one arm, all others the upper body. */
export const maskOf = (clip: string): BoneMask => (clip.startsWith('hold.') ? MASKS.rightArm : MASKS.upperBody);

/** Rows a second: steps need many, somebody who waits needs few. The shader mixes neighbours. */
const rate = (seconds: number, both: boolean): number => (seconds < 1.3 ? (both ? 18 : 24) : seconds > 6 ? 6 : seconds > 3 ? 10 : 15);

/** `id` = `walk` or `walk+phone`. With two clips the lower one repeats until the upper one has been played once. */
export function packClip(body: BodyClass, id: string): PackedClip {
  const [lower, upper] = id.split('+') as [ClipId, ClipId?], a = body.library.get(lower), b = upper ? body.library.get(upper) : null;
  // An arm that only carries something does not move: one round of the legs is enough.
  const still = upper?.startsWith('hold.') ?? false, rounds = b && a.loop && !still ? Math.max(1, Math.round(b.seconds / a.seconds)) : 1, seconds = a.seconds * rounds;
  const frames = Math.max(2, Math.round(seconds * rate(a.seconds, b !== null))), rows = new Uint16Array((frames + 1) * ROW), pose = createPose(), top = createPose(), row = new Float32Array(ROW);
  for (let f = 0; f <= frames; f++) {
    const u = a.loop && f === frames ? 0 : f / frames;
    sampleClip(pose, a, a.loop ? (u * rounds) % 1 : u);
    if (b) {
      sampleClip(top, b, still ? 0 : u);
      blendMasked(pose, top, 1, maskOf(upper!));
    }
    body.writeRow(row, 0, pose);
    for (let i = 0; i < ROW; i++) rows[f * ROW + i] = toHalf(row[i]!);
  }
  return { rows, frames, seconds, loop: a.loop, speed: a.speed, cycles: a.cycles * rounds, seat: a.seat, next: a.next };
}
