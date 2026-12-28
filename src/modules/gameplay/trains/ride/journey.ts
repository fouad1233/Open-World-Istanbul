import type { GameContext, Interactable, PlayerService, Point3, Unsubscribe, Vec3 } from '@contracts';
import type { WorldSpot } from '@contracts/ext/spots.ts';
import type { Fleet } from '../fleet.ts';
import { near2, text, type Platform } from '../scenery/stations.ts';
import type { Below, Surroundings } from '../scenery/surroundings.ts';
import type { Train } from '../vehicle/train.ts';

/** Lira for one ride. */
const FARE = 35;
/** Metres around an entrance where it offers the way down. */
const DOORS = 170;

/** The player as a passenger: ticket, announcements, seats, the way down to the platforms and the world under the ground. */
export class Journey {
  /** The platform the player went down to. */
  station: Platform | null = null;
  readonly #ctx: GameContext;
  readonly #fleet: Fleet;
  readonly #around: Surroundings;
  readonly #seats = new Map<Train, Unsubscribe>();
  readonly #doors = new Map<string, Unsubscribe>();
  #inside: Train | null = null;
  #metres = 0;
  #said = '';
  #below: Below | null = null;
  #dark = false;
  #busy = false;

  constructor(ctx: GameContext, fleet: Fleet, around: Surroundings) {
    this.#ctx = ctx;
    this.#fleet = fleet;
    this.#around = around;
    fleet.onDecks = (t) => this.#furnish(t);
  }

