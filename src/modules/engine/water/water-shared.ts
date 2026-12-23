import { Vector2, Vector4, type Node } from 'three/webgpu';
import { uniform } from 'three/tsl';
import { clamp } from '@core/math/index.ts';
import type { Horizon } from './horizon.ts';
import type { Ripples } from './ripples.ts';
import type { SeaMap } from './sea-map.ts';
import type { ShoreWindow } from './shore-window.ts';
import type { WaveBank } from './wave-bank.ts';
import type { WaveNodes } from './wave-nodes.ts';

/** The local origin jumps in steps of this many metres and stays close to the camera. */
export const ORIGIN_STEP = 1024;

/** Small numbers of the current moment. Positions are relative to the local origin. */
export class WaterUniforms {
  /** The local origin in world metres. */
  readonly origin = uniform(new Vector2());
  readonly camera = uniform(new Vector2());
  readonly cameraHeight = uniform(2);
  readonly time = uniform(0);
  readonly rain = uniform(0);
  /** 0 = flat calm, 1 = gale: feeds the wash at the shore. */
  readonly storm = uniform(0.2);
  /** 0..1 share of breaking crests. */
  readonly whitecaps = uniform(0);
  /** Significant height of each wave band in open water. */
  readonly heights = uniform(new Vector4());
  readonly foamDrift = uniform(new Vector2());
  /** Metres the threads of the current have changed along their length. */
  readonly wander = uniform(0);
  /** 1 while the camera is below the surface. */
  readonly under = uniform(0);

  update(time: number, windX: number, windZ: number, rain: number, bank: WaveBank): void {
    this.origin.value.set(bank.origin.x, bank.origin.z);
    const wind = Math.hypot(windX, windZ);
    // Kept small for single precision; every two hours the wash at the shore skips a beat.
    this.time.value = time % 7200;
    this.rain.value = rain;
    this.storm.value = clamp(wind / 16, 0.05, 1);
    this.whitecaps.value = clamp((wind - 6) / 13, 0, 1);
    this.heights.value.fromArray(bank.bandHeights);
    this.wander.value = (time * 1.5 + bank.origin.x + bank.origin.z) % 5200;
    this.foamDrift.value.set((time * 0.013) % 1, (time * 0.009) % 1);
  }
}

/** Everything the sea, the wakes and the ponds have in common. */
export interface WaterShared {
  uniforms: WaterUniforms;
  waves: WaveNodes;
  ripples: Ripples;
  map: SeaMap;
  shore: ShoreWindow;
  horizon: Horizon;
  /** Sky of the environment module: colour towards a direction above the horizon. */
  sky?: (direction: Node<'vec3'>) => Node<'vec3'>;
}
