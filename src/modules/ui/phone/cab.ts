import type { GameContext, LocalText, Unsubscribe, Vehicle } from '@contracts';
import '@contracts/ext/economy.ts';
import '@contracts/ext/loading.ts';
import '@contracts/ext/traffic.ts';
import { Bring } from './bring.ts';
import { metres, text } from './kit.ts';

export type CabState = 'none' | 'calling' | 'coming' | 'waiting' | 'aboard' | 'riding' | 'arrived';

export interface Goal { name: LocalText; x: number; z: number }

const PRICE = { 'fare.taxi-start': 65, 'fare.taxi-km': 44, 'fare.taxi-min': 210, 'fare.taxi-minute': 9 };
/** The driver waits this long, then somebody else gets the taxi. */
const WAITS = 100;
/** Streets are longer than the crow flies. */
const DETOUR = 1.45;

const TALK: readonly LocalText[] = [
  text('Sahil yolundan mı gidelim, içeriden mi? Fark etmez, ikisi de tıkalı.', 'Coast road or through the middle? Never mind, both are jammed.'),
  text('Geçen hafta burada bir film çektiler, üç saat trafik durdu. Film de tutmamış.', 'They shot a film here last week, traffic stood still for three hours. The film flopped, too.'),
  text('Klimayı açayım mı? Cam da olur, Boğaz havası bedava.', 'Shall I put the air conditioning on? Or the window, Bosphorus air is free.'),
  text('Yirmi iki senedir direksiyondayım, navigasyon bana soruyor yolu.', 'Twenty-two years at the wheel. The navigation asks me for the way.'),
  text('Bak şu simitçi var ya, İstanbul\'un en iyisi. Kimseye söyleme.', 'See that simit seller? Best in Istanbul. Do not tell anybody.'),
  text('Maçı izledin mi? Neyse, hiç açmayalım o konuyu.', 'Did you watch the match? Actually, let us not talk about it.'),
  text('Bu şehrin trafiği bitmez, sohbeti de bitmez.', 'The traffic of this city never ends, and neither do the stories.'),
  text('Martıya simit atma derler, ben yine atarım.', 'They say do not feed the gulls. I still do.'),
];

export function meter(way: number, seconds: number, price: (id: keyof typeof PRICE) => number): number {
  return Math.round(Math.max(price('fare.taxi-min'), price('fare.taxi-start') + (way / 1000) * price('fare.taxi-km') + (seconds / 60) * price('fare.taxi-minute')) / 5) * 5;
}

/** One taxi at a time: call, wait, get in at the back, say where to, ride or skip, pay. */
export class Cab {
  readonly #ctx: GameContext;
  readonly #handlers = new Set<() => void>();
  readonly #off: Unsubscribe[] = [];
  #state: CabState = 'none';
  #bring: Bring | null = null;
  #door: Unsubscribe | null = null;
  #blip: Unsubscribe | null = null;
  #waited = 0;
  #way = 0;
  #slow = 0;
  #talk = 0;
  #said = 0;
  #horn = 0;
  goal: Goal | null = null;
  /** Rides without an end: the driver shows the city. */
  touring = false;