  /** Seats and the driver's place of a train that can be entered. */
  #furnish(t: Train): void {
    this.#seats.get(t)?.();
    this.#seats.delete(t);
    if (!t.decks.length) return;
    const { services } = this.#ctx, spots = services.tryGet('spots'), interaction = services.tryGet('interaction'), offs: Unsubscribe[] = [];
    if (spots) {
      const list = t.decks.flatMap((deck, i) => t.coaches[i]!.places.filter((p) => p.sits).map((p): WorldSpot => ({ kind: 'seat', position: p.position, yaw: p.yaw, pose: 'sit-ride', tags: ['transit', t.line.info.kind], on: deck })));
      offs.push(spots.add(list));
    }
    const cab = t.coaches.findIndex((c) => c.driver), seat = t.coaches[cab]?.driver;
    if (interaction && seat && t.line.info.kind !== 'cable-car') {
      const at: Point3 = { x: 0, y: 0, z: 0 }, [x, y, z] = seat.position;
      const live = { get x() { return t.decks[cab]?.toWorld(x, y - 0.5, z, at).x ?? 0; }, get y() { return t.decks[cab]?.toWorld(x, y - 0.5, z, at).y ?? -999; }, get z() { return t.decks[cab]?.toWorld(x, y - 0.5, z, at).z ?? 0; } };
      offs.push(interaction.add({
        id: `cab-${t.vehicle.id}`, position: live, radius: 2.4, priority: 2, hold: 0.7,
        prompt: { tr: 'Sürücü koltuğuna geç', en: 'Take the driver’s seat' },
        enabled: () => this.#fleet.cab === null,
        use: () => void services.tryGet('player')?.enterVehicle(t.vehicle, 'driver'),
      }));
    }
    this.#seats.set(t, () => offs.forEach((off) => off()));
  }

  /** Every frame. */
  update(dt: number, player: PlayerService): void {
    const { services, events } = this.#ctx, fleet = this.#fleet, deck = fleet.deckOf(player.carrier);
    let now: Train | null = deck?.train ?? null;
    if (!now && player.mode === 'vehicle' && player.vehicle) now = fleet.trainOf(player.vehicle);
    // Sitting down keeps the place; a step in the air too.
    if (!now && this.#inside && (player.mode === 'activity' || !player.grounded) && near2(player.position, this.#inside.vehicle.position.x, this.#inside.vehicle.position.z) < (this.#inside.vehicle.def.dimensions.length + 5) ** 2) now = this.#inside;
    if (now !== this.#inside) this.#change(now);
    fleet.aboard = now;
    if (now) {
      this.#metres += now.run.v * dt;
      if (!fleet.cab) this.#announce(now);
    }

    const world = services.tryGet('world'), physics = services.get('physics');
    this.#below = this.#where(now, player);
    fleet.below = this.#below;
    const p = player.position, dark = this.#below !== null && (now ? now.line.circuit.inTunnel(now.run.along) || (world ? world.groundHeight(p.x, p.z) > p.y + 2 : false) : true);
    if (player.body && (dark || this.#dark)) physics.setUnderground(player.body, dark);
    this.#dark = dark;
    if (this.station && this.#below === null && !now) this.station = null;
    void events;
  }

  /** The line under the ground around the player, if there is reason to build it. */
  #where(now: Train | null, player: PlayerService): Below | null {
    if (now) {
      const { circuit } = now.line, { run } = now, u = run.along, leg = circuit.legs[run.leg]!;
      for (const d of [0, 120, 240, -120]) {
        const x = u + d;
        if (x > leg.u0 && x < leg.u1 && circuit.inTunnel(x)) return { line: now.line, leg: run.leg, u };
      }
      return null;
    }
    const world = this.#ctx.services.tryGet('world'), p = player.position;
    if (!world || world.groundHeight(p.x, p.z) < p.y + 3) return this.#busy && this.station ? { line: this.station.line, leg: this.station.leg, u: this.station.u } : null;
    let best: Platform | null = null, least = 220 ** 2;
    for (const s of this.#fleet.platforms) if (s.under) {
      const d = near2(p, s.position[0], s.position[2]) + (s.position[1] - p.y) ** 2 * 25 - (this.station?.line === s.line ? 40 : 0);
      if (d < least) [best, least] = [s, d];
    }
    if (!best) return null;
    this.station = best;
    const along = -((p.x - best.position[0]) * Math.sin(best.yaw) + (p.z - best.position[2]) * Math.cos(best.yaw));
    return { line: best.line, leg: best.leg, u: best.u + along };
  }

  get below(): Below | null {
    return this.#below;
  }
  get inside(): Train | null {
    return this.#inside;
  }

  #change(now: Train | null): void {
    const { events, services } = this.#ctx, was = this.#inside, stop = (t: Train): string | null => this.#fleet.platformAt(t.run, t.line)?.name ?? null;
    this.#inside = now;
    if (was) {
      events.emit('transit:left', { line: was.line.id, stop: stop(was), metres: Math.round(this.#metres) });
      if (this.#metres > 200 && stop(was)) this.station = this.#fleet.platformAt(was.run, was.line);
    }
    this.#metres = 0;
    this.#said = '';
    if (!now) return;
    events.emit('transit:boarded', { line: now.line.id, stop: stop(now) });
    if (!this.#fleet.cab) {
      this.#fleet.depart(now);
      events.emit('ui:help', { text: { tr: 'Durakta {enter-exit} ile inersin, boş koltuğa {interact} ile oturursun.', en: 'Get off at a stop with {enter-exit}, take a free seat with {interact}.' }, seconds: 6 });
    }
    if (this.#fleet.cab || this.station?.line === now.line) return;
    const paid = services.tryGet('economy')?.spend(FARE, 'transit') ?? true, to = this.#fleet.destination(now);
    services.tryGet('audio')?.play(paid ? 'ui.money' : 'ui.error');
    events.emit('ui:toast', { text: paid ? { tr: `${now.line.name.tr} · ${to.tr} yönü. Kart okutuldu, ${FARE} ₺.`, en: `${now.line.name.en}, towards ${to.en}. Card accepted, ₺${FARE}.` } : { tr: 'Kartta bakiye yok. Vatman görmezden geldi, bu seferlik.', en: 'No money on the card. The driver looked away, this once.' }, icon: 'ticket' });
  }

  #announce(t: Train): void {
    const { run, line } = t, { events } = this.#ctx, { stops } = line.circuit;
    if (line.info.kind === 'cable-car' || line.info.kind === 'funicular') return;
    const at = run.stop, next = stops[line.nextStop(run)]!, left = line.circuit.wrap(next.u - run.u);
    let key = '', say = text('', '');
    if (at >= 0) {
      if (stops[at]!.terminal && run.leavesIn > 20) {
        key = `end${at}`;
        say = text(`Son durak, ${stops[at]!.name}. Lütfen araçta eşyanızı unutmayınız.`, `Last stop, ${stops[at]!.name}. Please take your belongings with you.`);
      }
    } else if (left < 130) {
      key = `at${next.u}`;
      say = text(next.name, next.name);
    } else if (run.v > 3) {
      key = `to${next.u}`;
      say = text(`Gelecek istasyon: ${next.name}`, `Next station: ${next.name}`);
    }
    if (!key || key === this.#said) return;
    this.#said = key;
    events.emit('ui:subtitle', { speaker: 'Anons', text: say, seconds: 4 });
  }

  /* ---------------------------------------------------------------- down and up */

  /** A few times per second: entrances near the player, or the ways out of the station. */
  doors(player: PlayerService): void {
    const { services } = this.#ctx, interaction = services.tryGet('interaction'), world = services.tryGet('world');
    if (!interaction || !world) return;
    const wanted = new Map<string, () => Interactable>(), p = player.position;
    if (this.#below && this.station) {
      const s = this.station, { circuit } = s.line, reach = circuit.half + 3.6;
      for (const end of [-1, 1]) wanted.set(`up/${s.id}/${end}`, () => {
        const q = circuit.at(s.u + end * reach, s.leg, { x: 0, y: 0, z: 0, yaw: 0, pitch: 0 }), off = (1.6 + s.width / 2) * s.side;
        return { id: `up-${s.id}-${end}`, position: { x: q.x + Math.cos(q.yaw) * off, y: q.y + s.height, z: q.z - Math.sin(q.yaw) * off }, radius: 2.6, prompt: text('Yukarı çık', 'Go up to the street'), use: () => this.#up(s, player) };
      });
      const across = this.#fleet.platforms.find((o) => o.line === s.line && o.name === s.name && o.leg !== s.leg && o.under);
      if (across && !s.open) wanted.set(`across/${s.id}`, () => ({ id: `across-${s.id}`, position: { x: s.position[0], y: s.position[1], z: s.position[2] }, radius: 2, prompt: text(`Karşı perona geç (${s.line.destination(across.leg)} yönü)`, `Cross to the other platform (towards ${s.line.destination(across.leg)})`), use: () => this.#down(across, player, true) }));
    } else if (!this.#inside) {
      const seen = new Set<string>();
      for (const s of this.#fleet.platforms) {
        if (!s.under || near2(p, s.position[0], s.position[2]) > (DOORS + 160) ** 2 || seen.has(s.line.id + s.name)) continue;
        seen.add(s.line.id + s.name);
        for (const [i, e] of this.#entrances(s).entries()) if (near2(p, e.x, e.z) < DOORS ** 2) wanted.set(`down/${s.id}/${i}/${Math.round(e.x)}`, () => ({ id: `down-${s.id}-${i}`, position: e, radius: 2.8, prompt: text(`${s.line.name.tr.split(' ')[0]} ${s.name}: perona in (${FARE} ₺)`, `${s.line.name.en.split(' ')[0]} ${s.name}: down to the platform (₺${FARE})`), use: () => this.#down(s, player, false) }));
      }
    }
    for (const [key, off] of this.#doors) if (!wanted.has(key)) {
      off();
      this.#doors.delete(key);
    }
    for (const [key, make] of wanted) if (!this.#doors.has(key)) this.#doors.set(key, interaction.add(make()));
  }

  /** Stairs from the map near the station, or the street right above it. */
  #entrances(s: Platform): Point3[] {
    const world = this.#ctx.services.tryGet('world'), [x, y, z] = s.position;
    if (!world) return [{ x, y, z }];
    const list = world.poisNear(x, z, 200, ['railway.subway_entrance', 'railway.train_station_entrance']).map((e): Point3 => ({ x: e.x, y: world.groundHeight(e.x, e.z), z: e.z }));
    if (list.length) return list.sort((a, b) => near2(a, x, z) - near2(b, x, z)).slice(0, 6);
    return world.isWater(x, z) ? [] : [{ x, y: world.groundHeight(x, z), z }];
  }

  /** Straight down to a platform, without a ticket. */
  descend(s: Platform, player: PlayerService): Promise<void> {
    return this.#down(s, player, true);
  }

  async #down(s: Platform, player: PlayerService, free: boolean): Promise<void> {
    const { services, events } = this.#ctx;
    if (this.#busy) return;
    if (!free && services.tryGet('economy')?.spend(FARE, 'transit') === false) return void events.emit('ui:toast', { text: text('Kartta yeterli bakiye yok.', 'Not enough money on the card.') });
    this.#busy = true;
    this.station = s;
    const release = player.lock('station');
    try {
      await this.#around.hall(s);
      await player.teleport(s.position as Vec3, s.yaw + (s.side * Math.PI) / 2);
      if (player.body) services.get('physics').setUnderground(player.body, true);
      this.#dark = true;
      events.emit('ui:title', { text: text(s.name, s.name), subtitle: s.line.name, style: 'district', seconds: 3 });
    } finally {
      release();
      this.#busy = false;
    }
  }

  async #up(s: Platform, player: PlayerService): Promise<void> {
    const to = this.#entrances(s)[0] ?? { x: s.position[0], y: 0, z: s.position[2] };
    this.station = null;
    if (player.body) this.#ctx.services.get('physics').setUnderground(player.body, false);
    this.#dark = false;
    await player.teleport({ x: to.x, z: to.z });
  }

  dispose(): void {
    for (const off of [...this.#seats.values(), ...this.#doors.values()]) off();
  }
}
