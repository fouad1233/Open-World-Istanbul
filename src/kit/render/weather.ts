import type { Node } from 'three/webgpu';
import { mix, normalWorldGeometry, smoothstep, vec3 } from 'three/tsl';
import { globals } from './globals.ts';
import { blotches } from './noise.ts';

export interface Weathered {
  color: Node<'vec3'>;
  roughness: Node<'float'>;
  metalness: Node<'float'>;
  /** Tangent-space normal, already scaled by the bump strength. */
  normal: Node<'vec3'>;
}

export interface WeatherOptions {
  /** 0..1 relief of the surface: water fills the low parts, snow lies on them first. */
  height: Node<'float'>;
  /** 0..1 how open the place is to the sky; the baked vertex occlusion is a good stand-in. */
  open: Node<'float'>;
}

/**
 * Rain and snow on any opaque surface: porous materials darken, level ground collects puddles, snow settles on what
 * faces upwards. Custom shaders (roads, terrain) call it with their own colour so the whole city gets wet alike.
 * `snow` in the result is 0..1 cover, to hide glow and markings below it.
 */
export function weather(s: Weathered, { height, open }: WeatherOptions): Weathered & { snow: Node<'float'> } {
  const up = normalWorldGeometry.y;
  const sky = smoothstep(0.3, 0.75, open);
  const wet = globals.wetness.mul(sky);

  // Metal and glazed surfaces do not darken.
  const porous = smoothstep(0.35, 0.72, s.roughness).mul(s.metalness.oneMinus());
  // A soaked street stands under water for about a third; the rest is only dark and shiny.
  const puddleNoise = blotches(3.1).mul(0.66).add(blotches(0.9, 2).mul(0.26)).add(height.mul(0.14));
  const level = smoothstep(0.985, 0.998, up).mul(sky);
  // Damp: walls soak less than the ground. A street dries from its high places; the hollows stay dark, and what still stands there shines last.
  const hollows = smoothstep(puddleNoise.mul(0.85).sub(0.06), puddleNoise.mul(0.85).add(0.16), wet);
  const damp = mix(wet, wet.sqrt().mul(hollows), level).mul(up.clamp().mul(0.5).add(0.5));
  const depth = wet.mul(0.42).add(wet.mul(12).min(1).mul(0.05)).sub(puddleNoise);
  const puddle = smoothstep(0, 0.17, depth).mul(level);
  // The ground around a puddle dries last: a dark seam before the mirror begins.
  const shore = smoothstep(-0.12, 0, depth).mul(puddle.oneMinus()).mul(level).mul(wet);
  const soaked = s.color.mul(mix(1, 0.4, damp.max(shore).mul(porous))).mul(mix(1, 0.72, puddle.mul(porous)));
  const smooth = mix(s.roughness, s.roughness.mul(0.5), damp);

  const settle = smoothstep(0.35, 0.8, up).mul(globals.snow).mul(sky);
  const snowNoise = height.mul(0.35).add(blotches(2.3, 5).mul(0.45));
  const snow = smoothstep(0.02, 0.28, settle.mul(1.25).sub(snowNoise.mul(settle.oneMinus()).mul(0.9)));

  // Drifts: what is under the snow still shows as soft shades.
  const drift = blotches(1.7, 9).mul(0.1).add(height.mul(0.06)).add(0.88);

  return {
    color: mix(soaked, vec3(0.86, 0.89, 0.94).mul(drift), snow) as Node<'vec3'>,
    roughness: mix(mix(smooth, 0.045, puddle), 0.8, snow) as Node<'float'>,
    metalness: s.metalness.mul(snow.oneMinus()) as Node<'float'>,
    normal: mix(s.normal, vec3(0, 0, 1), puddle.max(snow.mul(0.6))) as Node<'vec3'>,
    snow: snow as Node<'float'>,
  };
}
