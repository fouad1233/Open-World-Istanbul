import { Color, Vector3, Vector4 } from 'three/webgpu';
import { uniform } from 'three/tsl';

/**
 * Uniforms shared by every material in the game. The environment module writes them once per frame;
 * materials only read them, so day, night, rain and snow reach the whole city at once.
 */
export const globals = {
  time: uniform(0),
  /** 0 = day, 1 = night. */
  night: uniform(0),
  /** 0 = dry, 1 = soaked. */
  wetness: uniform(0),
  /** 0 = none, 1 = everything white. */
  snow: uniform(0),
  sunDirection: uniform(new Vector3(0.4, 0.8, 0.3)),
  sunColor: uniform(new Color('#fff2dc')),
  /** xz = direction * speed in m/s, w = gustiness. */
  wind: uniform(new Vector4(1, 0, 0.5, 0.3)),
};
