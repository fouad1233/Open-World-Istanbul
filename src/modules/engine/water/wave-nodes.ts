import { Vector2, Vector4, type Node } from 'three/webgpu';
import { cos, exp, float, sin, sqrt, uniform, uniformArray, vec3, vec4 } from 'three/tsl';
import { SHELTER_POWER, WAVE_SLOTS, type WaveBank } from './wave-bank.ts';
import { waveSurface, type Algebra, type WaveTerm } from './wave-formula.ts';

type F = Node<'float'>;

const nodes: Algebra<F> = {
  num: (v) => float(v),
  add: (a, b) => a.add(b) as F,
  mul: (a, b) => a.mul(b) as F,
  sin: (a) => sin(a) as F,
  cos: (a) => cos(a) as F,
  exp: (a) => exp(a) as F,
};

/** The waves of a `WaveBank` as uniforms and shader code. Positions are relative to the bank's origin. */
export class WaveNodes {
  /** kx, kz, phase, amplitude per slot. */
  readonly #values = Array.from({ length: WAVE_SLOTS }, () => new Vector4());
  readonly #slots = uniformArray(this.#values, 'vec4');
  readonly #warp = uniform(new Vector2());
  readonly #waves: readonly { term: Omit<WaveTerm<F>, 'gain'>; band: number }[];

  constructor(bank: WaveBank) {
    this.#waves = bank.slots.map((s, i) => {
      const v = this.#slots.element(i) as unknown as Node<'vec4'>;
      return { band: s.band, term: { kx: v.x as F, kz: v.y as F, phase: v.z as F, amplitude: v.w as F } };
    });
  }

  update(bank: WaveBank): void {
    bank.slots.forEach((s, i) => this.#values[i]!.set(s.kx, s.kz, s.phase, s.amplitude));
    this.#warp.value.set(bank.warp.phaseA, bank.warp.phaseB);
  }

  /** Gain of every band for an exposure 0..1. */
  static gains(exposure: F): Node<'vec4'> {
    return vec4(exposure.max(1e-4)).pow(vec4(...SHELTER_POWER)) as unknown as Node<'vec4'>;
  }

  /** Height, slope x, slope z. `fade` weakens a band or a single wave where pixels or vertices are too far apart to show it. */
  surface(p: Node<'vec2'>, gains: Node<'vec4'>, fade?: (index: number, band: number, phase: F) => F): Node<'vec3'> {
    const channel = [gains.x, gains.y, gains.z, gains.w] as F[];
    const waves = this.#waves.map(({ term, band }) => ({ ...term, gain: channel[band]! }));
    const r = waveSurface(nodes, p.x as F, p.y as F, waves, { phaseA: this.#warp.x as F, phaseB: this.#warp.y as F }, fade && ((i, phase) => fade(i, this.#waves[i]!.band, phase)));
    return vec3(r.height, r.slopeX, r.slopeZ);
  }

  /** Metres from crest to crest; very long for a silent slot. */
  length(index: number): F {
    const { kx, kz } = this.#waves[index]!.term;
    return float(Math.PI * 2).div(sqrt(kx.mul(kx).add(kz.mul(kz)).max(1e-8))) as unknown as F;
  }

  /** Mean square slope of one wave at full strength, to turn faded waves into roughness. */
  slopeVariance(index: number): F {
    const { kx, kz, amplitude } = this.#waves[index]!.term;
    return kx.mul(kx).add(kz.mul(kz)).mul(amplitude).mul(amplitude) as F;
  }
}

