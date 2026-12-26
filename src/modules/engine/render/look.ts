import type { Node, UniformNode, Vector3 } from 'three/webgpu';
import { Vector3 as V3 } from 'three/webgpu';
import { dot, float, Fn, interleavedGradientNoise, luminance, mix, screenCoordinate, screenUV, smoothstep, toneMappingExposure, uniform, vec3 } from 'three/tsl';

/** `renderer.toneMappingExposure` as a shader value. */
export const exposure = toneMappingExposure as unknown as Node<'float'>;

/** White balance as a photographer sets it: neutral by day, a little cooler at night so that lamps are golden and not brown. */
export const balance: UniformNode<'vec3', Vector3> = uniform(new V3(1, 1, 1));
const LAMPLIGHT = new V3(0.87, 1, 1.2), DAYLIGHT = new V3(1, 1, 1);

export function balanceFor(night: number): void {
  balance.value.lerpVectors(DAYLIGHT, LAMPLIGHT, night);
}

/**
 * Film curve from light to the finished picture, `x (a x + b) / (x (a x + c) + d) * e`. It contains the curve of the screen, so
 * the picture needs neither a logarithm nor a power. Fitted to a slide film: 2 % grey stays dark (30 of 255), 18 % is the
 * middle (134), a sunlit white wall has 230 and what is brighter rolls off softly.
 */
const FILM = { a: 6.1402, b: 0.0988, c: 1.2259, d: 0.0123, e: 1.0455 };
/** Dyes mix before the curve, so strong lamps turn white instead of a flat colour; afterwards the colour comes back. */
const MIX = 0.14, VIVID = 1.24;

export function filmOf(x: number): number {
  const { a, b, c, d, e } = FILM;
  return Math.min(1, ((x * (a * x + b)) / (x * (a * x + c) + d)) * e);
}

/** Light to picture: exposure, white balance, film, a trace of blue in the shadows and of gold in the light. Output is sRGB. */
export const develop = Fn(([light]: [Node<'vec3'>]) => {
  const shown = light.mul(balance).mul(exposure).max(0).toConst();
  const x = mix(shown, vec3(luminance(shown)), MIX).toConst(), { a, b, c, d, e } = FILM;
  const ax = x.mul(a).toConst();
  const film = x.mul(ax.add(b)).div(x.mul(ax.add(c)).add(d)).mul(e).toConst();
  const grey = luminance(film).toConst();
  return mix(vec3(grey), film, VIVID).add(mix(vec3(-0.006, 0, 0.012), vec3(0.01, 0.002, -0.012), grey).mul(grey.mul(4).min(1))).clamp(0, 1);
}) as unknown as (light: Node<'vec3'>) => Node<'vec3'>;

/** Last step on the finished picture: darker corners (at most 10 %) and one bit of noise against banding in the sky. */
export const finish = Fn(([picture]: [Node<'vec3'>]) => {
  const p = screenUV.sub(0.5).toConst();
  const corner = smoothstep(0.18, 0.6, dot(p, p));
  const noise = interleavedGradientNoise(screenCoordinate.xy).sub(0.5).div(255);
  return picture.mul(float(1).sub(corner.mul(0.1))).add(noise);
}) as unknown as (picture: Node<'vec3'>) => Node<'vec3'>;
