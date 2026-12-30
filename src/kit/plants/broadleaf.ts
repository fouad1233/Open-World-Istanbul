/** Leaf trees of Istanbul. Every function draws at the origin; heights are those of `PLANTS`. */
import type { ModelBuilderApi } from '@contracts';
import { ball, crown, dome, egg, vase } from './crown.ts';

export interface PlantOptions {
  /** Which of the shapes; wraps around. */
  variant?: number;
}

const pick = <T>(list: readonly T[], o: PlantOptions): T => list[(((o.variant ?? 0) % list.length) + list.length) % list.length]!;

/** Çınar. The oldest stand in Gülhane and Çengelköy: huge, open, on a pale trunk that sheds its bark in patches. */
export function plane(b: ModelBuilderApi, o: PlantOptions = {}): void {
  const leaves = { mat: 'leaves-plane', tints: ['#6b8a3c', '#7b9645', '#5c7a35', '#879d4c'] };
  const s = pick([
    { seed: 11, bottom: 5.2, top: 25, radius: 10.2, clouds: 17, r: 0.95, fork: 4.2, sprays: 1010, spray: 2.05, lean: [0.8, -0.6] as const },
    { seed: 23, bottom: 5, top: 18, radius: 6.2, clouds: 13, r: 0.42, fork: 4.6, sprays: 1040, spray: 1.45, lean: [0, 0] as const },
    { seed: 37, bottom: 4.4, top: 20, radius: 8.2, clouds: 14, r: 0.62, fork: 3.6, sprays: 1020, spray: 1.75, lean: [-1.6, 0.9] as const },
  ], o);
  crown(b, { ...s, profile: dome, cloud: 0.36, leaves, droop: 0.3, wood: { mat: 'bark-plane', r: s.r, fork: s.fork, boughs: 7, lumps: 0.09 } });
}

/** Çınar of an old avenue: cut back long ago, so white arms rise steeply from a short thick foot and carry a narrow crown. */
export function avenuePlane(b: ModelBuilderApi, o: PlantOptions = {}): void {
  const s = pick([
    { seed: 173, bottom: 6.4, top: 19, radius: 4.8, sprays: 1000, spray: 1.32, stems: 5, r: 0.29 },
    { seed: 179, bottom: 5.6, top: 16.5, radius: 4.3, sprays: 1000, spray: 1.2, stems: 4, r: 0.29 },
  ], o);
  crown(b, {
    ...s, profile: egg, clouds: 14, cloud: 0.42, leaves: { mat: 'leaves-plane', tints: ['#7c9a4a', '#8aa656', '#6d8b42', '#96ad5e'] }, droop: 0.2,
    wood: { mat: 'bark-plane', tint: '#ebdfc8', r: s.r, fork: s.bottom, boughs: 5, stems: s.stems, bole: 2.1 },
  });
}

/** Ihlamur: a dense, dark egg; its scent fills the streets in June. */
export function linden(b: ModelBuilderApi, o: PlantOptions = {}): void {
  const s = pick([
    { seed: 41, bottom: 2.6, top: 14.5, radius: 4.4, clouds: 15, sprays: 1060, spray: 1.05 },
    { seed: 43, bottom: 2.2, top: 11.5, radius: 3.7, clouds: 13, sprays: 1060, spray: 0.9 },
    { seed: 47, bottom: 3, top: 17, radius: 5.2, clouds: 17, sprays: 1060, spray: 1.22 },
  ], o);
  crown(b, { ...s, profile: egg, cloud: 0.42, leaves: { mat: 'leaves', tints: ['#4f7434', '#5b8139', '#466a30', '#6a8d43'] }, droop: 0.4, wood: { mat: 'bark', r: s.top * 0.021, fork: s.bottom + 0.3, boughs: 6 } });
}

/** Erguvan. Two weeks in April the hills of the Bosphorus turn this colour. */
export function judas(b: ModelBuilderApi, o: PlantOptions = {}): void {
  const s = pick([
    { seed: 53, bottom: 1.4, top: 6.6, radius: 3.4, clouds: 13, sprays: 1060, spray: 0.78, share: 0.16, stems: 3 },
    { seed: 59, bottom: 1.1, top: 5.2, radius: 2.8, clouds: 11, sprays: 1060, spray: 0.66, share: 0.28, stems: 2 },
    { seed: 61, bottom: 1.8, top: 8, radius: 3.7, clouds: 14, sprays: 1060, spray: 0.88, share: 0.12, stems: 1 },
  ], o);
  crown(b, {
    ...s, profile: vase, cloud: 0.36, leaves: { mat: 'leaves-judas', tints: ['#b9628f', '#c67ba2', '#a95783', '#c270a0'] }, accent: { mat: 'leaves', tints: ['#86a04c', '#9a8a5a'], share: s.share },
    droop: 0.05, wood: { mat: 'bark', tint: '#4d4038', r: 0.15, fork: 1.2, boughs: 7, stems: s.stems },
  });
}

