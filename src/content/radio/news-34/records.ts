/** Written by tools/music/build.py; sources and licences: public/music/README.md. */
import type { Recording } from '@kit/music/index.ts';

export const records: readonly Recording[] = [
  { file: 'tokyo-sunset', title: 'Tokyo Sunset', artist: 'HoliznaCC0', seconds: 135.55 },
  { file: 'warmer', title: 'Warmer', artist: 'Andy G. Cohen', seconds: 126.48 },
  { file: 'land-legs', title: 'Land Legs', artist: 'Andy G. Cohen', seconds: 182.83 },
  { file: 'slow-lights', title: 'Slow Lights', artist: 'Lee Rosevere', seconds: 138.37 },
  { file: 'walkup', title: '4th Ave. Walkup', artist: 'Lee Rosevere', seconds: 67.87 },
];

export const sign: Recording = { file: 'sign-news-34', title: 'News Theme', artist: 'Kevin MacLeod', seconds: 12.04 };
