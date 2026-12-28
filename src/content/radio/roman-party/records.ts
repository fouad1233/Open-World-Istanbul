/** Written by tools/music/build.py; sources and licences: public/music/README.md. */
import type { Recording } from '@kit/music/index.ts';

export const records: readonly Recording[] = [
  { file: 'balkan-gypsy-party', title: 'Balkan Gypsy Party', artist: 'John Bartmann', seconds: 176.46 },
  { file: 'bouncy-gypsy-beats', title: 'Bouncy Gypsy Beats', artist: 'John Bartmann', seconds: 225.44 },
  { file: 'rampi-rampi', title: 'Rampi Rampi', artist: 'Turku, Nomads of the Silk Road', seconds: 234.84 },
  { file: 'ah-bir-atas-ver', title: 'Ah Bir Ataş Ver', artist: 'Turku, Nomads of the Silk Road', seconds: 168.54 },
  { file: 'lachaim', title: 'Lachaim', artist: 'Kevin MacLeod', seconds: 208.8 },
  { file: 'drum-solo', title: 'Drum Solo', artist: 'Turku, Nomads of the Silk Road', seconds: 153.23 },
];

export const sign: Recording = { file: 'sign-roman-party', title: 'Robot Gypsy Jazz', artist: 'John Bartmann', seconds: 11.99 };
