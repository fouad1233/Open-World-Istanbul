import { MAKAMS, METERS, planSong, SongBuilder, type Lexicon, type StationProgram } from '@kit/music/index.ts';
import { fasil } from './fasil.ts';
import { oud } from './oud.ts';

const lexicon: Lexicon = {
  nouns: ['meze', 'kadeh', 'rıhtım', 'gece', 'gül', 'bahçe', 'tütün', 'nar', 'yakamoz'],
  places: ['Boğaz', 'Balat', 'Kumkapı', 'bahçe', 'iskele'],
  adjectives: ['eski', 'tatlı', 'uzun', 'son', 'mavi'],
  phrases: ['Bir Masa Daha', 'Sabaha Karşı', 'Hesap Bizden'],
  artists: { first: ['Hayri', 'Naciye'], last: ['Kanuncu', 'Usta'], groups: ['Köşe Masası Fasıl Heyeti'] },
};

/** Between two songs the band tunes: open strings of the kanun, up and down. */
const tuning: StationProgram['jingle'] = (rng, seconds) => {
  const plan = planSong('tuning', { bpm: [60, 60], meters: { '4/4': 1 }, makams: { rast: 1 }, forms: ['I2'], tonic: [55, 55] });
  const song = new SongBuilder({ ...plan, meter: METERS['4/4'], makam: MAKAMS.rast, seconds }), kanun = song.track('kanun', { instrument: 'kanun', gain: -14, reverb: 0.2 });
  for (let t = 0.6, k = 0; t < seconds - 1; t += rng.range(0.25, 0.7), k++) kanun.notes.push({ t, d: 1.2, p: [50, 55, 57, 62, 55, 67][k % 6]!, v: rng.range(0.3, 0.6) });
  return song.finish();
};

const band = { lexicon, jingle: tuning, slogans: [{ tr: 'Akort yapıyoruz.', en: 'We are tuning.' }], links: [{ tr: 'Sırada “{nextTitle}”.', en: 'Next, “{nextTitle}”.' }] };

/** What is played in the rooms. `gramophone` is the same oud through a brass horn. */
export const PROGRAMS = {
  fasil: { ...band, id: 'room-fasil', styles: [fasil], gain: 5 },
  oud: { ...band, id: 'room-oud', styles: [oud], gain: 7 },
  gramophone: { ...band, id: 'room-gramophone', styles: [fasil, oud], gain: 8, master: { lowpass: 3600, wow: 1.4, warmth: 0.7, air: -6, body: 3, width: 0 } },
} satisfies Record<string, StationProgram>;

export type RoomMusic = keyof typeof PROGRAMS;
