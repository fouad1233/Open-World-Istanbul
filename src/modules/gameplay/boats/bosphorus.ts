import type { LatLon, Point3 } from '@contracts';
import type { CurrentService } from '@contracts/ext/boats.ts';
import { clamp, inverseLerp, lerp, smoothstep } from '@core/math/index.ts';

interface Station {
  at: LatLon;
  /** Metres from the middle to the shore. */
  half: number;
  /** Metres per second at the fastest place of the cross-section. */
  speed: number;
  /** Where that place is: -1 = European shore, 1 = Asian shore. */
  lean: number;
}

/** Middle of the strait from the north, with the usual surface current of a day without wind. */
const STATIONS: readonly Station[] = [
  { at: [41.15, 29.069], half: 1100, speed: 0.5, lean: 0 },
  { at: [41.1355, 29.0745], half: 1150, speed: 0.6, lean: -0.2 },
  { at: [41.1195, 29.0805], half: 720, speed: 1.0, lean: -0.3 },
  { at: [41.1045, 29.0635], half: 560, speed: 1.2, lean: 0.2 },
  // Second bridge and the narrowest place, 700 m between the two fortresses.
  { at: [41.0912, 29.0617], half: 420, speed: 1.7, lean: 0.2 },
  { at: [41.0838, 29.0612], half: 350, speed: 2.1, lean: -0.2 },
  // Kandilli point: the "devil's current" along the Asian side.
  { at: [41.0755, 29.0525], half: 470, speed: 2.1, lean: 0.6 },
  // Akıntıburnu, "current point", throws the stream against the quay of Arnavutköy.
  { at: [41.067, 29.0505], half: 500, speed: 2.0, lean: -0.6 },
  { at: [41.059, 29.0445], half: 620, speed: 1.3, lean: 0.1 },
  { at: [41.0453, 29.0345], half: 500, speed: 1.5, lean: 0.1 },
  { at: [41.037, 29.017], half: 740, speed: 1.2, lean: 0.2 },
  { at: [41.0255, 28.9985], half: 800, speed: 1.1, lean: 0 },
  { at: [41.013, 28.9975], half: 900, speed: 1.1, lean: -0.3 },
  { at: [40.995, 28.996], half: 1900, speed: 0.6, lean: 0 },
  { at: [40.96, 28.985], half: 5000, speed: 0.25, lean: 0 },
  { at: [40.9, 28.97], half: 10000, speed: 0.1, lean: 0 },
];
/** Points per stretch of the smoothed middle line. */
const STEPS = 10;

/** Surface current of the Bosphorus as a small vector field: a middle line with width, speed and side of the stream. */
export class BosphorusCurrent implements CurrentService {
  readonly #x: Float64Array;
  readonly #z: Float64Array;
  readonly #half: Float64Array;
  readonly #speed: Float64Array;
  readonly #lean: Float64Array;
  readonly #wind: () => Readonly<Point3>;

  constructor(toLocal: (at: LatLon) => { x: number; z: number }, wind: () => Readonly<Point3>) {
    this.#wind = wind;
    const places = STATIONS.map((s) => toLocal(s.at)), n = (STATIONS.length - 1) * STEPS + 1;
    [this.#x, this.#z, this.#half, this.#speed, this.#lean] = [0, 0, 0, 0, 0].map(() => new Float64Array(n)) as [Float64Array, Float64Array, Float64Array, Float64Array, Float64Array];
    for (let k = 0; k < n; k++) {
      const i = Math.min(Math.floor(k / STEPS), STATIONS.length - 2), t = (k - i * STEPS) / STEPS;
      const at = (j: number) => places[clamp(j, 0, places.length - 1)]!, a = STATIONS[i]!, b = STATIONS[i + 1]!;
      this.#x[k] = spline(at(i - 1).x, at(i).x, at(i + 1).x, at(i + 2).x, t);
      this.#z[k] = spline(at(i - 1).z, at(i).z, at(i + 1).z, at(i + 2).z, t);
      this.#half[k] = lerp(a.half, b.half, t);
      this.#speed[k] = lerp(a.speed, b.speed, t);
      this.#lean[k] = lerp(a.lean, b.lean, t);
    }
  }

  at(x: number, z: number, out: Point3 = { x: 0, y: 0, z: 0 }): Point3 {
    out.x = out.y = out.z = 0;
    const X = this.#x, Z = this.#z;
    let best = Infinity, at = 0, part = 0;
    for (let i = 0; i < X.length - 1; i++) {
      const dx = X[i + 1]! - X[i]!, dz = Z[i + 1]! - Z[i]!;
      const t = clamp(((x - X[i]!) * dx + (z - Z[i]!) * dz) / (dx * dx + dz * dz), 0, 1);
      const d = (x - X[i]! - dx * t) ** 2 + (z - Z[i]! - dz * t) ** 2;
      if (d < best) [best, at, part] = [d, i, t];
    }
    const half = lerp(this.#half[at]!, this.#half[at + 1]!, part), distance = Math.sqrt(best);
    if (distance > 1.5 * half) return out;

    // Direction turns evenly from one stretch to the next.
    const last = X.length - 2, near = part < 0.5 ? Math.max(0, at - 1) : Math.min(last, at + 1), mix = Math.abs(part - 0.5);
    const dir = (i: number, v: Float64Array) => (v[i + 1]! - v[i]!) / Math.hypot(X[i + 1]! - X[i]!, Z[i + 1]! - Z[i]!);
    const dx = lerp(dir(at, X), dir(near, X), mix), dz = lerp(dir(at, Z), dir(near, Z), mix);

    // The stream runs south, so its left hand is the Asian side.
    const side = (dx * (z - lerp(Z[at]!, Z[at + 1]!, part)) - dz * (x - lerp(X[at]!, X[at + 1]!, part))) > 0 ? -1 : 1;
    const n = (side * distance) / half, lean = lerp(this.#lean[at]!, this.#lean[at + 1]!, part);
    const stream = Math.exp(-(((n - 0.8 * lean) / 0.7) ** 2)) * (1 - smoothstep(1, 1.3, Math.abs(n)));
    // Behind the points the water runs back along the shore; anglers and rowers know it.
    const back = 0.22 * smoothstep(0.7, 0.95, n * -Math.sign(lean)) * inverseLerp(1.4, 1, Math.abs(n)) * Math.min(1, 3 * Math.abs(lean));
    const speed = lerp(this.#speed[at]!, this.#speed[at + 1]!, part) * (stream * this.#windFactor() - back);
    const l = Math.hypot(dx, dz) || 1;
    out.x = (dx / l) * speed;
    out.z = (dz / l) * speed;
    return out;
  }

  /** Poyraz from the north drives the stream, a strong lodos from the south stops it and turns it round. */
  #windFactor(): number {
    const north = -this.#wind().z;
    return north > 6 ? Math.max(-0.35, 1 - (north - 6) / 10) : 1 + clamp(-north, 0, 15) * 0.02;
  }
}

/** Catmull-Rom. */
function spline(a: number, b: number, c: number, d: number, t: number): number {
  return b + 0.5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a)));
}
