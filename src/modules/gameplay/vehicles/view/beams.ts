import type { LightHandle, LightService, Point3 } from '@contracts';
import type { LampSpot } from '@contracts/ext/vehicles.ts';
import { HEAD, LEFT, REVERSE, RIGHT, SIREN_A, SIREN_B, TAIL } from '../lamps.ts';
import { LAMP_KINDS } from '../model-parts.ts';
import { turn, type Quat } from '../quat.ts';

/** Candela, metres and cone of each kind of lamp at full power. Less than real ones: the open eye of the night would only see white. */
const BEAM: Record<number, { color: string; intensity: number; range: number; angle?: number }> = {
  [HEAD]: { color: '#fff0d8', intensity: 210, range: 62, angle: 0.62 },
  [TAIL]: { color: '#ff2414', intensity: 7, range: 7, angle: 1.35 },
  [LEFT]: { color: '#ff8a1c', intensity: 9, range: 6 },
  [RIGHT]: { color: '#ff8a1c', intensity: 9, range: 6 },
  [REVERSE]: { color: '#f4f6ff', intensity: 13, range: 10, angle: 1.2 },
  [SIREN_A]: { color: '#2a63ff', intensity: 260, range: 26 },
  [SIREN_B]: { color: '#ff2a18', intensity: 260, range: 26 },
};
/** Share of the light on the road that is left by day: the sun is a thousand times stronger, the lamp itself still shines. */
const BY_DAY = 0.01;
/** Headlights point this far below the horizon (radians, as a slope). */
const DIP = 0.055, HIGH_DIP = 0.012;

interface Beam {
  spot: LampSpot;
  kind: number;
  light: LightHandle | null;
}

/** The lamps of one vehicle in the `lights` service: halo in the dark, and light on the road for the nearest ones. */
export class Beams {
  readonly #service: LightService;
  readonly #beams: Beam[];
  readonly #p: Point3 = { x: 0, y: 0, z: 0 };
  #nudge = 1e-3;

  constructor(service: LightService, spots: readonly LampSpot[]) {
    this.#service = service;
    this.#beams = spots.map((spot) => ({ spot, kind: LAMP_KINDS.indexOf(spot.kind), light: null }));
  }

  /** `power` per kind as written by `shine`; `night` 0..1; `moved` = the vehicle is somewhere else than last time. */
  update(at: Readonly<Point3>, q: Quat, power: Float32Array, high: boolean, night: number, moved: boolean): void {
    const p = this.#p, share = BY_DAY + (1 - BY_DAY) * Math.round(night * 8) / 8;
    for (const b of this.#beams) {
      const on = power[b.kind]!, full = BEAM[b.kind]!;
      // The daytime strip is no headlight.
      const intensity = b.kind === HEAD && on < 0.5 ? 0 : full.intensity * on * share;
      if (!b.light && intensity === 0) continue;
      const changed = b.light !== null && b.light.intensity !== intensity;
      if (b.light && !moved && !changed) continue;
      const { position: s, facing } = b.spot, out = facing * 0.12;
      turn(q, s[0], s[1], s[2] + out, p);
      const [x, y, z] = [at.x + p.x, at.y + p.y, at.z + p.z];
      if (!b.light) {
        turn(q, 0, b.kind === HEAD ? -DIP : 0, facing, p);
        b.light = this.#service.add({ position: [x, y, z], color: full.color, intensity, range: full.range, when: 'always', ...(full.angle ? { direction: [p.x, p.y, p.z], angle: full.angle } : {}) });
        continue;
      }
      b.light.intensity = intensity;
      b.light.range = high && b.kind === HEAD ? full.range * 1.5 : full.range;
      // The halo is only drawn anew for lamps that move; a blinking lamp has to tremble a little.
      if (changed) this.#nudge = -this.#nudge;
      b.light.position.set(x, y + this.#nudge, z);
      if (!b.light.direction) continue;
      turn(q, 0, b.kind === HEAD ? -(high ? HIGH_DIP : DIP) : 0, facing, p);
      b.light.direction.set(p.x, p.y, p.z).normalize();
    }
  }

  dispose(): void {
    for (const b of this.#beams) {
      b.light?.remove();
      b.light = null;
    }
  }
}
