import type { GameContext, LocalText, Npc, Rng, Vehicle } from '@contracts';
import type { DriverHandle } from '@contracts/ext/drivers.ts';
import '@contracts/ext/npcs.ts';
import '@contracts/ext/roads.ts';
import type { Dispatch } from './dispatch.ts';

const EVERY = 14, GONE = 230;
const TEA: readonly LocalText[] = [
  { tr: 'Demli olsun ustam, nöbet uzun.', en: 'Make it strong, it is a long shift.' }, { tr: 'Bu üçüncü çay. Resmî olarak ilk.', en: 'This is the third tea. Officially the first.' },
  { tr: 'Dün gece yine martı ihbarı geldi.', en: 'Another gull was reported last night.' }, { tr: 'Simit var mı? Susamlı olsun.', en: 'Any simit? With sesame.' },
];
const TRAFFIC: readonly LocalText[] = [
  { tr: 'Yürü yürü yürü! Abi yürü!', en: 'Go, go, go! Move it, brother!' }, { tr: 'Korna çalma, ben de görüyorum!', en: 'Stop honking, I can see it too!' },
  { tr: 'Dörtlüleri yakınca park etmiş olmuyorsun!', en: 'Hazard lights do not make it a parking space!' },
];
interface Beat { people: Npc[]; lines: readonly LocalText[]; wait: number }

/** The police of every day: a car that drives round, two at the tea kiosk, one in the middle of the crossing. They have eyes, too. */
export class Patrols {
  readonly #ctx: GameContext;
  readonly #dispatch: Dispatch;
  readonly #rng: Rng;
  readonly #beats: Beat[] = [];
  #car: { vehicle: Vehicle; handle: DriverHandle } | null = null;
  #loading = false;
  #wait = 6;
  #turn = 0;

  constructor(ctx: GameContext, dispatch: Dispatch) {
    this.#ctx = ctx;
    this.#dispatch = dispatch;
    this.#rng = ctx.rng('wanted/patrols');
  }

  get car(): Vehicle | null {
    return this.#car?.vehicle ?? null;
  }

  get count(): string {
    return `${this.#car ? 1 : 0} car, ${this.#beats.reduce((n, b) => n + b.people.length, 0)} on foot`;
  }

  update(dt: number, calm: boolean): void {
    const me = this.#ctx.services.get('player').position, npcs = this.#ctx.services.tryGet('npcs'), far = (p: { x: number; z: number }): boolean => Math.hypot(p.x - me.x, p.z - me.z) > GONE;
    if (this.#car && (!this.#car.vehicle.alive || this.#car.vehicle.driver?.kind === 'player' || !this.#car.vehicle.driver)) this.#car = null;
    if (this.#car && far(this.#car.vehicle.position)) {
      this.#car.handle.release();
      this.#ctx.services.tryGet('vehicles')?.despawn(this.#car.vehicle);
      this.#car = null;
    }
    for (let i = this.#beats.length - 1; i >= 0; i--) {
      const b = this.#beats[i]!;
      b.people = b.people.filter((p) => p.alive && npcs?.all.has(p));
      if (b.people.length && far(b.people[0]!.position)) for (const p of b.people.splice(0)) npcs?.despawn(p);
      if (!b.people.length) {
        this.#beats.splice(i, 1);
        continue;
      }
      if (!calm || (b.wait -= dt) > 0) continue;
      b.wait = this.#rng.range(9, 22);
      if (Math.hypot(b.people[0]!.position.x - me.x, b.people[0]!.position.z - me.z) < 30) this.#rng.pick(b.people).say(this.#rng.pick(b.lines), 3.4);
    }
    if (!calm || (this.#wait -= dt) > 0) return;
    this.#wait = EVERY;
    const turn = this.#turn++ % 3;
    if (turn === 0) void this.#drive();
    else if (turn === 1) this.#tea();
    else this.#crossing();
  }

  async #drive(): Promise<void> {
    const { services } = this.#ctx, vehicles = services.tryGet('vehicles'), drivers = services.tryGet('drivers'), lane = this.#dispatch.place(services.get('player').position, 90, 190);
    if (this.#car || this.#loading || !vehicles || !drivers || !lane) return;
    this.#loading = true;
    try {
      const vehicle = await vehicles.spawn('police-sedan', { position: lane.position, yaw: lane.yaw, mode: 'kinematic', tags: ['police', 'mission'] });
      vehicle.lights = 'low';
      this.#car = { vehicle, handle: drivers.drive(vehicle, { style: 'calm' }, { archetype: 'police' }) };
    } catch (error) {
      this.#ctx.log('wanted').warn('no patrol car:', error);
    } finally {
      this.#loading = false;
    }
  }

  #tea(): void {
    const { services } = this.#ctx, npcs = services.tryGet('npcs'), world = services.tryGet('world'), me = services.get('player').position;
    if (!npcs || !world || this.#beats.length > 1 || this.#beats.some((b) => b.lines === TEA)) return;
    const kiosks = world.poisNear(me.x, me.z, 130, ['shop.kiosk', 'shop.bakery', 'amenity.cafe']).filter((p) => Math.hypot(p.x - me.x, p.z - me.z) > 35);
    if (!kiosks.length) return;
    const k = this.#rng.pick(kiosks), fx = -Math.sin(k.yaw), fz = -Math.cos(k.yaw), people: Npc[] = [];
    for (const side of [-1, 1]) {
      const x = k.x + fx * 1.5 - fz * 0.55 * side, z = k.z + fz * 1.5 + fx * 0.55 * side;
      if (world.isInsideBuilding(x, z) || world.isWater(x, z)) continue;
      // They look at each other over the glass.
      const p = npcs.spawn({ archetype: 'police', position: [x, world.surfaceHeight(x, z, world.groundHeight(x, z) + 2), z], yaw: Math.atan2(-fz * side, fx * side), persistent: true });
      p.command({ type: 'animate', animation: 'drink' });
      p.handle.hold('tea', 'right');
      people.push(p);
    }
    if (people.length) this.#beats.push({ people, lines: TEA, wait: 4 });
  }

  #crossing(): void {
    const { services } = this.#ctx, npcs = services.tryGet('npcs'), signals = services.tryGet('signals'), me = services.get('player').position, hour = services.tryGet('environment')?.timeOfDay ?? 12;
    if (!npcs || !signals || hour < 7.5 || hour > 20 || this.#beats.length > 1 || this.#beats.some((b) => b.lines === TRAFFIC)) return;
    const near = signals.junctions.filter(({ position: [x, , z] }) => { const d = Math.hypot(x - me.x, z - me.z); return d > 40 && d < 140; });
    if (!near.length) return;
    const [x, y, z] = this.#rng.pick(near).position, p = npcs.spawn({ archetype: 'police', position: [x, y, z], yaw: this.#rng.range(0, 6), persistent: true });
    p.command({ type: 'animate', animation: 'wave' });
    this.#beats.push({ people: [p], lines: TRAFFIC, wait: 3 });
  }

  dispose(): void {
    const npcs = this.#ctx.services.tryGet('npcs');
    for (const b of this.#beats) for (const p of b.people) if (npcs?.all.has(p)) npcs.despawn(p);
    this.#beats.length = 0;
    if (this.#car) this.#ctx.services.tryGet('vehicles')?.despawn(this.#car.vehicle);
    this.#car = null;
  }
}
