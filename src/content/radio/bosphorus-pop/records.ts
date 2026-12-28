/** Written by tools/music/build.py; sources and licences: public/music/README.md. */
import type { Recording } from '@kit/music/index.ts';

export const records: readonly Recording[] = [
  { file: 'enthusiast', title: 'Enthusiast', artist: 'Tours', seconds: 161.46 },
  { file: 'something-elated', title: 'Something Elated', artist: 'Broke For Free', seconds: 234.58 },
  { file: 'flashy', title: 'Flashy', artist: 'Beat Mekanik (JMHBM)', seconds: 142.32 },
  { file: 'do-the-pump', title: 'Do the Pump', artist: 'MrJuan', seconds: 169.77 },
  { file: 'escapada', title: 'Escapada', artist: 'Beat Mekanik (JMHBM)', seconds: 177.35 },
  { file: 'cumbia-chicana', title: 'Cumbia Chicana', artist: 'MrJuan', seconds: 208.64 },
  { file: 'oriental-bossa', title: 'Oriental Bossa', artist: 'John Bartmann', seconds: 117.89 },
];

export const sign: Recording = { file: 'sign-bosphorus-pop', title: 'Happy Whistle Beatbox Rhythms', artist: 'John Bartmann', seconds: 11.6 };
