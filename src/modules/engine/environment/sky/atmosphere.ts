/**
 * Light scattering in clear and hazy air (single scattering plus Hillaire's multiple-scattering term), computed on the
 * CPU into a tiny table. The same table colours the sky, the fog, the clouds and the ambient light, so they always agree.
 *
 * Texel (i, j): cos(azimuth from the sun) = 1 - 2 i / (W - 1), sin(elevation) = (j / (H - 1))².
 */
export const SKY_W = 16;
export const SKY_H = 48;

const PLANET = 6360000;
/** Above this height the air no longer matters. */
const TOP = 70000;
/** Scattering per metre at sea level for red, green, blue. */
const RAYLEIGH = [5.802e-6, 13.558e-6, 33.1e-6] as const;
const RAYLEIGH_HEIGHT = 8000;
export const HAZE_HEIGHT = 1200;
/** Part of the light an aerosol scatters instead of absorbing. */
const HAZE_ALBEDO = 0.92;
/** Haze scatters blue slightly more than red. */
const HAZE_TINT = [0.94, 1, 1.05] as const;
/** A little more red absorption than in the literature: with only three colours twilight would turn purple instead of blue. */
const OZONE = [1.95e-6, 1.75e-6, 0.09e-6] as const;
/** Three colours cannot show how pure the blue of the sky is; a little extra saturation comes closer to a photograph. */
const VIVID = 1.22;

const STEPS = 20;
const DEPTH_H = 32, DEPTH_MU = 64;
const MS_H = 8, MS_MU = 24, MS_DIRS = 18, MS_STEPS = 10, MS_MU_MIN = -0.35;
const SUN_HALF_WIDTH = 0.0052;
/** The multiple-scattering table is rebuilt in this many pieces, each about as much work as one sky row. */
const MS_PIECES = MS_H * 4;

export interface AirParams {
  /** Sine of the sun's elevation. */
  sunY: number;
  /** Aerosol extinction at sea level per metre; 8e-5 is a clear day with 40 km of view. */
  haze: number;
  /** Observer height in metres. */
  altitude: number;
  /** Sunlight above the air times exposure; the unit of all results. */
  power: number;
  /** 0..1: the sun no longer reaches the air below the clouds. */
  overcast: number;
  /** Radiance of the grey sky that replaces it. */
  overcastColor: readonly number[];
  /** Radiance of the empty night sky, and what the city adds at the horizon. */
  nightColor: readonly number[];
  cityGlow: readonly number[];
}

export class Atmosphere {
  /** RGBA rows, everything except the direct haze glow around the sun. */
  /** Height of the sun in the table that is being made. */
  get sunY(): number {
    return this.#params.sunY;
  }

  readonly base = new Float32Array(SKY_W * SKY_H * 4);
  /** RGBA rows, haze light without its phase function: the shader multiplies it, so the glow stays smooth. */
  readonly glow = new Float32Array(SKY_W * SKY_H * 4);

  /** Optical path of air, haze and ozone from a height towards the sun. Geometry only, computed once. */
  readonly #depth = new Float32Array(DEPTH_H * DEPTH_MU * 3);
  readonly #multi = new Float32Array(MS_H * MS_MU * 3);
  #multiHaze = -1;
  /** Next piece of work: negative = multiple scattering, 0.. = sky rows. */
  #row = SKY_H;
  #params: AirParams = { sunY: 1, haze: 8e-5, altitude: 0, power: 1, overcast: 0, overcastColor: [0, 0, 0], nightColor: [0, 0, 0], cityGlow: [0, 0, 0] };
  readonly #t = new Float64Array(3);

  constructor() {
    this.#buildDepth();
  }

  get busy(): boolean {
    return this.#row < SKY_H;
  }

