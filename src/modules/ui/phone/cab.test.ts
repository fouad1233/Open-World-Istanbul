import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import type { GameContext, Interactable, Vec3 } from '@contracts';
import type { DriverTask } from '@contracts/ext/drivers.ts';
import { Cab } from './cab.ts';

/** One straight street along x, a player beside it, a driver who drives straight at the goal. */
function town() {
  const handlers = new Map<string, (p: never) => void>(), said: string[] = [], items: Interactable[] = [];
  const player = { kind: 'player', position: { x: 0, y: 0, z: 6 }, mode: 'foot', vehicle: null as unknown, exitVehicle() { leave(); }, enterVehicle(v: Car, seat: string) { player.vehicle = v; player.mode = 'vehicle'; send('vehicle:entered', { vehicle: v, who: player, seat }); return true; }, teleport: async (to: Vec3) => { Object.assign(car.position, { x: to[0], z: to[2] }); } };
  const position = { x: 0, y: 0, z: 0 }, seats = [{ id: 'driver', role: 'driver', position: [-0.4, 0, -0.2] }, { id: 'front', role: 'passenger', position: [0.4, 0, -0.2] }, { id: 'rear-left', role: 'passenger', position: [-0.4, 0, 0.8] }, { id: 'rear-right', role: 'passenger', position: [0.4, 0, 0.8] }];
  const car = { id: 3, alive: true, position, speed: 0, controls: { horn: false }, indicators: 'off', driver: {}, occupants: new Map([['driver', {}]]), def: { class: 'taxi', kind: 'car', seats }, place(to: Vec3) { Object.assign(position, { x: to[0], z: to[2] }); } };
  type Car = typeof car;
  const all = new Set<Car>();
  let goal: Vec3 | null = null, money = 5000;
  const handle = { state: 'driving', get remaining() { return goal ? Math.abs(goal[0] - position.x) : Infinity; }, setTask(t: DriverTask) { goal = t.to ? [...t.to] as Vec3 : null; handle.state = 'driving'; }, release() { goal = null; } };
  const send = (event: string, payload: object): void => handlers.get(event)?.(payload as never);
  const leave = (): void => { const v = player.vehicle; player.vehicle = null; player.mode = 'foot'; send('vehicle:left', { vehicle: v, who: player }); };
  const services: Record<string, unknown> = {
    player, ui: { t: (x: { tr: string }) => x.tr, money: (n: number) => `${n} ₺` }, drivers: { drive: (_: Car, t: DriverTask) => (handle.setTask(t), handle), driverOf: () => null },
    vehicles: { all, nearest: () => null, spawn: async (_: string, at: { position: Vec3 }) => { car.place(at.position); all.add(car); return car; }, despawn: (v: Car) => all.delete(v) },
    roads: { nearest: (x: number) => ({ point: [x, 0, 0], lane: { edge: 0, direction: 1, lane: 0, s: x }, edge: { name: 'Cadde' } }), edgesNear: () => [0], edge: () => ({ class: 'secondary', length: 340, lanesForward: 1, lanesBackward: 0 }), sample: (l: { s: number }) => ({ x: l.s, y: 0, z: 0, yaw: 0 }), route: () => ({ length: 170 }) },
    economy: { spend: (n: number) => (n > money ? false : ((money -= n), true)) }, interaction: { add: (i: Interactable) => (items.push(i), () => void items.splice(items.indexOf(i), 1)) }, wanted: { level: 0, crime: vi.fn() },
    world: { toLatLon: () => [41, 29] }, environment: { timeOfDay: 12, setTime: vi.fn() },
  };
  const ctx = { events: { on: (e: string, f: never) => (handlers.set(e, f), () => {}), emit: (e: string, p: { text?: { tr: string } }) => e === 'ui:subtitle' && said.push(p.text!.tr) }, services: { tryGet: (id: string) => services[id], get: (id: string) => services[id], has: (id: string) => id in services }, log: () => ({ warn() {} }) } as unknown as GameContext;
  const cab = new Cab(ctx);
  const run = (seconds: number): void => {
    for (let t = 0; t < seconds; t += 0.1) {
      const d = goal ? goal[0] - position.x : 0;
      car.speed = goal && Math.abs(d) > 1 ? 12 : 0;
      position.x += Math.sign(d) * car.speed * 0.1;
      if (goal && !car.speed) handle.state = 'arrived';
      cab.update(0.1);
    }
  };
  return { cab, run, items, car, player, said, services, money: () => money, setMoney: (n: number) => (money = n), leave, send };
}

