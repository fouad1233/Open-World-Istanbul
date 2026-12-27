const RINGS = 24, starts = new Uint32Array(RINGS + 1);
let spare = new Float32Array(1024 * 4), ring = new Uint8Array(1024);

/**
 * Sorts the first `n` plants of a list (x, y, z, code) by their distance from (x, z), in rings of `end` / 24 metres: what the near ones hide costs
 * the graphics card nothing. Every plant stays in the list exactly once.
 */
export function nearFirst(list: Float32Array, n: number, x: number, z: number, end: number): void {
  if (n > ring.length) {
    spare = new Float32Array(n * 4);
    ring = new Uint8Array(n);
  }
  starts.fill(0);
  for (let i = 0; i < n; i++) {
    // Stored first and then read: only the array makes a whole number of it.
    ring[i] = Math.min(RINGS - 1, (Math.hypot(list[i * 4]! - x, list[i * 4 + 2]! - z) / end) * RINGS);
    starts[ring[i]! + 1]!++;
  }
  for (let r = 0; r < RINGS; r++) starts[r + 1]! += starts[r]!;
  spare.set(list.subarray(0, n * 4));
  for (let i = 0; i < n; i++) {
    const to = starts[ring[i]!]!++ * 4;
    for (let k = 0; k < 4; k++) list[to + k] = spare[i * 4 + k]!;
  }
}