  begin(params: AirParams): void {
    Object.assign(this.#params, params);
    const stale = Math.abs(params.haze / this.#multiHaze - 1) > 0.05;
    if (stale) this.#multiHaze = params.haze;
    this.#row = stale ? -MS_PIECES : 0;
  }

  /** Computes the next pieces, about 0.07 ms each. Returns true when the table is complete. */
  advance(pieces: number): boolean {
    for (let n = 0; n < pieces && this.#row < SKY_H; n++, this.#row++) {
      if (this.#row < 0) this.#buildMulti(this.#row + MS_PIECES);
      else this.#computeRow(this.#row);
    }
    return this.#row >= SKY_H;
  }

  /** Share of sunlight that arrives at a height, per colour. */
  transmittance(height: number, sunY: number, haze: number, out: Float64Array | number[]): void {
    this.#sunlight(height, sunY, haze, out);
  }

  /** Mean radiance of the sky for one unit of sunlight; tells the exposure how bright the scene is. */
  brightness(sunY: number, haze: number): number {
    const out = new Float64Array(6);
    let sum = 0;
    for (const y of [0.05, 0.3, 0.7]) for (const c of [0.9, 0, -0.9]) {
      this.#scatter(y, c, sunY, haze, 0, out);
      const g = hazePhase(y * sunY + Math.sqrt((1 - y * y) * Math.max(0, 1 - sunY * sunY)) * c);
      sum += 0.25 * (out[0]! + out[3]! * g) + 0.6 * (out[1]! + out[4]! * g) + 0.15 * (out[2]! + out[5]! * g);
    }
    return sum / 9;
  }

  /** Radiance towards a direction given by its height and the cosine of its azimuth from the sun. */
  sample(y: number, cosAzimuth: number, out: number[]): number[] {
    const { sunY } = this.#params;
    const u = (0.5 - 0.5 * cosAzimuth) * (SKY_W - 1), v = Math.sqrt(Math.max(0, y)) * (SKY_H - 1);
    const i = Math.min(SKY_W - 2, Math.floor(u)), j = Math.min(SKY_H - 2, Math.floor(v)), fu = u - i, fv = v - j;
    const h = Math.max(0, y);
    const g = hazePhase(h * sunY + Math.sqrt((1 - h * h) * Math.max(0, 1 - sunY * sunY)) * cosAzimuth);
    for (let c = 0; c < 3; c++) {
      let value = 0;
      for (let k = 0; k < 4; k++) {
        const o = ((j + (k >> 1)) * SKY_W + i + (k & 1)) * 4 + c;
        value += (this.base[o]! + this.glow[o]! * g) * (k & 1 ? fu : 1 - fu) * (k >> 1 ? fv : 1 - fv);
      }
      out[c] = value;
    }
    return out;
  }

  #computeRow(j: number): void {
    const p = this.#params, v = j / (SKY_H - 1), y = v * v;
    const out = new Float64Array(6);
    const open = p.power * (1 - p.overcast);
    // A grey sky is three times brighter at the top than at the horizon (CIE overcast sky); haze evens that out.
    const grey = p.overcast * (0.72 + 0.28 * y);
    const city = Math.exp(-y * 8) * 0.8 + Math.exp(-y * 2) * 0.2;
    for (let i = 0; i < SKY_W; i++) {
      const o = (j * SKY_W + i) * 4;
      if (open > 1e-9) this.#scatter(y, 1 - (2 * i) / (SKY_W - 1), p.sunY, p.haze, p.altitude, out);
      vivid(out, 0);
      vivid(out, 3);
      for (let c = 0; c < 3; c++) {
        this.base[o + c] = out[c]! * open + p.overcastColor[c]! * grey + p.nightColor[c]! + p.cityGlow[c]! * city;
        this.glow[o + c] = out[c + 3]! * open;
      }
      this.base[o + 3] = this.glow[o + 3] = 1;
    }
  }

  /** One view ray. out[0..2]: air light with phase and multiple scattering, out[3..5]: haze light without phase. */
  #scatter(y: number, cosAzimuth: number, sunY: number, haze: number, altitude: number, out: Float64Array): void {
    out.fill(0);
    const r0 = PLANET + Math.max(1, altitude);
    const b = r0 * y;
    const end = -b + Math.sqrt(b * b + (PLANET + TOP) ** 2 - r0 * r0);
    const cosSun = y * sunY + Math.sqrt((1 - y * y) * Math.max(0, 1 - sunY * sunY)) * cosAzimuth;
    const phase = 0.0596831 * (1 + cosSun * cosSun);
    const sun = this.#t;
    let tr = 1, tg = 1, tb = 1, last = 0;
    for (let s = 0; s < STEPS; s++) {
      const q = (s + 1) / STEPS, next = end * q * q, ds = next - last, t = (next + last) / 2;
      last = next;
      const r = Math.sqrt(r0 * r0 + t * t + 2 * b * t), h = r - PLANET;
      const mu = (r0 * sunY + t * cosSun) / r;
      const air = Math.exp(-h / RAYLEIGH_HEIGHT), dust = haze * Math.exp(-h / HAZE_HEIGHT), o3 = ozone(h);
      this.#sunlight(h, mu, haze, sun);
      const m = this.#multiIndex(h, mu);
      for (let c = 0; c < 3; c++) {
        const rs = RAYLEIGH[c]! * air, ms = dust * HAZE_TINT[c]!;
        const extinction = rs + ms + OZONE[c]! * o3 + 1e-12;
        const step = Math.exp(-extinction * ds);
        const trans = c === 0 ? tr : c === 1 ? tg : tb;
        const weight = (trans * (1 - step)) / extinction;
        const msHaze = ms * HAZE_ALBEDO;
        out[c]! += weight * (rs * phase * sun[c]! + (rs + msHaze) * this.#multiAt(m, c));
        out[c + 3]! += weight * msHaze * sun[c]!;
        if (c === 0) tr *= step;
        else if (c === 1) tg *= step;
        else tb *= step;
      }
    }
  }

  #sunlight(h: number, mu: number, haze: number, out: Float64Array | number[]): void {
    const ratio = PLANET / (PLANET + Math.max(0, h));
    const horizon = -Math.sqrt(Math.max(0, 1 - ratio * ratio));
    const seen = (mu - horizon + SUN_HALF_WIDTH) / (2 * SUN_HALF_WIDTH);
    if (seen <= 0) {
      out[0] = out[1] = out[2] = 0;
      return;
    }
    const x = Math.sqrt(Math.max(0, (mu - horizon) / (1 - horizon))) * (DEPTH_MU - 1);
    const z = Math.sqrt(Math.min(1, Math.max(0, h) / TOP)) * (DEPTH_H - 1);
    const i = Math.min(DEPTH_MU - 2, Math.floor(x)), j = Math.min(DEPTH_H - 2, Math.floor(z)), fx = x - i, fz = z - j;
    const a = (j * DEPTH_MU + i) * 3, b = a + DEPTH_MU * 3, d = this.#depth;
    const lerp = (k: number): number => (d[a + k]! * (1 - fx) + d[a + 3 + k]! * fx) * (1 - fz) + (d[b + k]! * (1 - fx) + d[b + 3 + k]! * fx) * fz;
    const air = lerp(0), dust = lerp(1) * haze, o3 = lerp(2), disc = seen >= 1 ? 1 : seen * seen * (3 - 2 * seen);
    for (let c = 0; c < 3; c++) out[c] = disc * Math.exp(-RAYLEIGH[c]! * air - HAZE_TINT[c]! * dust - OZONE[c]! * o3);
  }

  #buildDepth(): void {
    const steps = 40;
    for (let j = 0; j < DEPTH_H; j++) for (let i = 0; i < DEPTH_MU; i++) {
      const h = TOP * (j / (DEPTH_H - 1)) ** 2, r0 = PLANET + h, ratio = PLANET / r0;
      const horizon = -Math.sqrt(1 - ratio * ratio);
      const mu = horizon + (1 - horizon) * (i / (DEPTH_MU - 1)) ** 2;
      const b = r0 * mu, end = -b + Math.sqrt(Math.max(0, b * b + (PLANET + TOP) ** 2 - r0 * r0));
      let air = 0, dust = 0, o3 = 0, last = 0;
      for (let s = 0; s < steps; s++) {
        const q = (s + 1) / steps, next = end * q * q, t = (next + last) / 2, ds = next - last;
        last = next;
        const height = Math.max(0, Math.sqrt(r0 * r0 + t * t + 2 * b * t) - PLANET);
        air += Math.exp(-height / RAYLEIGH_HEIGHT) * ds;
        dust += Math.exp(-height / HAZE_HEIGHT) * ds;
        o3 += ozone(height) * ds;
      }
      this.#depth.set([air, dust, o3], (j * DEPTH_MU + i) * 3);
    }
  }

