import { DataTexture, FloatType, NearestFilter, RGBAFormat, type Node } from 'three/webgpu';
import { atan, exp, float, fract, If, int, ivec2, length, max, mix, smoothstep, sqrt, textureLoad, uniform, vec3, vec4 } from 'three/tsl';
import { hash2 } from '@core/math/index.ts';
import { COAST_STRIDE } from './coast.ts';
import { fade } from './optics.ts';

type F = Node<'float'>;
type V2 = Node<'vec2'>;
type V3 = Node<'vec3'>;
type V4 = Node<'vec4'>;

const TAU = Math.PI * 2;
const SKYLINE_BINS = 512;
const LIGHT_BINS = 2048;
/** Bins on each side in the two softer copies of the lights. */
const BLUR = [5, 28] as const;
const RADIUS = 5000;
const BUCKET = 512;
const LAMPS_PER_POINT = 3;
/** Quay lamps stand about this high, metres. */
const LAMP_HEIGHT = 9;

/** Street lamps, shop signs and windows as linear colours with their share. */
const LAMPS: ReadonlyArray<readonly [number, number, number, number]> = [
  [0.42, 1.0, 0.56, 0.2], [0.27, 1.0, 0.80, 0.52], [0.2, 1.0, 0.36, 0.07],
  [0.04, 0.25, 0.5, 1.0], [0.04, 1.0, 0.1, 0.08], [0.03, 0.15, 1.0, 0.42],
];

function dataTexture(data: Float32Array<ArrayBuffer>, width: number, height: number): DataTexture {
  const t = new DataTexture(data, width, height, RGBAFormat, FloatType);
  t.magFilter = t.minFilter = NearestFilter;
  t.needsUpdate = true;
  return t;
}

/**
 * What stands around the water, as seen from the camera: a mirror image keeps the compass direction of the thing it
 * shows, so one row of numbers per direction is enough for the dark reflection of the shore by day and for the long
 * streaks of the city lights at night. Costs a few hundred additions per frame and no render pass.
 */
export class Horizon {
  /** One texture for everything, because water reads nearly as many as a shader may: the first row holds both rows of the skyline side by side, three rows of lights follow. */
  readonly #sheet = new Float32Array(LIGHT_BINS * 4 * 4);
  readonly #skyline = this.#sheet.subarray(0, SKYLINE_BINS * 2 * 4);
  readonly #lights = this.#sheet.subarray(LIGHT_BINS * 4);
  readonly #sharp = new Float64Array(LIGHT_BINS * 4);
  readonly #score = new Float32Array(SKYLINE_BINS);
  readonly #texture = dataTexture(this.#sheet, LIGHT_BINS, 4);
  readonly #glow = uniform(0);
  #coast: Float32Array = new Float32Array(0);
  /** x, z, r, g, b per lamp; lamps of point i are 3i to 3i + 2. */
  #lamps: Float32Array = new Float32Array(0);
  readonly #buckets = new Map<string, number[]>();
  readonly #last = { x: Infinity, z: Infinity, night: false };

  setCoast(coast: Float32Array): void {
    const n = coast.length / COAST_STRIDE;
    this.#coast = coast;
    this.#lamps = new Float32Array(n * LAMPS_PER_POINT * 5);
    this.#buckets.clear();
    this.#last.x = Infinity;
    for (let i = 0; i < n; i++) {
      const o = i * COAST_STRIDE, x = coast[o]!, z = coast[o + 1]!, nx = coast[o + 2]!, nz = coast[o + 3]!, light = coast[o + 8]!;
      const key = `${Math.floor(x / BUCKET)}_${Math.floor(z / BUCKET)}`, list = this.#buckets.get(key);
      if (list) list.push(i);
      else this.#buckets.set(key, [i]);
      for (let l = 0; l < LAMPS_PER_POINT; l++) {
        const a = hash2(x, z, l * 3 + 1), b = hash2(x, z, l * 3 + 2);
        let pick = hash2(x, z, l * 3 + 3), kind = 0;
        while (kind < LAMPS.length - 1 && (pick -= LAMPS[kind]![0]) > 0) kind++;
        const along = ((l + a) / LAMPS_PER_POINT - 0.5) * 32, power = light * (0.15 + 1.7 * b * b * b);
        const c = LAMPS[kind]!;
        this.#lamps.set([x - nz * along - nx * 4, z + nx * along - nz * 4, c[1] * power, c[2] * power, c[3] * power], (i * LAMPS_PER_POINT + l) * 5);
      }
    }
  }

