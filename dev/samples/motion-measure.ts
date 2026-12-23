/**
 * Numbers for the eye: how far feet slide, hands miss their target and joints leave their range.
 *
 *   node --no-warnings dev/samples/motion-measure.ts [walk,run]
 */
import { bakeClip, CLIPS, REFERENCE_RIG, type ClipId } from '../../src/kit/person/motion/index.ts';
import { closure, footSlide, limitsOf, lowest, targetMiss } from '../../src/kit/person/motion/measure.ts';

const ids = (process.argv[2]?.split(',') ?? Object.keys(CLIPS)) as ClipId[];
for (const id of ids) {
  const def = CLIPS[id], started = performance.now(), clip = bakeClip(id, def, REFERENCE_RIG), ms = performance.now() - started;
  const slide = def.speed ? footSlide(clip, REFERENCE_RIG) * 100 : 0, miss = targetMiss(def, REFERENCE_RIG), low = lowest(clip, REFERENCE_RIG);
  const bad = limitsOf(clip);
  console.log([
    id.padEnd(18), `${ms.toFixed(1).padStart(5)} ms`, `${clip.frames} f`.padStart(6), def.speed ? `slide ${slide.toFixed(2)} cm` : '', def.loop ? `closure ${closure(def, REFERENCE_RIG).toFixed(2)} deg` : '',
    `steps ${clip.steps.map((s) => `${s.foot}${s.at.toFixed(2)}`).join(' ') || '-'}`, low.cm < -0.4 ? `LOW ${low.what} ${low.cm.toFixed(1)} cm at ${low.at.toFixed(2)}` : '',
    miss.cm > 0.5 ? `MISS ${miss.what} ${miss.cm.toFixed(1)} cm at ${miss.at.toFixed(2)}` : '', bad ? `LIMIT ${bad}` : '',
  ].filter(Boolean).join('  '));
}
