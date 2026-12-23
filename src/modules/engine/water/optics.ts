/** How water treats light. Pure shader functions. */
import type { Node } from 'three/webgpu';
import { exp, float, max, mix, pow, smoothstep, vec3 } from 'three/tsl';
import { globals } from '@kit/render/globals.ts';

type F = Node<'float'>;
type V3 = Node<'vec3'>;

/** 1 below `from`, 0 above `to`. The result of `smoothstep` with swapped edges is undefined in WGSL and GLSL. */
export function fade(from: F | number, to: F | number, value: F): F {
  return smoothstep(from, to, value).oneMinus() as unknown as F;
}

/** Reflected share of light at normal incidence. */
const F0 = 0.02;

export function fresnel(cosine: F): F {
  return pow(cosine.oneMinus().clamp(0, 1), 5).mul(1 - F0).add(F0) as unknown as F;
}

/**
 * Mean reflection of a rough sea (Bruneton, Neyret and Holzschuch 2010): near the horizon the slopes that face the
 * viewer win, so far water never turns into a perfect mirror. `sigma` = rms slope.
 */
export function roughFresnel(cosine: F, sigma: F): F {
  const power = exp(sigma.mul(-2.69)).mul(5);
  return pow(cosine.oneMinus().clamp(0, 1), power).div(pow(sigma, 1.5).mul(22.7).add(1)).mul(1 - F0).add(F0) as unknown as F;
}

/** Diffuse reflectance of deep water: what comes back up out of the sea. Grey-green blue, not tropical. */
const DEEP = vec3(0.013, 0.031, 0.037);
/** The Golden Horn and harbours: algae and mud. */
const GREEN = vec3(0.027, 0.047, 0.034);
/** A few metres over a pale bed. */
const SHALLOW = vec3(0.042, 0.088, 0.077);
/** Lakes in the parks. */
export const POND = vec3(0.028, 0.040, 0.022);

export function waterColour(depth: F, green: F): V3 {
  const near = exp(depth.div(-5)).mul(0.8);
  return mix(mix(DEEP, GREEN, green), SHALLOW, near) as unknown as V3;
}

/** How fast the bed disappears, per metre of water. */
export const EXTINCTION = 0.6;

/** Below the surface: metres of view and the colour of the haze, as reflectance. */
export const UNDERWATER_VIEW = 14;
export const MURK_COLOUR = vec3(0.016, 0.062, 0.054);

/** Sky without the environment module: a plain gradient that knows day, dusk and night. */
export function plainSky(direction: V3): V3 {
  const up = direction.y.max(0);
  const day = smoothstep(-0.1, 0.25, globals.sunDirection.y);
  const zenith = mix(vec3(0.004, 0.007, 0.016), vec3(0.16, 0.30, 0.55), day);
  const horizon = mix(vec3(0.012, 0.016, 0.028), vec3(0.62, 0.72, 0.80), day);
  const dusk = max(direction.xz.dot(globals.sunDirection.xz), 0).mul(fade(0, 0.3, globals.sunDirection.y.abs() as unknown as F)).mul(0.7);
  return mix(mix(horizon, vec3(0.95, 0.42, 0.16), dusk), zenith, pow(up, float(0.45))) as unknown as V3;
}