/** Zeytin: silver green on a trunk like a wrung cloth. */
export function olive(b: ModelBuilderApi, o: PlantOptions = {}): void {
  const s = pick([
    { seed: 67, bottom: 1.6, top: 5.4, radius: 2.6, clouds: 12, sprays: 1060, spray: 0.56, r: 0.26, lean: [0.3, 0.1] as const },
    { seed: 71, bottom: 1.3, top: 4.4, radius: 2.1, clouds: 10, sprays: 1060, spray: 0.48, r: 0.2, lean: [-0.4, 0.3] as const },
    { seed: 73, bottom: 1.9, top: 6.6, radius: 3.2, clouds: 13, sprays: 1040, spray: 0.68, r: 0.4, lean: [0.2, -0.5] as const },
  ], o);
  crown(b, { ...s, profile: ball, cloud: 0.38, leaves: { mat: 'leaves', tints: ['#8b9a78', '#7d8d6a', '#a0ab8c', '#6f805c'] }, droop: 0.1, wood: { mat: 'bark', tint: '#7a7064', r: s.r, fork: 1.1, boughs: 6, lumps: 0.24 } });
}

/** The trees nobody asks the name of: ash, maple, robinia, and the clipped ball of small streets. */
export function streetTree(b: ModelBuilderApi, o: PlantOptions = {}): void {
  const s = pick([
    { seed: 83, bottom: 2.7, top: 10, radius: 3.5, clouds: 13, cloud: 0.4, sprays: 1060, spray: 0.86, profile: ball, tints: ['#5d7d3a', '#6d8c42', '#516f34', '#7b9549'], fork: 2.6 },
    { seed: 89, bottom: 2.9, top: 13, radius: 3.7, clouds: 15, cloud: 0.38, sprays: 1060, spray: 0.92, profile: egg, tints: ['#587a37', '#66883d', '#4d6c31', '#7d8f3f'], fork: 2.9 },
    { seed: 97, bottom: 2.8, top: 9, radius: 4.1, clouds: 14, cloud: 0.33, sprays: 1060, spray: 0.84, profile: vase, tints: ['#83a04a', '#94ad58', '#73913f', '#a3b765'], fork: 2.4 },
    { seed: 101, bottom: 2.3, top: 5.2, radius: 1.55, clouds: 9, cloud: 0.5, sprays: 1000, spray: 0.4, profile: ball, tints: ['#5f8240', '#6d8f48', '#527338'], fork: 2.3 },
  ], o);
  crown(b, { ...s, leaves: { mat: 'leaves', tints: s.tints }, droop: 0.22, wood: { mat: 'bark', r: 0.07 + s.top * 0.011, fork: s.fork, boughs: 6 } });
}

/** Laurel, flowering oleander and low clipped green. */
export function shrub(b: ModelBuilderApi, o: PlantOptions = {}): void {
  const s = pick([
    { seed: 103, bottom: 0.02, top: 1.7, radius: 1.05, clouds: 9, cloud: 0.5, sprays: 900, spray: 0.29, tints: ['#48692f', '#557838', '#3e5c2a'] },
    { seed: 107, bottom: 0.1, top: 2.3, radius: 1.3, clouds: 10, cloud: 0.42, sprays: 1000, spray: 0.36, tints: ['#5f7b45', '#6f8a52', '#526e3c'], accent: { mat: 'leaves-judas', tints: ['#e07aa0', '#f0a5bd', '#d45c86'], share: 0.24 } },
    { seed: 109, bottom: 0, top: 0.85, radius: 1.15, clouds: 11, cloud: 0.42, sprays: 900, spray: 0.23, tints: ['#5a7a34', '#688a3d', '#4d6b2e'] },
  ], o);
  crown(b, { ...s, profile: ball, leaves: { mat: 'leaves', tints: s.tints }, droop: -0.1 });
}
