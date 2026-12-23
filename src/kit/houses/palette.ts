import type { ModelBuilderApi, Rng } from '@contracts';
import { SeededRng } from '../../core/math/rng.ts';

/** Paint colours by neighbourhood, taken from what is really painted there. */
export const PAINTS = {
  /** Timber houses of Kuzguncuk and Arnavutköy. */
  timber: ['#ece2cb', '#c3d3c4', '#dfb3a0', '#dcc27c', '#aec6d4', '#f0ebe0', '#a3b89f', '#c98b76', '#8fa9b5', '#d8cdb6'],
  /** Unpainted timber of Zeyrek and Süleymaniye. */
  weathered: ['#8b7a67', '#75675a', '#9a8a76', '#665a50'],
  /** Masonry row houses of Balat and Fener. */
  balat: ['#c8624c', '#e0a848', '#6b9ab0', '#cb8a99', '#86a67f', '#e8d6ae', '#b05a44', '#92b0bd', '#dd8562', '#d7c39a', '#9b86a3'],
  /** Limewashed fronts and artificial stone of Beyoğlu. */
  beyoglu: ['#dcd3c1', '#cfc4b1', '#e6dcc8', '#d3bba7', '#bfbab0', '#dbc6a2', '#c9aea4', '#b8bfb9'],
  /** The ochre red of the old yalıs (aşı boyası), and white. */
  yali: ['#8f3b2d', '#a04a36', '#f1ece1', '#e9ddc6', '#c9d2cf', '#b9836b'],
  /** Apartment blocks of the 1960s. */
  block: ['#d9cdb4', '#c8b79c', '#dcd7cb', '#b9c2bd', '#d6b79a', '#c4c0b6', '#e2d3b3'],
  /** Woodwork: shutters and doors. */
  joinery: ['#5c2b26', '#2f4a3c', '#6b4a32', '#33475a', '#7b2f2a', '#3d3a36', '#476a5d'],
} as const;

const channels = (hex: string): number[] => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));

/** Mixes two `#rrggbb` colours; 0 = the first. */
export function blend(a: string, b: string, t: number): string {
  const q = channels(b);
  return `#${channels(a).map((v, i) => Math.round(v + (q[i]! - v) * t).toString(16).padStart(2, '0')).join('')}`;
}

/** Darker below 1, lighter above 1. */
export function shade(color: string, k: number): string {
  return k <= 1 ? blend('#000000', color, k) : blend(color, '#ffffff', k - 1);
}

/** Random numbers of one house. Without a seed they come from the model; one draw only, so all detail levels agree. */
export function dice(b: ModelBuilderApi, seed?: number): Rng {
  return new SeededRng(seed ?? Math.floor(b.random() * 1e9));
}
