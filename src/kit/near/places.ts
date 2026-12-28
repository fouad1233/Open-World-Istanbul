/** Where the copies stand: distances and matrices. No scene, no services. */

/** `up`: unit vector out of a floor that climbs; straight up when absent. */
export interface NearSpot { kind: string; x: number; y: number; z: number; ry: number; up?: readonly [number, number, number] }

/** A piece of street or wall in the frame of the landmark. */
export interface NearPiece {
  x0: number;
  z0: number;
  x1: number;
  z1: number;
  /** Height of the floor in the middle. */
  y: number;
  /** Asked every time somebody comes near. */
  spots(): readonly NearSpot[];
  /** False where a wall hides the things from a camera at (x, z). */
  seen?(x: number, z: number): boolean;
}

/** Metres from (x, y, z) to the line of the piece; the first 4 m of height are free. */
export function distanceTo(p: NearPiece, x: number, y: number, z: number): number {
  const dx = p.x1 - p.x0, dz = p.z1 - p.z0, t = Math.max(0, Math.min(1, ((x - p.x0) * dx + (z - p.z0) * dz) / (dx * dx + dz * dz || 1)));
  return Math.hypot(x - p.x0 - dx * t, z - p.z0 - dz * t, Math.max(0, Math.abs(y - p.y) - 4));
}

/** Column-major matrices: turned about y, leaned with the floor, moved to the spot. */
export function placements(spots: readonly NearSpot[]): Float32Array {
  const m = new Float32Array(spots.length * 16);
  spots.forEach(({ x, y, z, ry, up: [a, b, c] = [0, 1, 0] }, i) => {
    const cos = Math.cos(ry), sin = Math.sin(ry), k = 1 / (1 + b);
    // The shortest turn from (0, 1, 0) to `up`, applied to a level axis (p, 0, q).
    const lean = (p: number, q: number): [number, number, number] => [p - a * k * (a * p + c * q), -(a * p + c * q), q - c * k * (a * p + c * q)];
    m.set([...lean(cos, -sin), 0, a, b, c, 0, ...lean(sin, cos), 0, x, y, z, 1], i * 16);
  });
  return m;
}
