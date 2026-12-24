import type { GameContext, PlayerService, Point3, Unsubscribe } from '@contracts';
import type { Port } from './port.ts';
import { Gulls } from './vessel/gulls.ts';
import { Passengers, seatsOf, spotsOf } from './vessel/passengers.ts';
import type { Vessel } from './vessel/vessel.ts';

const FARE = 40, TEA = 15;
/** Metres within which people sit on the benches. */
const PEOPLE = 150;

/** Where the buffet is, in the frame of the ship. */
const BUFFET: Partial<Record<string, [number, number, number]>> = { vapur: [0, 4.5, 2], tour: [0, 1, 2.5] };

/** The player aboard: ticket, announcements, seats, tea from the buffet, gulls. */
export class Passage {
  readonly #ctx: GameContext;
  readonly #port: Port;
  readonly #gulls: Gulls;
  readonly #seats = new Map<Vessel, Unsubscribe>();
  readonly #people = new Map<Vessel, Passengers>();
  #ship: Vessel | null = null;
  #metres = 0;
  #said = '';
  #from: string | null = null;

  constructor(ctx: GameContext, port: Port) {
    this.#ctx = ctx;
    this.#port = port;
    this.#gulls = new Gulls(ctx);
    port.onGone = (v) => {
      this.#seats.get(v)?.();
      this.#seats.delete(v);
      this.#people.get(v)?.dispose();
      this.#people.delete(v);
    };
  }

