import { describe, expect, it } from 'vitest';
import { degreePitch, fingerprint, MAKAMS, measureSound, planSong, Programme, renderExcerpt, SongBuilder } from '@kit/music/index.ts';
import { program } from './program.ts';

describe(program.id, () => {
  it('keeps every melody inside its makam and never repeats a song', () => {
    const seen = new Set<string>();
    for (const style of program.styles) {
      for (let k = 0; k < 4; k++) {
        const plan = planSong(`test:${style.id}:${k}`, style.plan);
        const score = style.arrange(new SongBuilder(plan));
        seen.add(fingerprint(score));
        expect(plan.seconds, style.id).toBeGreaterThan(90);
        expect(plan.seconds, style.id).toBeLessThan(330);
        const scale = [...Array(7).keys()].flatMap((d) => [degreePitch(MAKAMS[plan.makam.id], d), degreePitch(plan.makam, d, true)]);
        for (const track of score.tracks.filter((t) => ['ney', 'acid', 'synthPluck', 'synthStab', 'chop'].includes(t.instrument))) {
          for (const n of track.notes) {
            const lift = plan.sections.findLast((s) => (s.bar * plan.meter.steps * 15) / plan.bpm <= n.t + 0.12)?.lift ?? 0;
            const pc = (((n.p - plan.tonic - lift) % 12) + 12) % 12;
            const off = Math.min(...scale.map((x) => Math.min(Math.abs(pc - x), 12 - Math.abs(pc - x))));
            expect(off, `${style.id} ${plan.makam.id} ${track.instrument} at ${n.t.toFixed(1)}`).toBeLessThan(0.05);
          }
        }
      }
    }
    expect(seen.size).toBe(program.styles.length * 4);
  });

  it('keeps a kick on every beat at club tempo', () => {
    const plan = planSong('t', program.styles[0]!.plan);
    const score = program.styles[0]!.arrange(new SongBuilder(plan));
    expect(plan.bpm).toBeGreaterThanOrEqual(128);
    const kicks = score.kicks!;
    const gaps = kicks.slice(1).map((k, i) => k - kicks[i]!).filter((g) => g < 1);
    for (const g of gaps) expect(g).toBeCloseTo(60 / plan.bpm, 1);
  });

  it('is as loud as the other stations, does not clip and has no holes', () => {
    const { start } = new Programme(program, 9).item(2);
    const { left, right } = renderExcerpt(program, 9, start + 45, 6);
    const m = measureSound(left, right, 48000);
    expect(m.finite).toBe(true);
    expect(m.peak).toBeLessThanOrEqual(-1);
    expect(m.loudness).toBeGreaterThan(-18);
    expect(m.loudness).toBeLessThan(-12);
    expect(m.silence).toBe(0);
  }, 60000);
});
