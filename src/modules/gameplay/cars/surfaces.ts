import type { SurfaceType } from '@contracts';

export interface SurfaceFeel {
  /** Share of the grip on dry asphalt. */
  grip: number;
  /** Share that is left when everything is soaked. */
  wet: number;
  /** Rolling resistance as a share of the weight. */
  drag: number;
  /** Height of the bumps in metres and the distance between them. */
  bump: number;
  pitch: number;
  /** Tyres dig in here instead of squealing: dust, no marks. */
  loose: boolean;
  dust?: string;
}

const row = (grip: number, wet: number, drag: number, bump = 0, pitch = 1, dust?: string): SurfaceFeel => ({ grip, wet, drag, bump, pitch, loose: dust !== undefined, dust });

export const SURFACES: Readonly<Record<SurfaceType, SurfaceFeel>> = {
  asphalt: row(1, 0.74, 0.012),
  concrete: row(0.98, 0.74, 0.012, 0.002, 3),
  cobble: row(0.86, 0.62, 0.018, 0.009, 0.31),
  grass: row(0.62, 0.7, 0.055, 0.016, 1.9, '#7d7a4a'),
  sand: row(0.55, 1, 0.13, 0.02, 2.3, '#cdb98c'),
  dirt: row(0.7, 0.72, 0.035, 0.018, 1.5, '#9a8464'),
  rock: row(0.78, 0.75, 0.04, 0.035, 1.1, '#8f8a80'),
  rail: row(0.78, 0.65, 0.03, 0.02, 0.62),
  wood: row(0.82, 0.55, 0.015, 0.005, 0.28),
  metal: row(0.74, 0.5, 0.012, 0.002, 0.4),
  water: row(0.4, 1, 0.25, 0.01, 1.3),
};

/** Grip of a surface. `offroad` 0..1: tyres made for loose ground lose half as much on it. */
export function surfaceGrip(feel: SurfaceFeel, wetness: number, snow: number, offroad: number): number {
  let g = feel.loose ? feel.grip + (0.92 - feel.grip) * 0.6 * offroad : feel.grip - 0.05 * offroad;
  g *= 1 - (1 - feel.wet) * wetness;
  return g * (1 - snow * (0.6 - 0.25 * offroad));
}

/** Smooth, never repeating roughness of the ground under a wheel, -1..1. */
export function roughness(x: number, z: number, pitch: number): number {
  const k = (2 * Math.PI) / pitch;
  return 0.45 * Math.sin(k * (x * 0.93 + z * 0.37)) + 0.35 * Math.sin(k * 1.31 * (z * 0.88 - x * 0.47)) + 0.2 * Math.sin(k * 0.43 * (x + z * 1.27));
}
