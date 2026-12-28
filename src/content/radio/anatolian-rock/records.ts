/** Written by tools/music/build.py; sources and licences: public/music/README.md. */
import type { Recording } from '@kit/music/index.ts';

export const records: readonly Recording[] = [
  { file: 'desert-wind', title: 'Desert Wind', artist: 'Mr Smith', seconds: 229.9 },
  { file: 'western-showdown', title: 'Western ShowDown', artist: 'HoliznaCC0', seconds: 224.05 },
  { file: 'eleven-mph', title: '11 MPH', artist: 'Beat Mekanik (JMHBM)', seconds: 182.2 },
  { file: 'bathed-in-fine-dust', title: 'Bathed in Fine Dust', artist: 'Andy G. Cohen', seconds: 164.55 },
  { file: 'sundown-in-twang-town', title: 'Sundown In Twang Town', artist: 'Mr Smith', seconds: 164.23 },
  { file: 'only-our-footsteps', title: 'Only Our Footsteps in the Sand', artist: 'Mid-Air Machine', seconds: 130.04 },
];

export const sign: Recording = { file: 'sign-anatolian-rock', title: 'High Noon I', artist: 'Mr Smith', seconds: 12.04 };
