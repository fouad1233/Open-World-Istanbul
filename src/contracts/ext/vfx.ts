/** Additions of the `vfx` module: effects that belong to a place, fireworks, the sprite sheet job. */
import type { Point3 } from '../common.ts';
import type { VfxHandle } from '../render.ts';

/**
 * Effects a place owns for as long as it exists. `scale` 1 means:
 * `fountain` a jet 2 m high, `chimney` a house stove, `fireflies` a cloud 12 m wide, `sea-spray` one wave against a quay
 * every few seconds, `manhole` a steaming cover, `fire-pit` a grill or a barrel fire.
 */
export type AmbientVfxId = 'fountain' | 'chimney' | 'fireflies' | 'sea-spray' | 'manhole' | 'fire-pit';

declare module '../render.ts' {
  interface VfxService {
    ambient?(id: AmbientVfxId, position: Point3, opts?: { rate?: number; scale?: number; color?: string }): VfxHandle;
    /** A show of rockets that start around `position`. Lasts `seconds`; `colors` = for example the colours of a club. */
    fireworks?(position: Point3, opts?: { seconds?: number; colors?: readonly string[] }): void;
    /** Live particles, and milliseconds of main thread per frame. */
    readonly stats?: { particles: number; emitters: number; cpuMs: number; drawCalls: number };
  }
}

declare module '../jobs.ts' {
  interface JobMap {
    /** Paints the sprite sheet of all effects and a tiling noise. RGBA bytes. */
    'vfx/atlas': { in: { cell: number }; out: { sprites: Uint8Array<ArrayBuffer>; width: number; height: number; noise: Uint8Array<ArrayBuffer>; noiseSize: number } };
  }
}
