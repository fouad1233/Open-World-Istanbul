/** Village instruments, and the right hand of the bağlama player on the open strings. */
import type { Section, SongBuilder, Track } from '@kit/music/index.ts';

export function band(song: SongBuilder) {
  return {
    saz: song.track('saz', { instrument: 'baglama', gain: -1.5, pan: 0.12, reverb: 0.22 }),
    drone: song.track('drone', { instrument: 'baglamaStrum', gain: -9, pan: -0.12, reverb: 0.2 }),
    cura: song.track('cura', { instrument: 'cura', gain: -6, pan: 0.45, reverb: 0.2 }),
    voice: song.track('voice', { instrument: 'singer', gain: -1.5, reverb: 0.35, echo: 0.12 }),
    zurna: song.track('zurna', { instrument: 'zurna', gain: -5, pan: 0.2, reverb: 0.3 }),
    dem: song.track('dem', { instrument: 'zurna', gain: -15, pan: -0.35, reverb: 0.3, inserts: [{ type: 'lowpass', hz: 2600 }] }),
    mey: song.track('mey', { instrument: 'mey', gain: -5, pan: -0.25, reverb: 0.45 }),
    kaval: song.track('kaval', { instrument: 'kaval', gain: -5, pan: -0.3, reverb: 0.45 }),
    davul: song.track('davul', { instrument: 'percussion', gain: -4, reverb: 0.25 }),
    hand: song.track('hand', { instrument: 'percussion', gain: -7, pan: -0.3, reverb: 0.2 }),
  };
}

/** The open strings: the low resting tone, the dominant (fourth or fifth, as the makam has it) and the octave. */
export function openStrings(song: SongBuilder, section: Section): readonly [number, number, number] {
  const tonic = song.key(section);
  return [tonic - 12, tonic - (song.plan.makam.dominant === 3 ? 7 : 5), tonic];
}

/**
 * Tezene on the open strings: the drone rings under the melody.
 * `x` down stroke, `o` light up stroke, one character per sixteenth.
 */
export function tezene(song: SongBuilder, track: Track, section: Section, pattern: string, loud = 1): void {
  const rng = song.dice(`tezene:${section.bar}`);
  const [low, mid, tonic] = openStrings(song, section);
  for (let s = 0; s < section.bars * song.plan.meter.steps; s++) {
    const ch = pattern[s % pattern.length];
    if (ch !== 'x' && ch !== 'o') continue;
    const strings = ch === 'x' ? [low, mid, tonic] : [tonic, mid];
    const t = song.time(section, s);
    for (const [k, p] of strings.entries()) track.notes.push({ t: t + k * 0.009 + rng.next() * 0.005, d: song.step * 2, p, v: (ch === 'x' ? 0.72 : 0.45) * loud * (0.9 + 0.2 * rng.next()) });
  }
}

/** A note that is simply held, for drones. */
export function hold(song: SongBuilder, track: Track, section: Section, p: number, v: number): void {
  track.notes.push({ t: song.time(section, 0), d: section.bars * song.plan.meter.steps * song.step, p, v });
}
