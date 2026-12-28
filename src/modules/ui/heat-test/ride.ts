import type { GameContext, LatLon, Vehicle, WeatherId } from '@contracts';
import type { DriverHandle } from '@contracts/ext/drivers.ts';
import '@contracts/ext/environment.ts';
import '@contracts/ext/loading.ts';

/** Beşiktaş, Ortaköy, along the shore to Karaköy and Eminönü, Sultanahmet, up to Taksim, and round again: sea, squares, narrow streets. */
const STOPS: readonly LatLon[] = [
  [41.0437, 29.0072], [41.0475, 29.0265], [41.0392, 28.9985], [41.0235, 28.9765], [41.0175, 28.9725], [41.0065, 28.9775], [41.0205, 28.9745], [41.0365, 28.985], [41.0525, 28.9875],
];
const CAR = 'egeli-sedan', HOUR = 11, WEATHER: WeatherId = 'clear';
/** Metres per second, and seconds without movement after which the car is put at the next stop: a jam would make the ride lighter than it should be. */
const SPEED = 14, STANDS = 40;

/** Drives the player round the fixed route at a fixed hour and gives everything back afterwards. */
export class Ride {
  readonly #ctx: GameContext;
  #car: Vehicle | undefined;
  #driver: DriverHandle | undefined;
  #next = 1;
  #still = 0;
  #moving = false;
  #restore: (() => Promise<void>) | undefined;
  readonly #waiting: Array<{ ready(): boolean; done(): void; left: number }> = [];

  constructor(ctx: GameContext) {
    this.#ctx = ctx;
  }

  /** Behind the loading screen: the first street, the car, the hour. */
  async prepare(): Promise<void> {
    const { services } = this.#ctx, player = services.get('player'), environment = services.tryGet('environment'), interiors = services.tryGet('interiors'), wanted = services.tryGet('wanted');
    if (interiors?.current) await interiors.leave();
    if (player.vehicle) {
      player.exitVehicle();
      await this.#until(() => !player.vehicle, 5);
    }
    const { x, y, z } = player.position, { yaw, invincible } = player, immune = wanted?.immune ?? false, hour = environment?.timeOfDay ?? HOUR, weather = environment?.weather, auto = environment?.autoWeather, pace = environment?.timeScale;
    this.#restore = async () => {
      if (environment) {
        environment.timeScale = pace!;
        environment.setTime(hour);
        environment.setWeather(weather!, 0);
        if (auto !== undefined) environment.autoWeather = auto;
      }
      await player.teleport([x, y, z], yaw);
      player.invincible = invincible;
      if (wanted) wanted.immune = immune;
    };
    player.invincible = true;
    // A police chase would make another ride of it.
    if (wanted) wanted.immune = true;
    if (environment) {
      environment.setTime(HOUR);
      environment.timeScale = 0;
      environment.setWeather(WEATHER, 0);
      environment.autoWeather = false;
    }
    const at = this.#place(STOPS[0]!);
    await player.teleport({ x: at.x, z: at.z }, at.yaw);
    this.#car = await services.get('vehicles').spawn(CAR, { position: [at.x, at.y + 0.2, at.z], yaw: at.yaw, mode: 'dynamic', tags: ['owned'] });
  }

  /** In front of the player: gets in and drives off. False when there is no way to drive. */
  async begin(): Promise<boolean> {
    const { services } = this.#ctx, player = services.get('player'), car = this.#car!;
    player.enterVehicle(car);
    if (!(await this.#until(() => player.vehicle === car, 10))) return false;
    this.#driver = services.tryGet('drivers')?.drive(car, { style: 'hurried', topSpeed: SPEED, to: this.#goal() });
    return !!this.#driver;
  }

  update(dt: number): void {
    for (const w of [...this.#waiting]) if (w.ready() || (w.left -= dt) < 0) w.done();
    const driver = this.#driver, car = this.#car;
    if (!driver || !car) return;
    this.#still = Math.abs(car.speed) > 0.5 ? 0 : this.#still + dt;
    if (driver.state === 'arrived') this.#onwards();
    else if ((this.#still > STANDS || driver.state === 'stuck') && !this.#moving) void this.#jump();
  }

  /** The car goes, the player stands where they were, the clock runs on. */
  async end(): Promise<void> {
    const { services } = this.#ctx, player = services.get('player');
    this.#driver?.release();
    this.#driver = undefined;
    if (player.vehicle) {
      services.get('vehicles').leave(player);
      await this.#until(() => !player.vehicle, 3);
    }
    if (this.#car) services.get('vehicles').despawn(this.#car);
    this.#car = undefined;
    await this.#restore?.();
  }

  #goal(): [number, number, number] {
    const { x, y, z } = this.#place(STOPS[this.#next % STOPS.length]!);
    return [x, y, z];
  }

  #onwards(): void {
    this.#next++;
    this.#still = 0;
    this.#driver!.setTask({ style: 'hurried', topSpeed: SPEED, to: this.#goal() });
  }

  async #jump(): Promise<void> {
    this.#moving = true;
    const { x, z, yaw } = this.#place(STOPS[this.#next % STOPS.length]!);
    await this.#ctx.services.get('player').teleport({ x, z }, yaw);
    this.#moving = false;
    if (this.#driver) this.#onwards();
  }

  /** On the lane of the nearest road. */
  #place(stop: LatLon): { x: number; y: number; z: number; yaw: number } {
    const { services } = this.#ctx, { x, z } = services.get('world').toLocal(stop), roads = services.tryGet('roads'), near = roads?.nearest(x, z, { mode: 'car', maxDistance: 300 });
    return near ? roads!.sample(near.lane) : { x, y: 0, z, yaw: 0 };
  }

  /** Resolves in a later picture: true as soon as `ready`, false after so many seconds of play. */
  #until(ready: () => boolean, seconds: number): Promise<boolean> {
    return new Promise((answer) => {
      const w = { ready, left: seconds, done: () => {
        this.#waiting.splice(this.#waiting.indexOf(w), 1);
        answer(ready());
      } };
      this.#waiting.push(w);
    });
  }
}
