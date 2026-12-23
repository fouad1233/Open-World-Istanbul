/** What the studio window lets in: water, a far ferry horn, a gull, the dust of the record. */
import type { SongBuilder, Track } from '@kit/music/index.ts';

export function shore(song: SongBuilder, loud = 1): void {
  const { seconds } = song.plan;
  const rng = song.dice('shore');
  const sea = song.track('sea', { instrument: 'sea', gain: -17 });
  sea.notes.push({ t: 0, d: seconds - 1, p: 0, v: loud });
  const dust = song.track('dust', { instrument: 'percussion', gain: -19 });
  for (let t = 0; t < seconds; t += -Math.log(1 - rng.next()) * 0.22) dust.notes.push({ t, d: 0.02, p: rng.range(-7, 7), v: 0.25 + 0.7 * rng.next() ** 3, hit: 'crackle' });
  // Ferries answer each other in fifths, far enough away to be part of the chord.
  const horn = song.track('horn', { instrument: 'horn', gain: -17, pan: rng.range(-0.7, 0.7), reverb: 1.4, inserts: [{ type: 'lowpass', hz: 700 }] });
  for (let t = rng.range(8, 30); t < seconds - 12; t += rng.range(45, 90)) horn.notes.push({ t, d: 2.2, p: song.plan.tonic - 12, v: 0.8 }, { t: t + 3.4, d: 1.4, p: song.plan.tonic - 5, v: 0.55 });
  const gull = song.track('gull', { instrument: 'kemence', gain: -25, pan: rng.range(-0.8, 0.8), reverb: 1.6, echo: 0.6 });
  for (let t = rng.range(15, 40); t < seconds - 10; t += rng.range(30, 70)) cry(gull, t, rng.int(3, 6), rng.range(83, 87));
}

function cry(track: Track, at: number, count: number, pitch: number): void {
  for (let k = 0; k < count; k++) track.notes.push({ t: at + k * 0.34, d: 0.2 - k * 0.012, p: pitch - k * 0.4, v: 0.8 - k * 0.09, from: 4, glide: 0.11 });
}