  update(x: number, z: number, night: number): void {
    this.#glow.value = smooth((night - 0.35) / 0.5);
    const last = this.#last, dark = night > 0.3;
    if (Math.hypot(x - last.x, z - last.z) < 0.4 && dark === last.night) return;
    last.x = x;
    last.z = z;
    last.night = dark;
    this.#skyline.fill(0);
    this.#score.fill(0);
    if (dark) this.#sharp.fill(0);
    const r = Math.ceil(RADIUS / BUCKET), bx = Math.floor(x / BUCKET), bz = Math.floor(z / BUCKET);
    for (let j = bz - r; j <= bz + r; j++) for (let i = bx - r; i <= bx + r; i++) {
      const list = this.#buckets.get(`${i}_${j}`);
      if (list) for (const p of list) this.#add(p, x, z, dark);
    }
    if (dark) this.#soften();
    this.#texture.needsUpdate = true;
  }

  #add(point: number, x: number, z: number, dark: boolean): void {
    const c = this.#coast, o = point * COAST_STRIDE, dx = c[o]! - x, dz = c[o + 1]! - z, d = Math.hypot(dx, dz);
    // Only shores that face the camera across the water.
    if (d > RADIUS || d < 12 || dx * c[o + 2]! + dz * c[o + 3]! > d * -0.05) return;
    const front = c[o + 4]!, back = c[o + 5]!, behind = c[o + 6]!, trees = c[o + 7]!;
    const score = Math.max(front / d, back / (d + behind));
    const centre = ((Math.atan2(dz, dx) / TAU) * SKYLINE_BINS + SKYLINE_BINS) % SKYLINE_BINS, half = Math.min(40, (Math.atan(19 / d) / TAU) * SKYLINE_BINS + 0.5);
    const tone = 0.75 + 0.5 * hash2(c[o]!, c[o + 1]!, 5), sky = this.#skyline;
    for (let b = Math.floor(centre - half); b <= centre + half; b++) {
      const k = (b + SKYLINE_BINS) % SKYLINE_BINS;
      if (this.#score[k]! >= score) continue;
      this.#score[k] = score;
      const a = k * 4, e = (SKYLINE_BINS + k) * 4;
      sky[a] = d;
      sky[a + 1] = front;
      sky[a + 2] = back;
      sky[a + 3] = behind;
      sky[e] = (0.34 + (0.055 - 0.34) * trees * 0.85) * tone;
      sky[e + 1] = (0.31 + (0.085 - 0.31) * trees * 0.85) * tone;
      sky[e + 2] = (0.27 + (0.040 - 0.27) * trees * 0.85) * tone;
      sky[e + 3] = 1;
    }
    if (!dark) return;
    const fade = smooth((d - 40) / 90), lamps = this.#lamps, sharp = this.#sharp;
    if (fade > 0) for (let l = point * LAMPS_PER_POINT * 5; l < (point + 1) * LAMPS_PER_POINT * 5; l += 5) {
      const lx = lamps[l]! - x, lz = lamps[l + 1]! - z, ld = Math.hypot(lx, lz);
      const at = ((Math.atan2(lz, lx) / TAU) * LIGHT_BINS + LIGHT_BINS) % LIGHT_BINS, k = Math.floor(at), f = at - k;
      for (const [bin, w] of [[k, (1 - f) * fade], [(k + 1) % LIGHT_BINS, f * fade]] as const) {
        const a = bin * 4, r = lamps[l + 2]! * w, g = lamps[l + 3]! * w, b = lamps[l + 4]! * w;
        sharp[a]! += r;
        sharp[a + 1]! += g;
        sharp[a + 2]! += b;
        // Distance as a mean weighted by light, of 1/d: near lamps count more.
        sharp[a + 3]! += (r + g + b) / ld;
      }
    }
  }