beforeEach(() => void vi.useFakeTimers());
afterEach(() => void vi.useRealTimers());

it('call, get in at the back, ride, pay', async () => {
  const t = town();
  expect(await t.cab.call()).toBeNull();
  expect(t.cab.state).toBe('coming');
  expect(t.cab.eta).toBeGreaterThan(5);
  t.run(20);
  expect(t.cab.state).toBe('waiting');
  await t.items[0]!.use({} as GameContext);
  expect(t.cab.state).toBe('aboard');
  expect(t.items).toHaveLength(0);
  expect(t.cab.go({ name: { tr: 'Taksim', en: 'Taksim' }, x: 3000, z: 0 })).toBe(true);
  t.run(100);
  expect(t.cab.state).toBe('riding');
  expect(t.cab.driven).toBeGreaterThan(1000);
  t.run(170);
  expect(t.cab.state).toBe('arrived');
  const { fare } = t.cab;
  expect(fare).toBeGreaterThanOrEqual(210);
  expect(t.cab.pay(0.1)).toBe(true);
  expect(5000 - t.money()).toBe(Math.round(fare * 1.1));
  expect(t.cab.state).toBe('none');
  expect(t.player.mode).toBe('foot');
});

it('is not here yet while it only stands at a light beside the player; once here it stays and blinks', async () => {
  const t = town();
  await t.cab.call();
  t.car.position.x = 5;
  t.car.speed = 0;
  t.cab.update(0.1);
  expect(t.cab.state).toBe('coming');
  expect(t.items).toHaveLength(0);
  t.run(5);
  expect(t.cab.state).toBe('waiting');
  expect(Math.hypot(t.items[0]!.position.x - t.car.position.x, t.items[0]!.position.z - t.car.position.z)).toBeLessThan(0.1);
  t.car.indicators = 'off';
  t.run(0.2);
  expect(t.car.indicators).toBe('hazard');
});

it('skipping costs the whole way and moves the clock', async () => {
  const t = town();
  await t.cab.call();
  t.run(20);
  await t.items[0]!.use({} as GameContext);
  t.cab.go({ name: { tr: 'Levent', en: 'Levent' }, x: 9000, z: 0 });
  t.run(1);
  await t.cab.skip();
  expect(t.cab.state).toBe('arrived');
  expect(t.cab.fare).toBeGreaterThan(400);
  expect((t.services.environment as { setTime: unknown }).setTime).toHaveBeenCalled();
});

it('no money: the driver calls the police; getting out early costs the way so far, once', async () => {
  const t = town();
  await t.cab.call();
  t.run(20);
  await t.items[0]!.use({} as GameContext);
  t.cab.go(null);
  t.run(5);
  t.setMoney(10);
  t.leave();
  expect((t.services.wanted as { crime: unknown }).crime).toHaveBeenCalledTimes(1);
  expect(t.cab.state).toBe('none');
});

it('taking the wheel ends the ride, wanted people get no taxi', async () => {
  const t = town();
  await t.cab.call();
  t.run(20);
  t.send('vehicle:entered', { vehicle: t.car, who: t.player, seat: 'driver' });
  expect(t.cab.state).toBe('none');
  (t.services.wanted as { level: number }).level = 2;
  expect((await t.cab.call())?.tr).toContain('Polis');
});
