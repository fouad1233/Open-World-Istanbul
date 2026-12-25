import { describe, expect, it } from 'vitest';
import { degreePitch, fingerprint, MAKAMS, measureSound, planSong, Programme, renderExcerpt, SongBuilder } from '@kit/music/index.ts';
import { SeededRng } from '@core/math/rng.ts';
import { cell } from './motif.ts';
import { program } from './program.ts';

const MELODIC = ['wail', 'singer', 'unisonMen', 'strings', 'violin', 'electricBaglama', 'baglama', 'cura', 'oud', 'kanun', 'tambur', 'ney', 'armudi', 'kemence', 'tulum', 'zurna', 'mey', 'kaval'];

describe(program.id, () => {
  it('keeps every melody inside its makam and never repeats a song', () => {
    const seen = new Set<string>();
    for (const style of program.styles) {
      for (let k = 0; k < 4; k++) {
        const plan = planSong(`test:${style.id}:${k}`, style.plan);
        const score = style.arrange(new SongBuilder(plan));
        seen.add(fingerprint(score));
        expect(plan.seconds, style.id).toBeGreaterThan(80);
        expect(plan.seconds, style.id).toBeLessThan(330);
        const scale = [...Array(7).keys()].flatMap((d) => [degreePitch(MAKAMS[plan.makam.id], d), degreePitch(plan.makam, d, true)]);
        for (const track of score.tracks.filter((t) => MELODIC.includes(t.instrument))) {
          for (const n of track.notes) {
            const lift = plan.sections.findLast((s) => (s.bar * plan.meter.steps * 15) / plan.bpm <= n.t + 0.3)?.lift ?? 0;
            const pc = (((n.p - plan.tonic - lift) % 12) + 12) % 12;
            const off = Math.min(...scale.map((x) => Math.min(Math.abs(pc - x), 12 - Math.abs(pc - x))));
            expect(off, `${style.id} ${plan.makam.id} ${track.instrument} at ${n.t.toFixed(1)}`).toBeLessThan(0.05);
          }
        }
      }
    }
    expect(seen.size).toBe(program.styles.length * 4);
  });

  it('dances horon in seven fast counts, in cells that stay within reach', () => {
    const horon = program.styles.find((s) => s.id === 'horon')!;
    const plan = planSong('cells', horon.plan);
    expect(plan.meter.groups).toEqual([4, 4, 6]);
    // One bar lasts under a second.
    expect((plan.meter.steps * 15) / plan.bpm).toBeLessThan(1);
    const tones = cell(new SeededRng(3), plan.meter, 0, 4, 2);
    expect(tones.every((t) => t.deg >= 0 && t.deg <= 4)).toBe(true);
    expect(tones.at(-1)!.deg).toBe(0);
    expect(tones.reduce((a, t) => a + t.len, 0)).toBe(2 * plan.meter.steps);
  });

  it('is as loud as the other stations, does not clip and has no holes', () => {
    const { start } = new Programme(program, 9).item(2);
    const { left, right } = renderExcerpt(program, 9, start + 45, 6);
    const m = measureSound(left, right, 48000);
    expect(m.finite).toBe(true);
    expect(m.peak).toBeLessThanOrEqual(-1);
    expect(m.loudness).toBeGreaterThan(-19);
    expect(m.loudness).toBeLessThan(-12);
    expect(m.silence).toBe(0);
  }, 60000);
});
