import type { TerrainService } from '@contracts/ext/terrain.ts';
import { LOOKS } from './ground-look.ts';
import { NOISE_SIZE } from './noise-image.ts';
import { PATCH, WAVES } from './waves.ts';

const smooth = (a: number, b: number, v: number): number => {
  const t = Math.min(1, Math.max(0, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** `noises` and `varied` of `ground-shading.ts` once more on the processor, for a few hundred places a second. */
export class Meadow implements TerrainService {
  readonly #noise: Uint8Array;

  constructor(noise: Uint8Array) {
    this.#noise = noise;
  }

  #at(wave: readonly [metres: number, turn: number], channel: number, x: number, z: number): number {
    const [metres, turn] = wave, n = this.#noise, u = ((x + z * turn) / metres) * NOISE_SIZE - 0.5, v = ((z - x * turn) / metres) * NOISE_SIZE - 0.5, i = Math.floor(u), j = Math.floor(v), fu = u - i, fv = v - j;
    const m = NOISE_SIZE - 1, x0 = (i & m) * 4 + channel, x1 = ((i + 1) & m) * 4 + channel, r0 = (j & m) * NOISE_SIZE * 4, r1 = ((j + 1) & m) * NOISE_SIZE * 4;
    return ((n[r0 + x0]! * (1 - fu) + n[r0 + x1]! * fu) * (1 - fv) + (n[r1 + x0]! * (1 - fu) + n[r1 + x1]! * fu) * fv) / 255;
  }

  meadow(ground: number, x: number, z: number, out: Float32Array): void {
    const { patches, natural } = LOOKS[ground]!, { region, field, patch, tuft } = WAVES, grown = patches * natural;
    const tone = this.#at(region, 0, x, z) * PATCH.tone[0] + this.#at(field, 0, x, z) * PATCH.tone[1] + this.#at(patch, 0, x, z) * PATCH.tone[2] - 0.5;
    out[0] = Math.min(1, Math.max(0, 0.5 + tone * patches));
    out[1] = smooth(...PATCH.dryFrom, this.#at(region, 1, x, z) * PATCH.dry[0] + this.#at(field, 1, x, z) * PATCH.dry[1] + this.#at(patch, 2, x, z) * PATCH.dry[2]) * grown;
    out[2] = smooth(...PATCH.wornFrom, this.#at(patch, 3, x, z) * PATCH.worn[0] + this.#at(tuft, 2, x, z) * PATCH.worn[1]) * grown;
  }
}
