/** Shared primitive types. Units: metres, seconds, radians, kilograms. */

export type Vec2 = readonly [number, number];
export type Vec3 = readonly [number, number, number];
/** WGS84 `[latitude, longitude]` in degrees. */
export type LatLon = readonly [number, number];

/** Every text a player can read exists in Turkish (default) and English. */
export interface LocalText {
  tr: string;
  en: string;
}

/** Structural 3D point. `THREE.Vector3` satisfies it. */
export interface Point3 {
  x: number;
  y: number;
  z: number;
}

export interface Disposable {
  dispose(): void;
}

/** Call to undo a registration (event listener, blip, interactable...). */
export type Unsubscribe = () => void;

export type Weighted<K extends string = string> = Partial<Record<K, number>>;
