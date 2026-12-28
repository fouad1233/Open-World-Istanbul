import type { GameContext, LocalText, Point3, RailKind, Vec3 } from '@contracts';
import type { TransitPassage, Traveller } from '@contracts/ext/boarding.ts';
import type { SpotPlace } from '@contracts/ext/spots.ts';
import type { Fleet } from '../fleet.ts';
import { text, type Platform } from '../scenery/stations.ts';
import type { Coach, Place } from '../vehicle/coach.ts';
import type { Deck } from '../vehicle/deck.ts';
import type { Train } from '../vehicle/train.ts';

/** Metres to the door from which the key counts, and metres the platform may be higher or lower than the feet. */
const REACH = 7, LEVEL = 2.2;
/** m/s at which one still steps on or off an open platform, and at which nobody asks any more. */
const STEP_OFF = 2.2, PASSING = 9;
/** Metres in front of the door, tried one after the other. */
const OUTSIDE = [0.95, 1.4, 0.75] as const;
/** The floor beside a train lies at most so much off the platform, metres. */
const EVEN = 0.3;

/** A doorway: `at` on the sill, `side` 1 = right. */
interface Gate { side: 1 | -1; at: Vec3; deck: Deck; car: number }

const WORDS: Record<RailKind, { on: LocalText; off: LocalText; name: LocalText }> = {
  'nostalgic-tram': { on: text('Tramvaya bin', 'Board the tram'), off: text('Tramvaydan in', 'Get off the tram'), name: text('Tramvay', 'The tram') },
  tram: { on: text('Tramvaya bin', 'Board the tram'), off: text('Tramvaydan in', 'Get off the tram'), name: text('Tramvay', 'The tram') },
  metro: { on: text('Metroya bin', 'Board the metro'), off: text('Metrodan in', 'Get off the metro'), name: text('Metro', 'The metro') },
  rail: { on: text('Trene bin', 'Board the train'), off: text('Trenden in', 'Get off the train'), name: text('Tren', 'The train') },
  funicular: { on: text('Finikülere bin', 'Board the funicular'), off: text('Finikülerden in', 'Get off the funicular'), name: text('Finiküler', 'The funicular') },
  'cable-car': { on: text('Teleferiğe bin', 'Board the cable car'), off: text('Teleferikten in', 'Get off the cable car'), name: text('Teleferik', 'The cable car') },
};

/** On and off through the doors: which door, may one now, and the way of the body. */
export class Gates {
  /** Is somebody of the crowd at this place? */
  taken: (t: Train, car: number, place: Place) => boolean = () => false;
  readonly #ctx: GameContext;
  readonly #fleet: Fleet;

  constructor(ctx: GameContext, fleet: Fleet) {
    this.#ctx = ctx;
    this.#fleet = fleet;
  }

  passage(who: Traveller): TransitPassage | null {
    const on = this.#fleet.deckOf(who.carrier);
    return on ? this.#off(who, on.train, on.deck) : this.#on(who);
  }

