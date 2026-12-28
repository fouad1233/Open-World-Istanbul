/** Written by tools/music/build.py; sources and licences: public/music/README.md. */
import type { Recording } from '@kit/music/index.ts';

export const records: readonly Recording[] = [
  { file: 'sailing-away', title: 'Sailing Away', artist: 'HoliznaCC0', seconds: 155.01 },
  { file: 'swing-party', title: 'Swing Party', artist: 'Beat Mekanik (JMHBM)', seconds: 146.83 },
  { file: 'the-urban-gentry', title: 'The Urban Gentry', artist: 'Beat Mekanik (JMHBM)', seconds: 164.13 },
  { file: 'swingin-richards', title: 'Swingin\' Richards', artist: 'HoliznaCC0', seconds: 131.92 },
  { file: 'night-on-the-docks', title: 'Night on the Docks - Sax', artist: 'Kevin MacLeod', seconds: 170.08 },
  { file: 'oriental-bossa', title: 'Oriental Bossa', artist: 'John Bartmann', seconds: 117.89 },
  { file: 'someone-elses-memories', title: 'Someone Else\'s Memories', artist: 'Revolution Void', seconds: 222.48 },
];

export const sign: Recording = { file: 'sign-jazz-galata', title: 'George Street Shuffle', artist: 'Kevin MacLeod', seconds: 12.04 };