  /**
   * Two wider copies by running sums. Channel 3 becomes the distance of the light in the bin. Then the eye gets used to a
   * bright shore: where dozens of lamps share one direction all of them are dimmed together, so the brightest still
   * stand out as single streaks, more so the denser the crowd, and the row does not become one white slab.
   */
  #soften(): void {
    const { length: total } = this.#sharp, out = this.#lights, sharp = this.#sharp;
    for (let k = 0; k < total; k += 4) {
      const s = sharp[k]! + sharp[k + 1]! + sharp[k + 2]!;
      out[k] = sharp[k]!;
      out[k + 1] = sharp[k + 1]!;
      out[k + 2] = sharp[k + 2]!;
      out[k + 3] = sharp[k + 3]! > 0 ? s / sharp[k + 3]! : 0;
    }
    BLUR.forEach((reach, level) => {
      const row = (level + 1) * total, sum = [0, 0, 0, 0], width = 1 / (reach * 2 + 1);
      for (let b = -reach; b <= reach; b++) for (let c = 0; c < 4; c++) sum[c]! += sharp[(((b * 4) + total) % total) + c]!;
      for (let k = 0; k < total; k += 4) {
        const s = sum[0]! + sum[1]! + sum[2]!;
        for (let c = 0; c < 3; c++) out[row + k + c] = Math.max(0, sum[c]!) * width;
        out[row + k + 3] = s > 1e-9 ? s / sum[3]! : 0;
        for (let c = 0; c < 4; c++) sum[c]! += sharp[((k + (reach + 1) * 4) % total) + c]! - sharp[((k - reach * 4 + total) % total) + c]!;
      }
    });
    for (let k = 0, soft = total, wide = total * 2; k < total; k += 4, soft += 4, wide += 4) {
      const mean = brightness(out, wide), gain = crowdGain(mean), own = brightness(out, k);
      const single = own > 0 ? gain * Math.min(3, own / mean) ** (1 - gain) : 0;
      for (let c = 0; c < 3; c++) {
        out[k + c]! *= single;
        out[soft + c]! *= gain;
        out[wide + c]! *= gain;
      }
    }
  }

  /**
   * What the reflected ray meets instead of the sky. rgb = reflectance of the shore, a = how much it covers.
   * `from` = position relative to the camera, `ray` = reflected direction, `blur` = spread of the ray in slope units.
   */
  skyline(from: V2, ray: V3, blur: F): V4 {
    const away = length(from).toConst();
    const flat = max(length(ray.xz), 1e-3).toConst(), rise = ray.y.div(flat).toConst();
    // First guess of the distance in the direction of the point, then the direction where the ray really lands.
    const guess = this.#skylineTexel(this.#turn(from).mul(SKYLINE_BINS), 0).x;
    const hit = from.add(ray.xz.div(flat).mul(max(guess.sub(away), 0).add(1)));
    const at = this.#turn(hit as unknown as V2).mul(SKYLINE_BINS).sub(0.5).toConst();
    const one = this.#cover(at as unknown as F, away as unknown as F, rise as unknown as F, blur), two = this.#cover(at.add(1) as unknown as F, away as unknown as F, rise as unknown as F, blur);
    return mix(one, two, fract(at)) as unknown as V4;
  }

  #turn(d: V2): F {
    return fract(atan(d.y, d.x).div(TAU).add(1)) as unknown as F;
  }

  #skylineTexel(bin: F, row: number): V4 {
    return textureLoad(this.#texture, ivec2(int(bin.floor()).add(SKYLINE_BINS).mod(SKYLINE_BINS).add(row * SKYLINE_BINS), 0)) as unknown as V4;
  }

  #cover(bin: F, away: F, rise: F, blur: F): V4 {
    const s = this.#skylineTexel(bin, 0).toConst(), colour = this.#skylineTexel(bin, 1).toConst();
    const gap = s.x.sub(away).toConst();
    const top = max(s.y.div(max(gap, 4)), s.z.div(max(gap.add(s.w), 30))).toConst();
    // Roofs are never as straight as the coarse map says, least of all where a tall picture of them is near.
    const soft = blur.add(top.mul(0.3)).add(0.004).toConst();
    const cover = fade(top.sub(soft) as unknown as F, top.add(soft) as unknown as F, rise).mul(colour.a).mul(smoothstep(0, 12, gap));
    return vec4(colour.rgb.mul(cover), cover) as unknown as V4;
  }

  /**
   * City lights stretched over the water. `slope` = slope of the surface, `sigma` = rms of the slopes below pixel size,
   * `view` = direction to the camera, `reflectance` = Fresnel term.
   */
  streaks(from: V2, view: V3, slope: V2, sigma: F, reflectance: F): V3 {
    const light = vec3(0).toVar();
    If(this.#glow.greaterThan(0.001), () => {
      light.assign(this.#streaks(from, view, slope, sigma, reflectance));
    });
    return light as unknown as V3;
  }

  #streaks(from: V2, view: V3, slope: V2, sigma: F, reflectance: F): V3 {
    const away = max(length(from), 1).toConst(), outward = from.div(away).toConst();
    const down = view.y.max(0.012).toConst(), tanView = down.div(sqrt(max(down.mul(down).oneMinus(), 1e-3))).toConst();
    const along = slope.dot(outward), across = slope.y.mul(outward.x).sub(slope.x.mul(outward.y));
    const base = this.#turn(from).toConst();
    const far = this.#lightTexel(base.mul(LIGHT_BINS) as unknown as F, 2).w;
    const reach = max(far.sub(away), 70).toConst();
    const tanLight = float(LAMP_HEIGHT).div(reach).toConst();
    const spread = tanLight.add(tanView).toConst();
    // A tilted facet shows a lamp that stands a little to the side.
    const at = base.sub(across.mul(spread).div(TAU)).mul(LIGHT_BINS).toConst() as unknown as F;
    const width = sigma.mul(spread).div(TAU).mul(LIGHT_BINS).toConst();
    const toSoft = smoothstep(0.7, BLUR[0], width), toWide = smoothstep(BLUR[0], BLUR[1], width);
    const light = mix(mix(this.#lightPair(at, 0), this.#lightPair(at, 1), toSoft), this.#lightPair(at, 2), toWide);
    // Facets have to lean this much towards the lamp to send its light here; a slope that rises away from the camera leans towards it.
    const lean = tanLight.sub(tanView).mul(0.5).sub(along).div(sigma);
    const facing = exp(lean.mul(lean).mul(-0.5)).div(sigma.mul(2.5066));
    // Truly the square of the distance; one power less makes up for the narrow range of a screen.
    const falloff = float(1).div(reach.mul(120));
    const cut = smoothstep(0, 10, far.sub(away));
    // At flat angles the waves hide each other; without this the water below a far shore is one white blaze.
    const hidden = sigma.mul(0.35).toConst(), open = max(down, hidden).mul(max(spread, hidden));
    return light.mul(facing).mul(falloff).mul(reflectance).div(open.mul(4)).mul(cut).mul(this.#glow).mul(LAMP_POWER) as unknown as V3;
  }

  #lightTexel(bin: F, row: number): V4 {
    return textureLoad(this.#texture, ivec2(int(bin.floor()).add(LIGHT_BINS).mod(LIGHT_BINS), row + 1)) as unknown as V4;
  }

  #lightPair(at: F, row: number): V3 {
    return mix(this.#lightTexel(at, row).rgb, this.#lightTexel(at.add(1) as unknown as F, row).rgb, fract(at)) as unknown as V3;
  }

  dispose(): void {
    this.#texture.dispose();
  }
}

/** Light per bin and metre from which a shore counts as crowded. */
const CROWD = 1e-4;

/** Share of the light that is left in a direction: 1 for scattered lamps, and the sum never passes `CROWD`. */
export const crowdGain = (light: number): number => 1 / Math.hypot(1, light / CROWD);

/** What a bin sends to the eye: the strongest channel over its distance. */
const brightness = (row: Float32Array, at: number): number => (row[at + 3]! > 0 ? Math.max(row[at]!, row[at + 1]!, row[at + 2]!) / row[at + 3]! : 0);

/** Brightness of one lamp per radian of the horizon, tuned by eye. */
const LAMP_POWER = 420;

const smooth = (t: number): number => {
  const v = Math.min(1, Math.max(0, t));
  return v * v * (3 - 2 * v);
};
