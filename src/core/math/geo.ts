import type { LatLon, TileKey, WorldPack } from '@contracts';

/** Flat local frame: x = east, z = south. Under 0.1 % distortion over the whole city. */
export class GeoFrame {
  readonly pack: Pick<WorldPack, 'origin' | 'metresPerDegree' | 'tileSize'>;

  constructor(pack: Pick<WorldPack, 'origin' | 'metresPerDegree' | 'tileSize'>) {
    this.pack = pack;
  }

  toLocal([lat, lon]: LatLon): { x: number; z: number } {
    const { origin, metresPerDegree } = this.pack;
    return { x: (lon - origin[1]) * metresPerDegree.lon, z: (origin[0] - lat) * metresPerDegree.lat };
  }

  toLatLon(x: number, z: number): LatLon {
    const { origin, metresPerDegree } = this.pack;
    return [origin[0] - z / metresPerDegree.lat, origin[1] + x / metresPerDegree.lon];
  }

  tileOf(x: number, z: number): { tx: number; tz: number } {
    return { tx: Math.floor(x / this.pack.tileSize), tz: Math.floor(z / this.pack.tileSize) };
  }

  keyOf(x: number, z: number): TileKey {
    return tileKey(Math.floor(x / this.pack.tileSize), Math.floor(z / this.pack.tileSize));
  }
}

export function tileKey(tx: number, tz: number): TileKey {
  return `${tx}_${tz}`;
}

export function parseTileKey(key: TileKey): { tx: number; tz: number } {
  const [tx, tz] = key.split('_');
  return { tx: Number(tx), tz: Number(tz) };
}

/** Compass degrees (0 = north, clockwise) to `rotation.y` (0 = -Z, counter-clockwise). */
export function headingToYaw(headingDeg: number): number {
  return (-headingDeg * Math.PI) / 180;
}

export function yawToHeading(yaw: number): number {
  return ((((-yaw * 180) / Math.PI) % 360) + 360) % 360;
}

/** Unit vector an object with this yaw looks along. */
export function yawToDirection(yaw: number): { x: number; z: number } {
  return { x: -Math.sin(yaw), z: -Math.cos(yaw) };
}

/** Yaw that looks along (dx, dz). */
export function directionToYaw(dx: number, dz: number): number {
  return Math.atan2(-dx, -dz);
}
