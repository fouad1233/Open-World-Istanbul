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

  private choose(a: Surroundings): Map<string, () => Source> {
    const out = new Map<string, () => Source>();
    if (a.own) return out;
    const cars: Array<{ v: Vehicle; station: string; d: number }> = [];
    for (const v of a.vehicles) {
      if (!v.engineOn || !hasRadio(v)) continue;
      const d = Math.hypot(v.position.x - a.ear.x, v.position.z - a.ear.z);
      // A sounding car keeps its place a little beyond the limit, so it does not flicker.
      if (d > CAR_RANGE * (this.sources.has(`car${v.id}`) ? 1.2 : 1)) continue;
      const known = a.memory(v.id);
      if (known === undefined && !playsLoud(v.id)) continue;
      const station = known === undefined ? defaultStation(v.id, a.stations) : known;
      if (station) cars.push({ v, station, d });
    }
    const nearest = cars.sort((x, y) => x.d - y.d)[0];
    if (nearest) {
      const { v, station } = nearest;
      out.set(`car${v.id}`, () => ({ vehicle: v, speaker: this.speakers.play(this.speakers.affordable(station), v.position, 'car') }));
    }
    else {
      const shop = a.pois(a.ear.x, a.ear.z, SHOP_RANGE, SHOP_TYPES).filter((p) => shopPlays(p.id, a.hour))
        .sort((p, q) => Math.hypot(p.x - a.ear.x, p.z - a.ear.z) - Math.hypot(q.x - a.ear.x, q.z - a.ear.z))[0];
      const station = shop && (defaultStation(shop.id, a.stations) ?? a.stations[0]!);
      if (shop && station) out.set(`shop${shop.id}`, () => ({ speaker: this.speakers.play(this.speakers.affordable(station), { x: shop.x, y: a.ground(shop.x, shop.z) + DOOR, z: shop.z }, 'shop') }));
    }
    return out;
  }
}
