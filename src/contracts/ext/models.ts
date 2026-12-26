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
     * Makes everything `instantiate(key, ...)` needs in small pieces, one per turn of the main queue: painting the texts of its signs takes several
     * milliseconds each. The answer gives it back; call it once the instance is there.
     */
    prepare?(key: string, data: ModelData): Promise<Unsubscribe>;
    /** With one paint colour per copy: a street full of parked cars of one type in one set of draw calls. */
    instanced(key: string, data: ModelData | (() => ModelData), matrices: Float32Array, opts?: { colors?: readonly string[] }): { root: Group; dispose: Unsubscribe };
  }
}
