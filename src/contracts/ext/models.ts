/** Additions of the `models` module. */
import type { Group } from 'three/webgpu';
import type { ModelData } from '../model.ts';
import type { Unsubscribe } from '../common.ts';

declare module '../render.ts' {
  interface ModelInstance {
    /** Switches all lights that came with the model (`b.light`), for example of a parked car. Only on instances of the `models` service. */
    setLights?(on: boolean): void;
  }
  interface ModelService {
    /**
     * Makes everything `instantiate(key, ...)` needs, or `instanced(key, ...)` with `moving: false`, in small pieces, one per turn of the main queue:
     * every text on a sign and every big mesh takes several milliseconds. The answer gives it back; call it once the instance is there.
     */
    prepare?(key: string, data: ModelData, opts?: { moving?: boolean; /** In the main queue. */ priority?: number }): Promise<Unsubscribe>;
    /** With one paint colour per copy: a street full of parked cars of one type in one set of draw calls. */
    instanced(key: string, data: ModelData | (() => ModelData), matrices: Float32Array, opts?: { colors?: readonly string[] }): { root: Group; dispose: Unsubscribe };
  }
}
