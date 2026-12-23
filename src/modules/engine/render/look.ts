import { SRGBColorSpace, type Node } from 'three/webgpu';
import { agxToneMapping, dot, float, Fn, interleavedGradientNoise, luminance, max, mix, pow, screenCoordinate, screenUV, smoothstep, toneMappingExposure, vec3, workingToColorSpace } from 'three/tsl';

/** `renderer.toneMappingExposure` as a shader value. */
export const exposure = toneMappingExposure as unknown as Node<'float'>;

/**
 * Light to picture: AgX film curve, then a small grade in display space. AgX swallows everything below 1 % grey, so deep
 * shadows get light first; the print adds contrast only above the middle. Nothing is crushed, nothing clips. Output is sRGB.
 */
export const develop = Fn(([light]: [Node<'vec3'>]) => {
  const shown = light.mul(exposure).toConst();
  const lift = float(0.9).div(pow(max(luminance(shown), 0).div(0.02), 1.5).add(1)).add(1);
  const film = workingToColorSpace(agxToneMapping(shown.mul(lift), float(1)), SRGBColorSpace).rgb.toConst();
  const s = film.add(film.mul(film.oneMinus()).mul(max(film.sub(0.44), 0)).mul(0.8)).toConst();
  const grey = luminance(s).toConst();
  const lit = smoothstep(0.08, 0.35, grey).toConst();
  const vivid = mix(vec3(grey), s, lit.mul(0.14).add(1));
  // Sunlight a touch warmer than shade.
  return vivid.add(mix(vec3(-0.004, 0, 0.004), vec3(0.008, 0.002, -0.007), grey).mul(lit)).clamp(0, 1);
}) as unknown as (light: Node<'vec3'>) => Node<'vec3'>;

/** Last step on the finished picture: darker corners (at most 10 %) and one bit of noise against banding in the sky. */
export const finish = Fn(([picture]: [Node<'vec3'>]) => {
  const p = screenUV.sub(0.5).toConst();
  const corner = smoothstep(0.18, 0.6, dot(p, p));
  const noise = interleavedGradientNoise(screenCoordinate.xy).sub(0.5).div(255);
  return picture.mul(float(1).sub(corner.mul(0.1))).add(noise);
}) as unknown as (picture: Node<'vec3'>) => Node<'vec3'>;
