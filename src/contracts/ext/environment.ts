/** What the environment module offers beyond the basic service: night objects, shader functions, thunder. */
import type { Node } from 'three/webgpu';
import type { Point3, Vec3 } from '../common.ts';
import type { WeatherId } from '../render.ts';

declare module '../render.ts' {
  interface EnvironmentService {
    /**
     * `true` (default): the weather changes by itself. `setWeather` keeps its choice for half a game day, then the cycle
     * goes on from there. Set it to `false` to freeze the weather for a mission.
     */
    autoWeather?: boolean;
    /** Unit vector towards the moon, and its lit share 0..1. */
    readonly moonDirection?: Readonly<Point3>;
    readonly moonPhase?: number;
    /** Calendar date in Istanbul: the length of the day and the height of the sun depend on it. */
    readonly date?: { year: number; month: number; day: number };
    setDate?(year: number, month: number, day: number): void;
    /** Metres of clear view: about 40000 on a clear day, 150 in fog. */
    readonly visibility?: number;
    /** 0..1 strength of what falls from the sky right now. */
    readonly rain?: number;
    readonly snowfall?: number;
    /** Weather the cycle has planned next, and the hours until it starts (for a forecast on phone or radio). */
    readonly forecast?: { weather: WeatherId; hours: number };
    /** TSL: colour of the sky towards a world direction, with clouds, without the sun disc. For mirrors and water. */
    skyColor?(direction: Node<'vec3'>): Node<'vec3'>;
    /** TSL: share of light 0..1 that crosses the air between the camera and a world position. For additive glows. */
    airTransmittance?(worldPosition: Node<'vec3'>): Node<'vec3'>;
  }
}

declare module '../events.ts' {
  interface GameEventMap {
    /** The clock, the date or the weather has jumped: from this picture on the light is another one. Whatever is collected over several pictures starts anew. */
    'env:jump': { timeOfDay: number; weather: WeatherId };
    /** The flash is visible now; `thunderIn` seconds later the sound arrives and `env:thunder` follows. */
    'env:lightning': { position: Vec3; distance: number; thunderIn: number };
    /** 0..1: 1 = overhead crack, 0.1 = far rumble. */
    'env:thunder': { position: Vec3; distance: number; strength: number };
  }
}

declare module '../jobs.ts' {
  interface JobMap {
    /** Tiling noise volume of the clouds, RGBA bytes, `size`³ texels. */
    'environment/cloud-noise': { in: { size: number }; out: Uint8Array<ArrayBuffer> };
  }
}