  /** Doors of the platform side; the old tram has open platforms on both sides. */
  #gates(t: Train, side: number): Gate[] {
    const half = t.vehicle.def.dimensions.width / 2;
    return t.decks.flatMap((deck, car) => {
      const { doors } = deck.coach, list: Array<{ side: 1 | -1; at: Vec3 }> = doors.length ? doors.filter((d) => !side || d.side === side).map((d) => ({ side: d.side, at: d.at })) : openings(deck.coach, half);
      return list.map((g): Gate => ({ ...g, deck, car }));
    });
  }

  #on(who: Traveller): TransitPassage | null {
    const p = who.position;
    let best: { t: Train; gate: Gate } | null = null, least = REACH;
    for (const t of this.#fleet.trains.values()) {
      if (!t.decks.length || t.run.v > PASSING) continue;
      for (const gate of this.#gates(t, this.#side(t))) {
        const at = gate.deck.toWorld(...gate.at, P), d = Math.hypot(at.x - p.x, at.z - p.z);
        if (d < least && Math.abs(at.y - p.y) < LEVEL) [best, least] = [{ t, gate }, d];
      }
    }
    if (!best) return null;
    const { t, gate } = best, { deck, side, at } = gate, open = isOpen(t), words = WORDS[t.line.info.kind], start = { ...p }, [x, y, z] = at;
    const stands = t.run.v < 0.05 && (t.run.stop >= 0 || t.run.manual), o = local(deck, p), wrong = !open && o.x * side < 0;
    const refusal = open ? (t.run.v > STEP_OFF ? this.#moving(words.name) : null)
      : !stands ? this.#moving(words.name) : wrong ? text('Kapılar öbür tarafta açılıyor.', 'The doors open on the other side.') : null;
    const place = this.#room(t, gate), floor = open ? y : (this.#fleet.platformAt(t.run, t.line)?.position[1] ?? p.y);
    const points: Array<Vec3 | null> = [null, [x + side * OUTSIDE[0], y, z], [x - side * 0.45, y, z], ...(place ? [place.position] : [])], to = this.#fleet.destination(t);
    return {
      label: words.on, detail: text(`${to.tr} yönü`, `towards ${to.en}`), into: true, distance: least, refusal, corners: points.length,
      corner: (i, out) => {
        const q = points[i];
        if (!q) return Object.assign(out, start);
        deck.toWorld(...q, out);
        // In front of the door one stands on the platform or in the street, not on the height of the floor.
        if (i === 1) out.y = open ? start.y : floor;
        out.yaw = deck.yaw + (i === points.length - 1 && place ? place.yaw : (side * Math.PI) / 2);
        return out;
      },
      keep: () => this.#fleet.hold(t) || open,
    };
  }

  #off(who: Traveller, t: Train, deck: Deck): TransitPassage {
    const open = isOpen(t), words = WORDS[t.line.info.kind], stop = this.#fleet.platformAt(t.run, t.line), start = local(deck, who.position), stands = t.run.v < 0.05 && t.run.stop >= 0;
    const next = t.line.circuit.stops[t.line.nextStop(t.run)]!.name, may = open ? t.run.v < STEP_OFF : stands;
    const out = may ? this.#way(t, deck, who.position, stop) : null;
    const refusal = !may ? text(`Durakta inersin. Sıradaki: ${next}.`, `Get off at the stop. Next: ${next}.`) : out ? null : text('Burada inecek yer yok.', 'There is no room to get off here.');
    const corners: Array<(o: SpotPlace) => void> = [(o) => void deck.toWorld(start.x, start.y, start.z, o)];
    if (out) corners.push((o) => void out.gate.deck.toWorld(out.gate.at[0] - out.gate.side * 0.45, out.gate.at[1], out.gate.at[2], o), (o) => void Object.assign(o, out.to));
    return {
      label: words.off, into: false, distance: 0, refusal, corners: corners.length,
      corner: (i, o) => {
        corners[i]!(o);
        o.yaw = deck.yaw - ((out?.gate.side ?? 1) * Math.PI) / 2;
        return o;
      },
      keep: () => this.#fleet.hold(t) || open,
    };
  }

  /** The nearest door with free ground in front of it. */
  #way(t: Train, deck: Deck, from: Readonly<Point3>, stop: Platform | null): { gate: Gate; to: Point3 } | null {
    const physics = this.#ctx.services.get('physics'), far = (g: Gate): number => { g.deck.toWorld(...g.at, P); return Math.hypot(P.x - from.x, P.z - from.z) + (g.deck === deck ? 0 : 3); };
    const gates = this.#gates(t, this.#side(t)).map((g) => ({ g, d: far(g) })).sort((a, b) => a.d - b.d);
    for (const { g } of gates.slice(0, 6)) for (const beyond of OUTSIDE) {
      const at = g.deck.toWorld(g.at[0] + g.side * beyond, g.at[1], g.at[2], { x: 0, y: 0, z: 0 }), hit = physics.raycast({ x: at.x, y: at.y + 1, z: at.z }, DOWN, 4, { layers: ['terrain', 'static', 'tunnel'] });
      if (!hit || (!isOpen(t) && stop && Math.abs(hit.point[1] - stop.position[1]) > EVEN)) continue;
      if (physics.overlapSphere({ x: at.x, y: hit.point[1] + 1, z: at.z }, 0.3, ['static', 'terrain', 'tunnel']).length) continue;
      return { gate: g, to: { x: at.x, y: hit.point[1], z: at.z } };
    }
    // Something stands at every door: the middle of the platform is always free.
    const [x, y, z] = stop?.position ?? [0, 0, 0];
    return stop && gates[0] ? { gate: gates[0].g, to: { x, y, z } } : null;
  }

  /** Side of the doors that open here, seen towards the front of the vehicle; 0 = both. */
  #side(t: Train): number {
    if (isOpen(t)) return 0;
    const p = this.#fleet.platformAt(t.run, t.line);
    return p ? p.side * t.sense : t.doorSide * t.sense;
  }

  /** A free place to stand near the door, with something to hold on to. */
  #room(t: Train, g: Gate): Place | null {
    let best: Place | null = null, least = 2.4;
    for (const p of g.deck.coach.places) {
      const d = Math.hypot(p.position[0] - g.at[0], p.position[2] - g.at[2]);
      if (!p.sits && d < least && !this.taken(t, g.car, p)) [best, least] = [p, d];
    }
    return best;
  }

  #moving(name: LocalText): LocalText {
    return text(`${name.tr} hareket halinde. Durakta binersin.`, `${name.en} is moving. Board at the stop.`);
  }
}

/** Open platforms instead of doors: on and off also between the stops. */
const isOpen = (t: Train): boolean => t.line.info.kind === 'nostalgic-tram';

/** An open platform has its way in where people stand at the end of the car; the cabin of a cable car has one door, on the right. */
function openings(c: Coach, half: number): Array<{ side: 1 | -1; at: Vec3 }> {
  const ends = c.places.filter((p) => !p.sits && Math.abs(p.position[0]) > 0.4), floor = c.places.find((p) => !p.sits)?.position[1] ?? 0;
  if (!ends.length) return [{ side: 1, at: [half, floor, 0] }];
  return ends.map((p) => {
    const side = p.position[0] > 0 ? 1 : -1;
    return { side, at: [side * half, p.position[1], p.position[2]] };
  });
}

/** A point of the world in the frame of a car. */
function local(deck: Deck, p: Readonly<Point3>): Point3 {
  const { position: o, turn: q } = deck, x = p.x - o.x, y = p.y - o.y, z = p.z - o.z, ix = -q.x, iy = -q.y, iz = -q.z;
  const tx = 2 * (iy * z - iz * y), ty = 2 * (iz * x - ix * z), tz = 2 * (ix * y - iy * x);
  return { x: x + q.w * tx + iy * tz - iz * ty, y: y + q.w * ty + iz * tx - ix * tz, z: z + q.w * tz + ix * ty - iy * tx };
}

const P: Point3 = { x: 0, y: 0, z: 0 }, DOWN: Point3 = { x: 0, y: -1, z: 0 };
