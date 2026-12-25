import type { MissionWait } from '@contracts/ext/missions.ts';
import type { Missions } from '../missions.ts';
import type { FakeGame, FakeVehicle } from './fake-game.ts';

/** Metres per second: nobody wants to wait for a test. */
const SPEED = 160;

/** Does whatever the mission asks for, the way a very obedient player would. */
export class Autopilot {
  readonly #game: FakeGame;
  readonly #missions: Missions;
  #beat = 0;
  #flight = 0;

  constructor(game: FakeGame, missions: Missions) {
    this.#game = game;
    this.#missions = missions;
  }

  /** One frame: hands first, then the city, then the script. */
  async step(dt: number): Promise<void> {
    const g = this.#game;
    g.time += dt;
    this.#beat++;
    g.pressed.clear();
    const v = g.player.vehicle;
    if (v) v.speed = 0;
    if (g.home && this.#beat % 60 === 59) g.home = null;
    for (const w of this.#missions.waiting) this.#obey(w, dt);
    this.#city(dt);
    this.#missions.tick(dt);
    // Scripts go on in microtasks, some of them several deep.
    await new Promise((done) => setImmediate(done));
  }

  #obey(w: MissionWait, dt: number): void {
    const g = this.#game, { player } = g, at = w.at?.();
    if (w.vehicle && player.vehicle !== (w.vehicle as unknown as FakeVehicle) && (w.kind === 'board' || w.kind === 'race' || w.kind === 'leap')) player.enterVehicle(w.vehicle as unknown as FakeVehicle);
    switch (w.kind) {
      case 'goto': case 'stop': case 'race':
        if (at) this.#move(at, dt, (w.radius ?? 3) * 0.6);
        break;
      case 'use':
        if (at && this.#move(at, dt, 0.4)) void w.use!.use(g as never);
        break;
      case 'alight': player.exitVehicle(); break;
      case 'press': for (const k of w.keys!) g.pressed.add(k); break;
      case 'react': case 'wrestle': g.pressed.add(w.keys![0]!); break;
      case 'event':
        g.camera.yaw += 0.6;
        g.events.emit(w.event as never, { score: 90, total: 90, stop: 'X', line: 'X', picture: null, position: [0, 0, 0] } as never);
        break;
      case 'leap': {
        this.#flight = this.#flight > 1.4 ? 0 : this.#flight + dt;
        const car = player.vehicle!;
        car.wheels[0]!.grounded = this.#flight === 0;
        car.position.x += 30 * dt;
        player.position.x = car.position.x;
        break;
      }
      case 'landing':
        player.grounded = !!at && this.#move(at, dt, 0.5);
        player.position.y = player.grounded ? 0 : 50;
        player.velocity.y = player.grounded ? 0 : -20;
        break;
      default:
        if (this.#missions.active?.id === 'job-tram' && w.kind === 'until' && !player.vehicle) void g.services.tryGet('vehicles')!.spawn('tram-city', { position: [0, 0, 0], yaw: 0 }).then((v) => player.enterVehicle(v as unknown as FakeVehicle));
    }
  }

  /** True on arrival. */
  #move([x, y, z]: readonly [number, number, number], dt: number, near: number): boolean {
    const { player } = this.#game, p = player.vehicle?.position ?? player.position, dx = x - p.x, dz = z - p.z, d = Math.hypot(dx, dz), step = Math.min(Math.max(0, d - near), SPEED * dt);
    if (d > near) {
      p.x += (dx / d) * step;
      p.z += (dz / d) * step;
    }
    p.y = y;
    Object.assign(player.position, p);
    if (player.vehicle) player.vehicle.speed = d > near + 0.01 ? 12 : 0;
    return d <= near + 0.01;
  }

  #city(dt: number): void {
    for (const d of this.#game.drivers) {
      const to = d.task.to ?? (d.task.follow && ([d.task.follow.position.x, 0, d.task.follow.position.z] as const));
      if (!to) continue;
      const p = d.vehicle.position, dx = to[0] - p.x, dz = to[2] - p.z, far = Math.hypot(dx, dz), step = Math.min(far, 30 * dt);
      if (far > 1) Object.assign(p, { x: p.x + (dx / far) * step, z: p.z + (dz / far) * step });
      else d.state = 'arrived';
    }
    // Follows the bride: `until` has no place to go to.
    const lead = [...this.#game.drivers].find((d) => d.task.to), mine = this.#game.player.vehicle;
    if (lead && mine && Math.hypot(lead.vehicle.position.x - mine.position.x, lead.vehicle.position.z - mine.position.z) > 25) this.#move([lead.vehicle.position.x, 0, lead.vehicle.position.z], dt, 20);
  }
}
