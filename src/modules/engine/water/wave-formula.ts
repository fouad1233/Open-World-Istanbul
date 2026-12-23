/**
 * The sea surface as one formula, written over an algebra so that the same lines run as numbers on the
 * processor and as shader nodes on the graphics card. Do not write the waves anywhere else.
 */
export interface Algebra<T> {
  num(v: number): T;
  add(a: T, b: T): T;
  mul(a: T, b: T): T;
  sin(a: T): T;
  cos(a: T): T;
  exp(a: T): T;
}

export interface WaveTerm<T> {
  /** Wave vector, radians per metre. */
  kx: T;
  kz: T;
  /** Phase at the local origin at the current time. */
  phase: T;
  /** Metres from mean level to a symmetric crest, before exposure. */
  amplitude: T;
  /** Exposure gain of its length band, times any fade. */
  gain: T;
}

/** Two slow sines that bend the crests, so they never look like ruled lines. Phases at the local origin. */
export interface Warp<T> {
  phaseA: T;
  phaseB: T;
}

export interface WaveResult<T> {
  height: T;
  slopeX: T;
  slopeZ: T;
}

/** Crest sharpness: profile(φ) = (e^(S(sin φ − 1)) − MEAN) · NORM has mean 0, height 2, narrow crests and wide troughs. */
const S = 1;
export const MEAN = 0.46575960759364043;
export const NORM = 2 / (1 - Math.exp(-2 * S));
/** Mean square of the profile and of its derivative. */
export const PROFILE_VARIANCE = 0.48995;
export const SLOPE_VARIANCE = 0.57586;

export const WARP_METRES = 5;
export const WARP_A = { x: (2 * Math.PI) / 340, z: (2 * Math.PI) / 610 };
export const WARP_B = { x: (2 * Math.PI) / 720, z: (-2 * Math.PI) / 290 };

/** Height and slope at (x, z) metres from the local origin. `fade` may weaken a wave by its phase node (shader antialiasing). */
export function waveSurface<T>(m: Algebra<T>, x: T, z: T, waves: ReadonlyArray<WaveTerm<T>>, warp: Warp<T>, fade?: (index: number, phase: T) => T): WaveResult<T> {
  const { num, add, mul } = m;
  const a = add(add(mul(num(WARP_A.x), x), mul(num(WARP_A.z), z)), warp.phaseA);
  const b = add(add(mul(num(WARP_B.x), x), mul(num(WARP_B.z), z)), warp.phaseB);
  const px = add(x, mul(num(WARP_METRES), m.sin(a)));
  const pz = add(z, mul(num(WARP_METRES), m.sin(b)));
  const ca = mul(num(WARP_METRES), m.cos(a)), cb = mul(num(WARP_METRES), m.cos(b));
  let height = num(0), slopeX = num(0), slopeZ = num(0);
  waves.forEach((w, i) => {
    const phase = add(add(mul(w.kx, px), mul(w.kz, pz)), w.phase);
    const size = mul(mul(w.amplitude, fade ? mul(w.gain, fade(i, phase)) : w.gain), num(NORM));
    const e = m.exp(mul(num(S), add(m.sin(phase), num(-1))));
    height = add(height, mul(size, add(e, num(-MEAN))));
    const slope = mul(mul(size, num(S)), mul(m.cos(phase), e));
    // d(phase)/dx and /dz through the warp.
    slopeX = add(slopeX, mul(slope, add(w.kx, add(mul(mul(w.kx, num(WARP_A.x)), ca), mul(mul(w.kz, num(WARP_B.x)), cb)))));
    slopeZ = add(slopeZ, mul(slope, add(w.kz, add(mul(mul(w.kx, num(WARP_A.z)), ca), mul(mul(w.kz, num(WARP_B.z)), cb)))));
  });
  return { height, slopeX, slopeZ };
}

export const numbers: Algebra<number> = {
  num: (v) => v,
  add: (a, b) => a + b,
  mul: (a, b) => a * b,
  sin: Math.sin,
  cos: Math.cos,
  exp: Math.exp,
};
