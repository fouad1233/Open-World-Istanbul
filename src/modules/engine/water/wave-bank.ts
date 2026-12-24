import type { Point3 } from '@contracts';
import { clamp } from '@core/math/index.ts';
import { PROFILE_VARIANCE, WARP_A, WARP_B, waveAt, type WaveResult, type WaveTerm } from './wave-formula.ts';

const TAU = Math.PI * 2;
const GRAVITY = 9.81;

/**
 * Directions never turn: turning a wave vector would drag crests across the whole city. Instead the bank holds
 * eight fixed headings and the wind fades them in and out.
 */
const HEADINGS = 8;
/** A heading is silent when it is further than this from the wind, so at most three of them sound at once. */
const SPREAD = (62 * Math.PI) / 180;
const ACTIVE_HEADINGS = 3;

interface Band {
  /** Metres. */
  length: number;
  /** Significant height in open water for a wind speed in m/s. */
  height(wind: number): number;
}

/** Swell, wind sea, chop, ripples. The numbers follow what is usual on the Marmara in 5, 10 and 20 m/s of wind. */
export const BANDS: readonly Band[] = [
  { length: 50, height: (u) => 0.1 + 2 * clamp((u - 8) / 12, 0, 1.2) },
  { length: 21, height: (u) => 0.05 + 0.9 * clamp((u - 4) / 12, 0, 1.2) },
  { length: 8.6, height: (u) => 0.04 + 0.6 * clamp(u / 14, 0, 1.2) },
  { length: 3.5, height: (u) => 0.025 + 0.2 * clamp(u / 14, 0, 1.2) },
];
/** How strongly each band suffers in sheltered water: gain = exposure ^ power. Long waves need room. */
export const SHELTER_POWER = [2.2, 1.4, 0.8, 0.45] as const;

export const WAVE_SLOTS = BANDS.length * ACTIVE_HEADINGS;

interface BankWave {
  kx: number;
  kz: number;
  omega: number;
  offset: number;
}

/** wave[band][heading] */
const BANK: BankWave[][] = BANDS.map((band, b) => Array.from({ length: HEADINGS }, (_, h) => {
  // Golden-ratio jitter: no two waves share a length, so the sum never repeats.
  const j = ((b * HEADINGS + h) * 0.61803398875) % 1;
  const angle = ((h + (((b * 3 + h) * 0.7548776662) % 1 - 0.5) * 0.12 + b * 0.5) / HEADINGS) * TAU;
  const k = TAU / (band.length * (0.78 + 0.44 * j));
  return { kx: Math.cos(angle) * k, kz: Math.sin(angle) * k, omega: Math.sqrt(GRAVITY * k), offset: j * TAU * 7 };
}));

export interface WaveSlot extends WaveTerm<number> {
  band: number;
  /** Rises when the slot changes to another wave; its amplitude is 0 at that moment. */
  heading: number;
}

/**
 * The waves that sound right now, relative to a local origin close to the camera: the shader works with small
 * numbers and stays sharp 20 km from the middle of the map. `heightAt` and the shader read the same slots.
 */
export class WaveBank {
  readonly slots: readonly WaveSlot[] = Array.from({ length: WAVE_SLOTS }, (_, i) => ({
    band: Math.floor(i / ACTIVE_HEADINGS), heading: -1, kx: 0, kz: 0, phase: 0, amplitude: 0, gain: 1,
  }));
  readonly warp = { phaseA: 0, phaseB: 0 };
  readonly origin = { x: 0, z: 0 };
  /** Significant wave height in open water, metres. */
  openHeight = 0;
  /** The same for each band. */
  readonly bandHeights = [0, 0, 0, 0];
  readonly #gains = new Float64Array(BANDS.length);

  /** `windX`, `windZ` in m/s; `time` in seconds. */
  update(time: number, windX: number, windZ: number, originX: number, originZ: number): void {
    const speed = Math.hypot(windX, windZ), wind = Math.atan2(windZ, windX);
    this.origin.x = originX;
    this.origin.z = originZ;
    this.warp.phaseA = (WARP_A.x * originX + WARP_A.z * originZ + time * 0.021) % TAU;
    this.warp.phaseB = (WARP_B.x * originX + WARP_B.z * originZ - time * 0.017) % TAU;
    let variance = 0;
    BANK.forEach((waves, b) => {
      const target = BANDS[b]!.height(speed);
      let sum = 0;
      const weights = waves.map((w) => {
        let d = Math.abs(Math.atan2(w.kz, w.kx) - wind) % TAU;
        if (d > Math.PI) d = TAU - d;
        const v = d >= SPREAD ? 0 : Math.cos((d / SPREAD) * (Math.PI / 2)) ** 2;
        sum += v;
        return v;
      });
      // Hs = 4 sqrt(variance); every wave carries its share of the band's energy.
      const energy = (target / 4) ** 2 / PROFILE_VARIANCE / Math.max(sum, 1e-6);
      this.bandHeights[b] = target;
      variance += (target / 4) ** 2;
      let slot = b * ACTIVE_HEADINGS;
      const end = slot + ACTIVE_HEADINGS;
      weights.forEach((v, h) => {
        if (v <= 0 || slot >= end) return;
        const w = waves[h]!, s = this.slots[slot++]!;
        s.heading = h;
        s.kx = w.kx;
        s.kz = w.kz;
        s.amplitude = Math.sqrt(energy * v);
        s.phase = (w.kx * originX + w.kz * originZ - w.omega * time + w.offset) % TAU;
      });
      for (; slot < end; slot++) this.slots[slot]!.amplitude = 0;
    });
    this.openHeight = 4 * Math.sqrt(variance);
  }

  readonly #surface: WaveResult<number> = { height: 0, slopeX: 0, slopeZ: 0 };

  #sample(x: number, z: number, exposure: number) {
    const gains = this.#gains;
    for (let b = 0; b < gains.length; b++) gains[b] = exposure ** SHELTER_POWER[b]!;
    for (const s of this.slots) s.gain = gains[s.band]!;
    return waveAt(x - this.origin.x, z - this.origin.z, this.slots, this.warp, this.#surface);
  }

  /** Significant wave height where the water is this exposed, metres. */
  heightIn(exposure: number): number {
    return Math.hypot(...this.bandHeights.map((h, b) => h * exposure ** SHELTER_POWER[b]!));
  }

  height(x: number, z: number, exposure: number): number {
    return this.#sample(x, z, exposure).height;
  }

  normal(x: number, z: number, exposure: number, out: Point3): Point3 {
    const { slopeX, slopeZ } = this.#sample(x, z, exposure);
    const l = 1 / Math.hypot(slopeX, 1, slopeZ);
    out.x = -slopeX * l;
    out.y = l;
    out.z = -slopeZ * l;
    return out;
  }
}