  constructor(ctx: GameContext) {
    this.#ctx = ctx;
    this.#off.push(
      ctx.events.on('traffic:hailed', ({ vehicle, who }) => {
        const player = ctx.services.tryGet('player'), drivers = ctx.services.tryGet('drivers');
        if (this.#state !== 'none' || !player || who !== player || !drivers) return;
        const { x, y, z } = vehicle.position;
        this.#bring = new Bring(ctx, drivers, vehicle, [x, y, z], false, 'normal');
        this.#arrived();
      }),
      ctx.events.on('vehicle:entered', ({ vehicle, who, seat }) => {
        if (vehicle !== this.vehicle || who !== ctx.services.tryGet('player')) return;
        this.#closeDoor();
        // Whoever takes the wheel has just stolen it.
        if (vehicle.def.seats.find((s) => s.id === seat)?.role === 'driver') return this.#end(false);
        this.#way = this.#slow = this.#talk = 0;
        this.#set('aboard');
        this.#say(text('Hoş geldin, nereye gidiyoruz?', 'Welcome, where are we going?'));
        ctx.services.tryGet('phone')?.open('taxi');
      }),
      ctx.events.on('vehicle:left', ({ vehicle, who }) => {
        if (vehicle !== this.vehicle || who !== ctx.services.tryGet('player')) return;
        if (this.#state === 'riding' || this.#state === 'arrived') this.pay(0);
        else if (this.#state === 'aboard') this.#end();
      }),
    );
  }

  get state(): CabState {
    return this.#state;
  }

  get vehicle(): Vehicle | null {
    return this.#bring?.vehicle ?? null;
  }

  get eta(): number {
    return this.#bring?.eta ?? 0;
  }

  /** On the meter. */
  get fare(): number {
    return meter(this.#way, this.#slow, this.#price);
  }

  get driven(): number {
    return this.#way;
  }

  /** Metres left, Infinity on a tour. */
  get left(): number {
    const { goal, vehicle: v } = this;
    if (!goal || !v) return Infinity;
    const r = this.#bring!.handle.remaining;
    return Number.isFinite(r) ? r : Math.hypot(v.position.x - goal.x, v.position.z - goal.z) * DETOUR;
  }

  readonly #price = (id: keyof typeof PRICE): number => this.#ctx.services.tryGet('economy')?.price?.(id) ?? PRICE[id];

  /** Before the ride: what it will cost, about. */
  estimate(g: { x: number; z: number }): { metres: number; price: number } {
    const p = this.#ctx.services.tryGet('player')?.position, way = p ? Math.hypot(p.x - g.x, p.z - g.z) * DETOUR : 0;
    return { metres: way, price: meter(way, way / 40, this.#price) };
  }

  onChange(handler: () => void): Unsubscribe {
    this.#handlers.add(handler);
    return () => void this.#handlers.delete(handler);
  }

  #set(state: CabState): void {
    this.#state = state;
    for (const h of [...this.#handlers]) h();
  }

  /** Null = on its way, otherwise the reason against it. */
  async call(): Promise<LocalText | null> {
    const { services } = this.#ctx, player = services.tryGet('player'), drivers = services.tryGet('drivers'), vehicles = services.tryGet('vehicles');
    if (this.#state !== 'none') return null;
    if (!player || !drivers || !vehicles) return text('Şu an hiçbir durakta araç yok.', 'No taxi rank has a car right now.');
    if ((services.tryGet('wanted')?.level ?? 0) > 0) return text('Polis peşindeyken taksi gelmez.', 'No taxi comes while the police are after you.');
    if (player.vehicle) return text('Önce araçtan in.', 'Get out of the vehicle first.');
    if (player.mode !== 'foot' && player.mode !== 'activity') return text('Buradan taksiye binilmez.', 'You cannot take a taxi here.');
    this.#set('calling');
    const p = player.position, free = vehicles.nearest(p.x, p.z, 260, (v) => v.def.class === 'taxi' && v.def.kind === 'car' && v.alive && v.driver !== null && v.occupants.size === 1 && !drivers.driverOf(v) && Math.hypot(v.position.x - p.x, v.position.z - p.z) > 30);
    const bring = await Bring.call(this.#ctx, 'taxi', { style: 'hurried', wanted: free }).catch((e: unknown) => (this.#ctx.log('phone').warn('no taxi:', e), null));
    if (!bring) {
      this.#set('none');
      return text('Buraya araba yolu yok, caddeye çık da öyle çağır.', 'No road leads here, walk to a street and call again.');
    }
    this.#bring = bring;
    this.#blip = services.tryGet('map')?.addBlip({ position: bring.vehicle.position, icon: 'car', color: '#f3c63a', label: text('Taksin', 'Your taxi'), sticky: true }) ?? null;
    this.#set('coming');
    return null;
  }

  cancel(): void {
    if (this.#state === 'coming' || this.#state === 'waiting') this.#end();
  }

  #arrived(): void {
    const v = this.vehicle!, { services, events } = this.#ctx, seat = this.#seat(v), { x, y, z } = v.position;
    this.#waited = 0;
    this.#horn = 0.35;
    this.#set('waiting');
    events.emit('ui:toast', { text: text('Taksin geldi, seni bekliyor.', 'Your taxi is here.'), icon: 'car' });
    // The taxi stands still while it waits, so the place may be a copy.
    this.#door = services.tryGet('interaction')?.add({
      id: 'phone-cab', position: { x, y: y + 0.8, z }, radius: 3.6, priority: 5, prompt: text('Taksiye bin', 'Get into the taxi'),
      use: () => void services.tryGet('player')?.enterVehicle(v, seat),
    }) ?? null;
  }

  /** At the back, on the pavement side if there is a choice. */
  #seat(v: Vehicle): string {
    const free = v.def.seats.filter((s) => s.role === 'passenger' && !v.occupants.has(s.id));
    return free.sort((a, b) => b.position[2] - a.position[2] || b.position[0] - a.position[0])[0]?.id ?? v.def.seats.at(-1)!.id;
  }

  /** False when no road leads there. */
  go(goal: Goal | null): boolean {
    const { services } = this.#ctx, b = this.#bring;
    if (!b || !['aboard', 'riding', 'arrived'].includes(this.#state)) return false;
    b.vehicle.indicators = 'off';
    if (goal) {
      const hit = services.tryGet('roads')?.nearest(goal.x, goal.z, { mode: 'car', maxDistance: 400 });
      if (!hit) return false;
      this.goal = { name: goal.name, x: hit.point[0], z: hit.point[2] };
      b.handle.setTask({ to: [hit.point[0], hit.point[1], hit.point[2]], style: 'normal' });
      services.tryGet('map')?.setWaypoint({ x: hit.point[0], z: hit.point[2] });
    } else {
      this.goal = null;
      b.handle.setTask({ style: 'normal' });
    }
    this.touring = !goal;
    this.#talk = 14;
    this.#say(goal ? text(`${goal.name.tr}, tamamdır. Kemerini tak.`, `${goal.name.en}, all right. Buckle up.`) : text('Gezdireyim o zaman, İstanbul\'u benden sor.', 'A tour it is then. Nobody knows Istanbul like I do.'));
    this.#set('riding');
    return true;
  }

  /** Straight to the goal: the clock and the meter move on as if the ride had happened. */
  async skip(): Promise<void> {
    const { goal } = this, b = this.#bring, { services } = this.#ctx, player = services.tryGet('player'), roads = services.tryGet('roads'), world = services.tryGet('world');
    if (this.#state !== 'riding' || !goal || !b || !player || !roads || !world) return;
    const left = this.left, seconds = left / 7, hit = roads.nearest(goal.x, goal.z, { mode: 'car' });
    if (!hit) return;
    const p = roads.sample(hit.lane), from = world.toLatLon(player.position.x, player.position.z), environment = services.tryGet('environment'), loading = services.tryGet('loading');
    // It comes to a halt first, or the traffic would pull it back to its old lane.
    b.handle.setTask({ to: [b.vehicle.position.x, b.vehicle.position.y, b.vehicle.position.z], style: 'calm' });
    const move = player.teleport([p.x, p.y + 0.3, p.z], p.yaw);
    await (loading ? loading.during(move, { title: goal.name, from, to: world.toLatLon(goal.x, goal.z) }) : move);
    this.#way += left;
    this.#slow += seconds * 0.25;
    environment?.setTime(environment.timeOfDay + seconds / 3600);
    b.handle.setTask({ to: [p.x, p.y, p.z], style: 'calm' });
    this.#there();
  }

  #there(): void {
    this.#say(text(`Geldik. ${this.fare} lira yazdı, bozuk var mı?`, `Here we are. That is ${this.fare} lira, got change?`));
    this.#set('arrived');
    this.#ctx.services.tryGet('phone')?.open('taxi');
  }

  /** `tip` = share on top. False when the purse is too light. */
  pay(tip: number): boolean {
    const { services } = this.#ctx, player = services.tryGet('player'), sum = Math.round(this.fare * (1 + tip)), v = this.vehicle;
    const paid = services.tryGet('economy')?.spend(sum, 'fare:taxi') !== false;
    this.#say(!paid ? text('Paran yok muydu? Polisi arıyorum!', 'No money? I am calling the police!') : tip > 0.15 ? text('Allah bereket versin, yolun açık olsun!', 'Bless you, safe travels!') : tip > 0 ? text('Eyvallah, iyi günler!', 'Cheers, have a good day!') : text('Hayırlı günler.', 'Good day.'));
    if (!paid && v) services.tryGet('wanted')?.crime('theft', v.position);
    this.#set('none');
    if (player?.vehicle === v) player?.exitVehicle();
    this.#end();
    return paid;
  }

  #closeDoor(): void {
    this.#door?.();
    this.#blip?.();
    this.#door = this.#blip = null;
  }

  /** `back` = the driver keeps the taxi and drives on. */
  #end(back = true): void {
    const b = this.#bring;
    this.#closeDoor();
    this.#bring = this.goal = null;
    this.touring = false;
    this.#set('none');
    if (!b) return;
    b.vehicle.controls.horn = false;
    if (!back) return b.handle.release();
    // Time to close the door.
    setTimeout(() => b.leave(), 3500);
  }

  #say(words: LocalText): void {
    this.#ctx.events.emit('ui:subtitle', { speaker: this.#ctx.services.get('ui').t(text('Taksici', 'Taxi driver')), text: words, seconds: 4.5 });
  }

  update(dt: number): void {
    const b = this.#bring;
    if (!b || this.#state === 'none') return;
    if (this.#horn > 0) b.vehicle.controls.horn = (this.#horn -= dt) > 0;
    if (this.#state === 'coming') {
      const now = b.update(dt);
      if (now === 'here') this.#arrived();
      else if (now === 'lost') {
        this.#ctx.events.emit('ui:toast', { text: text('Taksi kaza yapmış, yenisini çağır.', 'The taxi had an accident, call another one.'), icon: 'warning' });
        this.#end();
      }
    } else if (this.#state === 'waiting') {
      this.#waited += dt;
      // The traffic switches the lights of its cars off again.
      b.vehicle.indicators = 'hazard';
      if (b.vehicle.driver === null || !b.vehicle.alive) return this.#end();
      if (this.#waited > WAITS) {
        this.#ctx.events.emit('ui:toast', { text: text('Taksici beklemekten sıkıldı, gitti.', 'The driver got tired of waiting and left.'), icon: 'car' });
        this.#end();
      }
    } else if (this.#state === 'riding') this.#ride(dt, b);
  }

  #ride(dt: number, b: Bring): void {
    const speed = Math.abs(b.vehicle.speed), { goal } = this;
    this.#way += speed * dt;
    if (speed < 3) this.#slow += dt;
    if (!b.vehicle.alive) return this.#end();
    if (goal && speed < 0.8 && (b.handle.state === 'arrived' || Math.hypot(b.vehicle.position.x - goal.x, b.vehicle.position.z - goal.z) < 12)) return this.#there();
    if ((this.#talk -= dt) > 0) return;
    this.#talk = 34;
    this.#say(TALK[this.#said++ % TALK.length]!);
  }

  /** `3,4 km · yaklaşık 215 ₺` */
  describe(g: { x: number; z: number }): LocalText {
    const e = this.estimate(g), ui = this.#ctx.services.get('ui'), price = ui.money(e.price), far = metres(e.metres);
    return text(`${far} · yaklaşık ${price}`, `${far} · about ${price}`);
  }

  dispose(): void {
    for (const undo of this.#off) undo();
    this.#closeDoor();
    this.#bring?.handle.release();
  }
}
