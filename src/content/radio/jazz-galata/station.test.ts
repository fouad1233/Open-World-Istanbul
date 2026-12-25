import { describe, expect, it } from 'vitest';
import { composedStart, degreePitch, fingerprint, MAKAMS, measureSound, planSong, Programme, renderExcerpt, SongBuilder, type MakamId } from '@kit/music/index.ts';
import { CHANGES } from './combo.ts';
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
        for (const track of score.tracks.filter((t) => ['tenorSax', 'clarinet', 'vibraphone'].includes(t.instrument))) {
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

  it('has changes for every makam it plays and swings its eighths', () => {
    for (const style of program.styles) for (const makam of Object.keys(style.plan.makams)) expect(CHANGES[makam as MakamId], `${style.id} ${makam}`).toBeDefined();
    const style = program.styles[0]!;
    const plan = planSong('t', style.plan);
    const ride = style.arrange(new SongBuilder(plan)).tracks.flatMap((t) => t.notes).filter((n) => n.hit === 'ride');
    const beat = 60 / plan.bpm;
    const late = ride.filter((n) => (n.t / beat) % 1 > 0.55 && (n.t / beat) % 1 < 0.75);
    expect(late.length).toBeGreaterThan(ride.length / 5);
  });

  it('is as loud as the other stations, does not clip and has no holes', () => {
    const start = composedStart(program, 9);
    const { left, right } = renderExcerpt(program, 9, start + 45, 6);
    const m = measureSound(left, right, 48000);
    expect(m.finite).toBe(true);
    expect(m.peak).toBeLessThanOrEqual(-1);
    expect(m.loudness).toBeGreaterThan(-18);
    expect(m.loudness).toBeLessThan(-12);
    // A seek drops notes that are already sounding: an excerpt may start with a breath.
    expect(m.silence).toBeLessThan(0.4);
  }, 60000);

  it('plays each recording once before one comes back', () => {
    const only = { ...program, share: 1 };
    const { length } = program.records!;
    const p = new Programme(only, 3);
    const order = [...Array(length * 4).keys()].map((i) => p.item(i * 2).file);
    for (let i = 0; i < order.length; i += length) expect(new Set(order.slice(i, i + length)).size).toBe(length);
    for (let i = 1; i < order.length; i++) expect(order[i]).not.toBe(order[i - 1]);
    // A file that is lost makes room for a composed song of the same length.
    const { start, seconds } = p.item(4);
    p.compose(start);
    expect(p.item(4).file).toBeUndefined();
    expect(p.item(4).seconds).toBe(seconds);
    expect(p.item(4).build().tracks.length).toBeGreaterThan(2);
  });
});
