/**
 * Looks around a few times per second and switches on the nearest radio of a loud car or a shop. One at a time, and none while the player
 * sits in a vehicle: two songs at once are not twice the city, they are a noise in which neither is understood.
 */
import type { PoiRecord, Point3, Vehicle } from '@contracts';
import type { RadioSpeaker } from '@contracts/ext/radio.ts';
import { defaultStation, hasRadio, playsLoud, SHOP_TYPES, shopPlays } from './choice.ts';
import type { Speakers } from './speakers.ts';

const CAR_RANGE = 45;
const SHOP_RANGE = 22;
/** A radio that plays is kept until it is this much further away than its range. */
const STAY = 1.3;
/** Shop doors are at chest height. */
const DOOR = 1.6;

export interface Surroundings {
  ear: Point3;
  /** The player's own vehicle; its radio is the receiver. */
  own: Vehicle | null;
  vehicles: Iterable<Vehicle>;
  pois(x: number, z: number, radius: number, types: readonly string[]): readonly PoiRecord[];
  ground(x: number, z: number): number;
  hour: number;
  indoors: boolean;
  stations: readonly string[];
  /** Station of a vehicle the player has used before. */
  memory(vehicle: number): string | null | undefined;
}

interface Source {
  speaker: RadioSpeaker;
  vehicle?: Vehicle;
}

export class Street {
  private readonly sources = new Map<string, Source>();
  private readonly speakers: Speakers;
  private wait = 0;

  constructor(speakers: Speakers) {
    this.speakers = speakers;
  }

  get count(): number {
    return this.sources.size;
  }

  update(dt: number, look: () => Surroundings | null): void {
    for (const s of this.sources.values()) if (s.vehicle) s.speaker.setPosition(s.vehicle.position);
    this.wait -= dt;
    if (this.wait > 0) return;
    this.wait = 0.4;
    const around = look();
    const wanted = around && !around.indoors && around.stations.length ? this.choose(around) : new Map<string, () => Source>();
    for (const [key, s] of this.sources) {
      if (wanted.has(key)) continue;
      s.speaker.stop();
      this.sources.delete(key);
    }
    for (const [key, make] of wanted) if (!this.sources.has(key)) this.sources.set(key, make());
  }

  clear(): void {
    for (const s of this.sources.values()) s.speaker.stop();
    this.sources.clear();
  }

  /** The radio that plays goes on as long as it is in reach: whoever walks along a row of shops must not get a new song at every door. */
  private choose(a: Surroundings): Map<string, () => Source> {
    if (a.own) return new Map();
    const found: Array<{ key: string; d: number; make(): Source }> = [], add = (key: string, d: number, range: number, make: () => Source): void => {
      if (d < range * (this.sources.has(key) ? STAY : 1)) found.push({ key, d, make });
    };
    for (const v of a.vehicles) {
      if (!v.engineOn || !hasRadio(v)) continue;
      const known = a.memory(v.id);
      if (known === undefined && !playsLoud(v.id)) continue;
      const station = known === undefined ? defaultStation(v.id, a.stations) : known;
      if (!station) continue;
      add(`car${v.id}`, Math.hypot(v.position.x - a.ear.x, v.position.z - a.ear.z), CAR_RANGE, () => ({ vehicle: v, speaker: this.speakers.play(this.speakers.affordable(station), v.position, 'car') }));
    }
    for (const p of a.pois(a.ear.x, a.ear.z, SHOP_RANGE * STAY, SHOP_TYPES)) {
      if (!shopPlays(p.id, a.hour)) continue;
      const station = defaultStation(p.id, a.stations) ?? a.stations[0]!;
      add(`shop${p.id}`, Math.hypot(p.x - a.ear.x, p.z - a.ear.z), SHOP_RANGE, () => ({ speaker: this.speakers.play(this.speakers.affordable(station), { x: p.x, y: a.ground(p.x, p.z) + DOOR, z: p.z }, 'shop') }));
    }
    const best = found.find((f) => this.sources.has(f.key)) ?? found.sort((x, y) => x.d - y.d)[0];
    return new Map(best ? [[best.key, best.make]] : []);
  }
}