  /** Light that was scattered more than once, as an even glow per height and sun position. */
  #buildMulti(piece: number): void {
    const haze = this.#multiHaze, j = piece >> 2, from = ((piece & 3) * MS_MU) / 4;
    const sun = [0, 0, 0], light = [0, 0, 0], factor = [0, 0, 0], trans = [1, 1, 1];
    for (let i = from; i < from + MS_MU / 4; i++) {
      const h0 = 100 + TOP * 0.8 * (j / (MS_H - 1)) ** 2, r0 = PLANET + h0;
      const sunY = MS_MU_MIN + ((1 - MS_MU_MIN) * i) / (MS_MU - 1), sunX = Math.sqrt(Math.max(0, 1 - sunY * sunY));
      light.fill(0);
      factor.fill(0);
      for (let k = 0; k < MS_DIRS; k++) {
        const y = 1 - (2 * (k + 0.5)) / MS_DIRS, ring = Math.sqrt(1 - y * y), angle = k * 2.399963, x = ring * Math.cos(angle);
        const b = r0 * y, inside = b * b + PLANET * PLANET - r0 * r0;
        const ground = y < 0 && inside > 0;
        const end = ground ? -b - Math.sqrt(inside) : -b + Math.sqrt(b * b + (PLANET + TOP) ** 2 - r0 * r0);
        const cosSun = y * sunY + x * sunX;
        trans.fill(1);
        let last = 0;
        for (let s = 0; s < MS_STEPS; s++) {
          const q = (s + 1) / MS_STEPS, next = end * q * q, t = (next + last) / 2, ds = next - last;
          last = next;
          const r = Math.sqrt(r0 * r0 + t * t + 2 * b * t), h = Math.max(0, r - PLANET);
          const air = Math.exp(-h / RAYLEIGH_HEIGHT), dust = haze * Math.exp(-h / HAZE_HEIGHT), o3 = ozone(h);
          this.#sunlight(h, (r0 * sunY + t * cosSun) / r, haze, sun);
          for (let c = 0; c < 3; c++) {
            const scattering = RAYLEIGH[c]! * air + dust * HAZE_TINT[c]! * HAZE_ALBEDO;
            const extinction = RAYLEIGH[c]! * air + dust * HAZE_TINT[c]! + OZONE[c]! * o3 + 1e-12;
            const step = Math.exp(-extinction * ds), w = (trans[c]! * (1 - step) * scattering) / extinction;
            light[c]! += (w * sun[c]!) / (4 * Math.PI);
            factor[c]! += w;
            trans[c]! *= step;
          }
        }
        if (ground) {
          this.#sunlight(0, sunY, haze, sun);
          for (let c = 0; c < 3; c++) light[c]! += (trans[c]! * sun[c]! * Math.max(0, sunY) * 0.12) / Math.PI;
        }
      }
      for (let c = 0; c < 3; c++) this.#multi[(j * MS_MU + i) * 3 + c] = light[c]! / MS_DIRS / (1 - Math.min(0.9, factor[c]! / MS_DIRS));
    }
  }

  readonly #m = { a: 0, fx: 0, fz: 0 };

  #multiIndex(h: number, mu: number): { a: number; fx: number; fz: number } {
    const x = Math.min(1, Math.max(0, (mu - MS_MU_MIN) / (1 - MS_MU_MIN))) * (MS_MU - 1);
    const z = Math.sqrt(Math.min(1, Math.max(0, h - 100) / (TOP * 0.8))) * (MS_H - 1);
    const i = Math.min(MS_MU - 2, Math.floor(x)), j = Math.min(MS_H - 2, Math.floor(z));
    this.#m.a = (j * MS_MU + i) * 3;
    this.#m.fx = x - i;
    this.#m.fz = z - j;
    return this.#m;
  }

  #multiAt(m: { a: number; fx: number; fz: number }, c: number): number {
    const t = this.#multi, a = m.a + c, b = a + MS_MU * 3;
    return (t[a]! * (1 - m.fx) + t[a + 3]! * m.fx) * (1 - m.fz) + (t[b]! * (1 - m.fx) + t[b + 3]! * m.fx) * m.fz;
  }
}

/** Three colours instead of a full spectrum lose some of the purity of a real sky; this gives it back. */
function vivid(v: Float64Array, at: number): void {
  const grey = v[at]! * 0.25 + v[at + 1]! * 0.6 + v[at + 2]! * 0.15;
  for (let c = at; c < at + 3; c++) v[c] = Math.max(0, grey + (v[c]! - grey) * VIVID);
}

function ozone(height: number): number {
  return Math.max(0, 1 - Math.abs(height - 25000) / 15000);
}

/** How haze throws light forward: a tight and a wide lobe. The shader version is `hazePhaseNode`. */
export const HAZE_LOBES = { tight: 0.83, wide: 0.4, share: 0.55 } as const;

export function hazePhase(cosine: number): number {
  const lobe = (g: number): number => (0.0795775 * (1 - g * g)) / Math.pow(Math.max(1e-4, 1 + g * g - 2 * g * cosine), 1.5);
  return lobe(HAZE_LOBES.tight) * HAZE_LOBES.share + lobe(HAZE_LOBES.wide) * (1 - HAZE_LOBES.share);
}
