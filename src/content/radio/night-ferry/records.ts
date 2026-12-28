/** Written by tools/music/build.py; sources and licences: public/music/README.md. */
import type { Recording } from '@kit/music/index.ts';

export const records: readonly Recording[] = [
  { file: 'bathed-in-fine-dust', title: 'Bathed in Fine Dust', artist: 'Andy G. Cohen', seconds: 164.55 },
  { file: 'night-owl', title: 'Night Owl', artist: 'Broke For Free', seconds: 192.57 },
  { file: 'one-night-in-france', title: 'One Night In France', artist: 'HoliznaCC0', seconds: 194.82 },
  { file: 'when-time-called-me-darling', title: 'When Time Called Me Darling', artist: 'HoliznaCC0', seconds: 212.04 },
  { file: 'tokyo-sunset', title: 'Tokyo Sunset', artist: 'HoliznaCC0', seconds: 135.55 },
  { file: 'warmer', title: 'Warmer', artist: 'Andy G. Cohen', seconds: 126.48 },
  { file: 'land-legs', title: 'Land Legs', artist: 'Andy G. Cohen', seconds: 182.83 },
];

export const sign: Recording = { file: 'sign-night-ferry', title: 'Still Life', artist: 'HoliznaCC0', seconds: 12.04 };