  get count(): number {
    return [...this.#people.values()].reduce((n, p) => n + p.count, 0);
  }
  get ship(): Vessel | null {
    return this.#ship;
  }

  /** A few times per second: seats and people on the ships close by. */
  furnish(at: Readonly<Point3>, busy: number): void {
    const { services } = this.#ctx, spots = services.tryGet('spots'), people = services.tryGet('characters'), interaction = services.tryGet('interaction');
    const near = [...this.#port.vessels.values()].filter((v) => v.sailor.line).map((v) => ({ v, d: Math.hypot(v.position.x - at.x, v.position.z - at.z) - v.sailor.length / 2 })).filter((x) => x.d < PEOPLE).sort((a, b) => a.d - b.d).slice(0, 3).map((x) => x.v);
    for (const v of near) {
      if (this.#seats.has(v)) continue;
      const seats = seatsOf(v), offs: Unsubscribe[] = [], place = BUFFET[v.sailor.line!.data.ship];
      if (!seats.length) continue;
      if (spots) offs.push(spots.add(spotsOf(v, seats)));
      if (interaction && place) offs.push(interaction.add({
        id: `buffet-${v.sailor.voyage.name}`, position: live(v, place), radius: 2.6, prompt: { tr: `Büfeden çay al (${TEA} ₺)`, en: `Buy tea at the buffet (₺${TEA})` },
        use: () => this.#tea(),
      }));
      if (people?.archetypes.size) this.#people.set(v, new Passengers(people, v, seats, busy));
      this.#seats.set(v, () => offs.forEach((off) => off()));
    }
    for (const v of [...this.#seats.keys()]) if (!near.includes(v) && v !== this.#ship) this.#port.onGone?.(v);
  }

  #tea(): void {
    const { services, events } = this.#ctx, bag = services.tryGet('inventory');
    if (services.tryGet('economy')?.spend(TEA, 'ferry-buffet') === false) return void events.emit('ui:toast', { text: { tr: 'Cebinde çay parası kalmamış.', en: 'You have no money left for tea.' } });
    services.tryGet('audio')?.play('home.tea-spoon', { volume: 0.7 });
    if (bag?.items.has('tea')) {
      bag.add('tea');
      bag.use('tea');
    } else services.tryGet('player')?.heal(4);
    events.emit('ui:subtitle', { speaker: 'Büfeci', text: { tr: 'Afiyet olsun abi. Martılara simit atmayı unutma!', en: 'Enjoy. And do not forget to throw some simit to the gulls!' }, seconds: 4 });
  }

  update(dt: number, player: PlayerService): void {
    const port = this.#port;
    let now = port.vesselUnder(player.carrier) ?? (player.mode === 'vehicle' ? port.vesselUnder(player.vehicle) : null);
    const was = this.#ship;
    if (!now && was && (player.mode === 'activity' || !player.grounded) && player.mode !== 'swim' && Math.hypot(player.position.x - was.position.x, player.position.z - was.position.z) < was.sailor.length * 0.6) now = was;
    if (now !== was) this.#change(now);
    port.aboard = now;
    if (now) {
      this.#metres += now.voyage.v * dt;
      if (!now.voyage.taken) this.#announce(now);
    }
    this.#gulls.update(dt, now ?? this.#passing(player));
    for (const p of this.#people.values()) p.update();
  }

  /** Gulls also follow a ferry that goes by close to the player. */
  #passing(player: PlayerService): Vessel | null {
    let best: Vessel | null = null, least = 160;
    for (const v of this.#port.vessels.values()) {
      if (v.sailor.line?.data.ship !== 'vapur' || v.voyage.v < 2) continue;
      const d = Math.hypot(v.position.x - player.position.x, v.position.z - player.position.z);
      if (d < least) [best, least] = [v, d];
    }
    return best;
  }

  #pierOf(v: Vessel): string | null {
    const { line, voyage } = v.sailor;
    return line && voyage.wait > 0 ? this.#port.pier(line.berthOf(voyage.leg).pier) : null;
  }

  #change(now: Vessel | null): void {
    const { events, services } = this.#ctx, was = this.#ship;
    this.#ship = now;
    if (was?.sailor.line) events.emit('transit:left', { line: was.sailor.line.id, stop: this.#pierOf(was), metres: Math.round(this.#metres) });
    this.#metres = 0;
    this.#said = '';
    const line = now?.sailor.line;
    if (!now || !line) return;
    this.#from = this.#pierOf(now);
    events.emit('transit:boarded', { line: line.id, stop: this.#from });
    if (now.voyage.taken || !this.#from) return;
    const paid = services.tryGet('economy')?.spend(FARE, 'transit') ?? true;
    services.tryGet('audio')?.play(paid ? 'ui.money' : 'ui.error');
    events.emit('ui:toast', { text: paid ? { tr: `${line.name.tr}. Kart okutuldu, ${FARE} ₺. Kalkışa ${Math.ceil(now.voyage.wait)} saniye.`, en: `${line.name.en}. Card accepted, ₺${FARE}. Leaves in ${Math.ceil(now.voyage.wait)} seconds.` } : { tr: 'Kartta bakiye yok; turnikeci “geç hadi” dedi.', en: 'No money on the card; the man at the gate said “go on, then”.' }, icon: 'ferry' });
  }

  #announce(v: Vessel): void {
    const { line, voyage } = v.sailor, { events } = this.#ctx;
    if (!line) return;
    const next = this.#port.pier(line.berthOf(voyage.wait > 0 ? voyage.leg : (voyage.leg + 1) % line.data.berths.length).pier), left = voyage.course.length - voyage.s;
    const key = voyage.wait > 0 ? (this.#metres > 150 ? 'here' : '') : left < 260 ? 'soon' : voyage.s > 60 ? 'under' : '';
    if (!key || key + next === this.#said) return;
    this.#said = key + next;
    const text = key === 'here' ? { tr: `${next} İskelesi. Lütfen iskele tam verilmeden inmeyiniz.`, en: `${next} pier. Please wait until the gangway is down.` }
      : key === 'soon' ? { tr: `${next} İskelesi’ne yanaşıyoruz.`, en: `We are arriving at ${next} pier.` } : { tr: `Sıradaki iskele: ${next}. İyi yolculuklar.`, en: `Next pier: ${next}. Have a pleasant crossing.` };
    events.emit('ui:subtitle', { speaker: 'Anons', text, seconds: 5 });
  }

  dispose(): void {
    for (const off of this.#seats.values()) off();
    for (const p of this.#people.values()) p.dispose();
    this.#gulls.dispose();
  }
}

/** A point that moves with the ship. */
function live(v: Vessel, [x, y, z]: readonly [number, number, number]): Point3 {
  const p = { x: 0, y: 0, z: 0 };
  return { get x() { return v.toWorld(x, y, z, p).x; }, get y() { return v.toWorld(x, y, z, p).y; }, get z() { return v.toWorld(x, y, z, p).z; } };
}
