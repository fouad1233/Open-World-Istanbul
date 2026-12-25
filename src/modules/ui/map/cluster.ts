export interface Spot { x: number; z: number; group: string }
export interface Cluster<T> { x: number; z: number; items: T[] }

/**
 * Joins spots of one group that would overlap on the screen. The cells hang on the world and grow in steps of two,
 * so nothing jumps while the map is moved.
 */
export function cluster<T extends Spot>(spots: Iterable<T>, metresPerPixel: number, pixels: number): Cluster<T>[] {
  const cell = 2 ** Math.ceil(Math.log2(metresPerPixel * pixels)), cells = new Map<string, Cluster<T>>();
  for (const s of spots) {
    const key = `${s.group}/${Math.floor(s.x / cell)}/${Math.floor(s.z / cell)}`, c = cells.get(key);
    if (c) c.items.push(s);
    else cells.set(key, { x: s.x, z: s.z, items: [s] });
  }
  for (const c of cells.values()) if (c.items.length > 1) {
    c.x = c.items.reduce((sum, i) => sum + i.x, 0) / c.items.length;
    c.z = c.items.reduce((sum, i) => sum + i.z, 0) / c.items.length;
  }
  return [...cells.values()];
}
