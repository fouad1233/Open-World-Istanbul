import type { LatLon, ModelBuilderApi } from '@contracts';

/** Metres east and south of `lat, lon` as seen from the landmark's origin; only for landmarks with `headingDeg` 0. */
export function offset(origin: LatLon, lat: number, lon: number): { x: number; z: number } {
  return { x: (lon - origin[1]) * 83_940, z: -(lat - origin[0]) * 111_320 };
}

/** Draws `fn` at a map position, turned so that its own −Z looks to `headingDeg`. */
export function place(b: ModelBuilderApi, origin: LatLon, lat: number, lon: number, headingDeg: number, fn: (b: ModelBuilderApi) => void): void {
  b.at({ ...offset(origin, lat, lon), ry: (-headingDeg * Math.PI) / 180 }, fn);
}
