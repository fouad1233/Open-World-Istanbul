/** Written by tools/music/build.py; sources and licences: public/music/README.md. */
import type { Recording } from '@kit/music/index.ts';

export const records: readonly Recording[] = [
  { file: 'macka-yollari', title: 'Maçka Yolları', artist: 'Turku, Nomads of the Silk Road', seconds: 200.25 },
  { file: 'galway', title: 'Galway', artist: 'Kevin MacLeod', seconds: 217.86 },
  { file: 'as-the-crow-flies', title: 'As The Crow Flies', artist: 'Axletree', seconds: 205.11 },
  { file: 'andy-and-kira', title: 'Andy and Kira 5', artist: 'Kira Daly', seconds: 213.21 },
  { file: 'celtic-heart', title: 'Celtic Heart', artist: 'Kira Daly', seconds: 128.42 },
  { file: 'lachaim', title: 'Lachaim', artist: 'Kevin MacLeod', seconds: 208.8 },
];

export const sign: Recording = { file: 'sign-black-sea-storm', title: 'The Newfie', artist: 'Mr Smith', seconds: 11.99 };
