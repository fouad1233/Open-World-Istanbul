/**
 * Surface current of the Bosphorus. Water runs from the Black Sea in the north to the Marmara in the south; as
 * potential flow through the real coastline it speeds up in the narrows, clings to the inside of the bends and
 * leaves the Golden Horn and the harbours still, without a single number per place.
 */
export interface CurrentField {
  /** Metres per second towards +x and +z. */
  u: Float32Array;
  v: Float32Array;
  /** Stream function, 0..1 across the strait: constant along the path of the water. */
  stream: Float32Array;
}

/** Cubic metres per second per metre of depth. The real mean is about 1.2 m/s at 1200 m of width. */
const TRANSPORT = 1500;
const FASTEST = 3;

/** Red-black over-relaxation. Free cells and their open neighbours are listed once: most of the map is land. */
function relax(p: Float32Array, sea: Uint8Array, fixed: Uint8Array, w: number, h: number, rounds: number): void {
  const lists = [0, 1].map((colour) => {
    // Six numbers per cell: itself, up to four open neighbours (unused ones point to a cell that stays 0), their count.
    const list: number[] = [];
    for (let j = 0; j < h; j++) for (let i = (j + colour) & 1; i < w; i += 2) {
      const k = j * w + i;
      if (!sea[k] || fixed[k]) continue;
      const open = [i > 0 ? k - 1 : -1, i < w - 1 ? k + 1 : -1, j > 0 ? k - w : -1, j < h - 1 ? k + w : -1].filter((n) => n >= 0 && sea[n]);
      if (open.length) list.push(k, open[0]!, open[1] ?? w * h, open[2] ?? w * h, open[3] ?? w * h, open.length);
    }
    return Int32Array.from(list);
  });
  const omega = 1.93, q = new Float32Array(w * h + 1);
  q.set(p);
  for (let round = 0; round < rounds; round++) for (const list of lists) {
    for (let c = 0; c < list.length; c += 6) {
      const k = list[c]!, old = q[k]!;
      q[k] = old + omega * ((q[list[c + 1]!]! + q[list[c + 2]!]! + q[list[c + 3]!]! + q[list[c + 4]!]!) / list[c + 5]! - old);
    }
  }
  p.set(q.subarray(0, w * h));
}

/** Halves a sea mask; a coarse cell is sea when any of its four cells is, so narrow channels stay open. */
function halve(sea: Uint8Array, w: number, h: number): { sea: Uint8Array; w: number; h: number } {
  const cw = Math.ceil(w / 2), ch = Math.ceil(h / 2), out = new Uint8Array(cw * ch);
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) if (sea[j * w + i]) out[(j >> 1) * cw + (i >> 1)] = 1;
  return { sea: out, w: cw, h: ch };
}

/** Potential: 1 where the sea touches the north edge, 0 at the west and south edges, no flow through land. */
function potential(sea: Uint8Array, w: number, h: number): Float32Array {
  const p = new Float32Array(w * h);
  if (Math.min(w, h) > 48) {
    const c = halve(sea, w, h), q = potential(c.sea, c.w, c.h);
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) p[j * w + i] = q[(j >> 1) * c.w + (i >> 1)]!;
  }
  const fixed = new Uint8Array(w * h);
  for (let j = 0; j < h; j++) if (sea[j * w]) { fixed[j * w] = 1; p[j * w] = 0; }
  for (let i = 0; i < w; i++) {
    const south = (h - 1) * w + i;
    if (sea[south]) { fixed[south] = 1; p[south] = 0; }
    if (sea[i]) { fixed[i] = 1; p[i] = 1; }
  }
  relax(p, sea, fixed, w, h, Math.min(w, h) > 48 ? 260 : 600);
  return p;
}

export function solveCurrent(sea: Uint8Array, w: number, h: number, cell: number): CurrentField {
  const p = potential(sea, w, h);
  const u = new Float32Array(w * h), v = new Float32Array(w * h), stream = new Float32Array(w * h);
  // Flow through the face between a cell and its east or south neighbour.
  const east = (k: number, i: number): number => (i < w - 1 && sea[k] && sea[k + 1] ? p[k]! - p[k + 1]! : 0);
  const south = (k: number, j: number): number => (j < h - 1 && sea[k] && sea[k + w] ? p[k]! - p[k + w]! : 0);
  let total = 0;
  for (let i = 0; i < w; i++) total += south(i, 0);
  if (total <= 1e-9) return { u, v, stream };
  const scale = TRANSPORT / total / cell;
  // Down the west edge first, then along every row: no water is lost on the way, so the path does not matter.
  let edge = 0;
  for (let j = 0; j < h; j++) {
    let s = edge;
    for (let i = 0; i < w; i++) {
      const k = j * w + i;
      const above = j ? south(k - w, j - 1) : south(k, 0), below = j < h - 1 ? south(k, j) : above;
      const down = (above + below) / 2;
      stream[k] = (s + down / 2) / total;
      s += down;
      let x = (east(k, i) + (i ? east(k - 1, i - 1) : 0)) / 2 * scale, z = down * scale;
      const speed = Math.hypot(x, z);
      if (speed > FASTEST) {
        x *= FASTEST / speed;
        z *= FASTEST / speed;
      }
      u[k] = x;
      v[k] = z;
    }
    // What leaves through the west edge below this row.
    edge -= j < h - 1 ? (east(j * w, 0) + east((j + 1) * w, 0)) / 2 : 0;
  }
  return { u, v, stream };
}
