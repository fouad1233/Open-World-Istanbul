/** The real player at the wheel: keys in, movement out. */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { PlayerService } from '@contracts';
import type { VehicleActor } from './actor.ts';
import { Keys, openYard, type TestYard } from './yard.ts';

let keys: Keys, yard: TestYard, player: PlayerService, car: VehicleActor;
beforeEach(async () => {
  keys = new Keys();
  yard = await openYard({ player: true, more: [keys.module] });
  player = yard.ctx.services.get('player');
  car = await yard.vehicles.spawn('sedan', { position: [2.2, 0, 0], yaw: 0, mode: 'parked' });
  yard.run(0.3);
});
afterEach(() => yard.kernel.dispose());

describe('the player', () => {
  it('gets in, drives, brakes, gets out and walks away', () => {
    keys.tap('enter-exit');
    let waited = 0;
    yard.run(6, () => (player.vehicle ? undefined : (waited += 1 / 60)));
    expect(player.vehicle).toBe(car);
    expect(waited).toBeLessThan(4);
    expect(car.driver?.kind).toBe('player');
    keys.axes = { throttle: 1 };
    yard.run(4);
    expect(car.speed * 3.6).toBeGreaterThan(35);
    expect(player.position.z).toBeCloseTo(car.position.z, 0);
    keys.axes = { throttle: 0.4, steer: 1 };
    const yaw = car.yaw;
    yard.run(1);
    // Right = negative turn.
    expect(Math.sin(car.yaw - yaw)).toBeLessThan(-0.2);
    // The brake becomes reverse when it stands: let go in time.
    keys.axes = { brake: 1 };
    yard.run(6, () => (car.speed < 0.5 ? (keys.axes = {}) : undefined));
    expect(Math.abs(car.speed)).toBeLessThan(1.5);
    keys.tap('enter-exit');
    yard.run(4);
    expect(player.vehicle).toBeNull();
    expect(car.driver).toBeNull();
    const d = Math.hypot(player.position.x - car.position.x, player.position.z - car.position.z);
    expect(d).toBeGreaterThan(1.1);
    expect(d).toBeLessThan(2.5);
    expect(Math.abs(player.position.y)).toBeLessThan(0.15);
    yard.run(6);
    expect(car.mode).toBe('parked');
  });

  it('runs into a parked car without harm to either', async () => {
    await player.teleport([5.2, 0, -0.4], Math.PI / 2);
    let hurt = 0;
    yard.ctx.events.on('player:damaged', () => hurt++);
    // Without a camera forward is where the body looks: west, at the door.
    keys.axes = { 'move-y': 1 };
    yard.run(3);
    keys.axes = {};
    expect(hurt).toBe(0);
    expect(player.position.x).toBeLessThan(3.7);
    expect(player.position.x).toBeGreaterThan(3.2);
    expect(player.character.animation).not.toBe('knockdown');
    expect(Math.hypot(car.position.x - 2.2, car.position.z)).toBeLessThan(0.1);
    expect(car.health).toBe(1000);
    // The same right after getting out, when body and door are closest.
    keys.tap('enter-exit');
    yard.run(6);
    keys.tap('enter-exit');
    yard.run(2);
    Object.assign(player, { yaw: player.position.x > car.position.x ? Math.PI / 2 : -Math.PI / 2 });
    keys.axes = { 'move-y': 1, 'move-x': 0.4 };
    yard.run(2);
    expect(hurt).toBe(0);
    expect(player.character.animation).not.toBe('knockdown');
  });

  it('gets out onto a hill, not into the air', async () => {
    yard.ctx.services.get('physics').addStatic([{ shape: 'box', center: [0, 40, 0], halfExtents: [30, 40, 30] }], { position: [500, 0, 0], yaw: 0 });
    const high = await yard.vehicles.spawn('sedan', { position: [502.2, 80, 0], yaw: 0, mode: 'parked' });
    await player.teleport([500, 80, 0], 0);
    yard.run(0.3);
    keys.tap('enter-exit');
    yard.run(5);
    expect(player.vehicle).toBe(high);
    keys.tap('enter-exit');
    yard.run(0.2);
    // The clip for climbing out, not a jump.
    expect(player.character.animation).toBe('exit-car');
    yard.run(2);
    expect([player.grounded, player.character.animation]).toEqual([true, 'idle']);
    expect(player.position.y).toBeCloseTo(80, 1);
  });

  it('is thrown from a motorcycle that hits a wall', async () => {
    yard.ctx.services.get('physics').addStatic([{ shape: 'box', center: [0, 0.25, -40], halfExtents: [8, 0.25, 0.5] }], { position: [30, 0, 0], yaw: 0 });
    const moto = await yard.vehicles.spawn('moto', { position: [30, 0, 0], yaw: 0 });
    await player.teleport([29, 0, 0]);
    keys.tap('enter-exit');
    yard.run(4);
    expect(player.vehicle).toBe(moto);
    const health = player.health;
    keys.axes = { throttle: 1 };
    let far = 0;
    yard.run(6, () => {
      if (!player.vehicle) keys.axes = {};
      far = Math.min(far, player.position.z);
    });
    expect(player.vehicle).toBeNull();
    expect(player.health).toBeLessThan(health);
    // Over the wall.
    expect(far).toBeLessThan(-42);
  });

  it('jumps out high in the air, unhurt, and opens the parachute', () => {
    keys.tap('enter-exit');
    yard.run(5);
    expect(player.vehicle).toBe(car);
    car.place([0, 240, 0], 0, [0, 0, -45]);
    yard.run(0.2);
    keys.tap('enter-exit');
    yard.run(0.1);
    expect(player.vehicle).toBeNull();
    expect(player.mode).toBe('foot');
    expect(Math.hypot(player.velocity.x, player.velocity.z)).toBeGreaterThan(20);
    yard.run(1.6);
    keys.tap('jump');
    yard.run(0.2);
    expect(player.mode).toBe('parachute');
    expect(player.health).toBe(100);
    yard.run(90, () => undefined, 30);
    expect(player.mode).toBe('foot');
    expect(player.health).toBeGreaterThan(95);
    expect(player.character.animation).toBe('idle');
  });

  it('does not survive the explosion of the own car', () => {
    keys.tap('enter-exit');
    yard.run(5);
    expect(player.vehicle).toBe(car);
    let dead = false;
    yard.ctx.events.on('player:died', () => (dead = true));
    car.explode();
    yard.run(0.2);
    expect(dead).toBe(true);
  });
});
