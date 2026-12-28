import { beforeEach, describe, expect, it } from 'vitest';
import type { EntityRef } from '@contracts';
import { Stage } from './stage.ts';

let s: Stage;
beforeEach(async () => {
  s = await Stage.create();
  s.test.floor();
  await s.at(0, 0, 0.001);
});

const speed = (): number => Math.hypot(s.player.velocity.x, s.player.velocity.z);

describe('on foot', () => {
  it('starts and stops crisply', () => {
    s.press('move-y+');
    s.run(0.2);
    expect(speed()).toBeGreaterThan(3.2);
    s.release();
    s.run(0.2);
    expect(speed()).toBeLessThan(0.3);
    expect(s.player.position.z).toBeLessThan(-0.6);
  });

  it('reacts in the same frame', () => {
    s.press('move-y+');
    s.run(1 / 60);
    expect(s.player.position.z).toBeLessThan(-0.001);
  });

  it('turns its body into the direction of walking', () => {
    s.press('move-x+');
    s.run(0.35);
    expect(s.player.yaw).toBeCloseTo(-Math.PI / 2, 1);
  });

  it('sprints until out of breath', () => {
    s.press('move-y+', 'sprint');
    s.run(1);
    expect(speed()).toBeCloseTo(7, 1);
    s.run(24);
    expect(s.player.stamina).toBeLessThan(0.4);
    expect(s.player.character.animation).toBe('run');
  });

  it('stands up again when somebody else asks for it', () => {
    s.tap('crouch');
    s.run(0.5);
    expect(s.player.crouching).toBe(true);
    s.player.standUp();
    s.run(0.5);
    expect(s.player.crouching).toBe(false);
  });

  it('forgets a door that was asked for while lying down', () => {
    s.vehicle([2, 0, 0]);
    s.player.knock([0, 2, 1]);
    s.run(0.6);
    s.tap('enter-exit');
    s.run(6);
    expect(s.player.vehicle).toBeNull();
    expect(s.heard).not.toContain('player:boarding');
  });

  it('makes footsteps with the surface below', () => {
    const steps: string[] = [];
    s.events.on('player:footstep', ({ surface }) => steps.push(surface));
    s.press('move-y+');
    s.run(2);
    expect(steps.length).toBeGreaterThan(4);
    expect(steps.length).toBeLessThan(9);
    expect(new Set(steps)).toEqual(new Set(['asphalt']));
  });

  it('jumps, lands and reports both', () => {
    s.tap('jump');
    let top = 0;
    s.run(1.2, () => void (top = Math.max(top, s.player.position.y)));
    expect(top).toBeGreaterThan(0.25);
    expect(s.heard.filter((h) => h === 'player:jumped')).toHaveLength(1);
    expect(s.heard.filter((h) => h === 'player:landed')).toHaveLength(1);
    expect(s.player.health).toBe(100);
  });

  it('climbs a wall of 1.2 m with one press', () => {
    s.test.box([0, 0.6, -4], [6, 1.2, 4]);
    s.press('move-y+');
    s.run(0.35);
    s.tap('jump');
    s.run(1.4);
    s.release();
    expect(s.player.position.y).toBeCloseTo(1.2, 1);
  });

  it('waits for the street below when it stands on it, but not in a room high above the city', async () => {
    s.streets = false;
    s.press('move-y+');
    s.run(1);
    expect(s.player.position.z).toBeCloseTo(0, 2);
    s.release();
    // The homes float 600 m up; the streets below are given up some seconds after the door has closed.
    s.test.box([0, 599.5, 0], [40, 1, 40]);
    await s.at(0, 600, 0);
    s.press('move-y+');
    s.run(1);
    expect(s.player.position.z).toBeLessThan(-3);
    expect(s.player.position.y).toBeCloseTo(600, 1);
  });

  it('stands still while locked', () => {
    const free = s.player.lock('test');
    s.press('move-y+');
    s.run(0.5);
    expect(speed()).toBeLessThan(0.01);
    free();
    s.run(0.5);
    expect(speed()).toBeGreaterThan(3);
  });
});

describe('a boat at the quay', () => {
  it('is boarded with a jump, not by walking into the water', () => {
    s.shore = 1;
    const boat = s.vehicle([2.6, -0.6, 0], { kind: 'boat' });
    s.tap('enter-exit');
    let top = -9, wet = false;
    s.run(1, () => {
      top = Math.max(top, s.player.position.y);
      wet ||= s.player.mode === 'swim';
    });
    expect(s.player.vehicle).toBe(boat);
    expect(wet).toBe(false);
    expect(top).toBeGreaterThan(0.15);
  });
});

describe('harm', () => {
  it('breaks bones from three floors, dies from ten and wakes up at a hospital', async () => {
    await s.at(0, 9, 0);
    s.run(2);
    expect(s.player.health).toBeLessThan(90);
    expect(s.player.alive).toBe(true);
    s.player.health = 100;
    await s.at(0, 32, 0);
    s.run(4);
    expect(s.player.alive).toBe(false);
    expect(s.heard.filter((h) => h === 'player:died')).toHaveLength(1);
    s.run(6);
    await new Promise((r) => setTimeout(r, 5));
    expect(s.player.alive).toBe(true);
    expect(s.player.health).toBe(100);
    expect(s.heard).toContain('player:respawned');
    expect(Math.hypot(s.player.position.x, s.player.position.z)).toBeGreaterThan(100);
  });

  it('is thrown by a car, lies down and gets up again', () => {
    const car = { id: 5, kind: 'vehicle', position: { x: 0, y: 0, z: 3 }, velocity: { x: 0, y: 0, z: -10 }, yaw: 0, tags: new Set() } as unknown as EntityRef;
    s.player.hitBy(car, 80 * 10);
    expect(s.player.health).toBeLessThan(90);
    s.run(0.4);
    expect(s.player.position.z).toBeLessThan(-1.5);
    s.run(4);
    s.press('move-y+');
    s.run(0.5);
    expect(speed()).toBeGreaterThan(3);
  });

  it('survives everything when invincible', () => {
    s.player.invincible = true;
    s.player.damage({ amount: 1000, type: 'explosion' });
    expect(s.player.health).toBe(100);
  });
});

describe('water', () => {
  it('falls in, swims, and climbs the quay', async () => {
    s = await Stage.create();
    s.shore = 5;
    s.test.box([-45, -5, 0], [100, 10, 100]);
    await s.at(3, 0, 0, -Math.PI / 2);
    s.press('move-x+');
    s.run(1.6);
    expect(s.player.mode).toBe('swim');
    s.run(3);
    expect(s.player.position.y).toBeGreaterThan(-1.8);
    expect(s.player.position.y).toBeLessThan(-1.2);
    expect(s.player.position.x).toBeGreaterThan(8);
    s.release();
    s.press('move-x-');
    s.run(12, () => s.player.mode === 'foot' && s.player.position.y > -0.05);
    expect(s.player.mode).toBe('foot');
    expect(s.player.position.y).toBeCloseTo(0, 1);
  });

  it('comes up by himself after a fall, with a key held and the camera looking down', async () => {
    s = await Stage.create();
    s.shore = -100;
    s.bed = 20;
    s.camera.pitch = -0.4;
    await s.at(0, 7, 0);
    s.press('move-y+');
    let deep = 0;
    s.run(6, () => void (deep = Math.min(deep, s.player.position.y)));
    expect(deep).toBeLessThan(-2.2);
    expect(s.player.position.y).toBeGreaterThan(-1.6);
    // Who dives swims where he looks, and comes up when he looks ahead.
    s.press('crouch');
    s.run(1.5);
    s.release('crouch');
    const y = s.player.position.y;
    s.run(1.5);
    expect(s.player.position.y).toBeLessThan(y - 0.2);
    s.camera.pitch = -0.12;
    s.run(12);
    expect(s.player.position.y).toBeGreaterThan(-1.6);
  });

  it('swims up to the wall where the map, in squares of a metre, already shows land', async () => {
    s = await Stage.create();
    s.shore = 5.6;
    s.test.box([-45, -4, 0], [100, 10.6, 100]);
    await s.at(7, -1.4, 0, Math.PI / 2);
    s.camera.yaw = Math.PI / 2;
    s.press('move-y+');
    let lowest = 0;
    s.run(4, () => {
      lowest = Math.min(lowest, s.player.place.y);
      return s.player.grounded && s.player.place.y > 1;
    });
    expect(lowest).toBeGreaterThan(-1.7);
    expect(s.player.place.y).toBeCloseTo(1.3, 1);
  });

  it('climbs out with the button alone, and is told so beside a quay, not out at sea', async () => {
    s = await Stage.create();
    s.shore = 5;
    s.test.box([-45, -4, 0], [100, 10.6, 100]);
    await s.at(20, -1.4, 0);
    s.run(4);
    expect(s.heard).not.toContain('ui:help');
    // The wall is on the left of somebody who looks along it.
    await s.at(5.6, -1.4, 0);
    s.run(3);
    expect(s.heard.filter((n) => n === 'ui:help').length).toBe(1);
    expect(s.player.mode).toBe('swim');
    s.tap('jump');
    s.run(1.5);
    expect(s.player.mode).toBe('foot');
    expect(s.player.position.y).toBeCloseTo(1.3, 1);
  });

  it('leaves a boat onto the quay it lies at, and into the water where there is none', async () => {
    for (const [height, mode] of [[1.6, 'foot'], [-3, 'swim']] as const) {
      s = await Stage.create();
      s.shore = 0;
      s.test.box([-50, height - 5, 0], [100, 10, 100]);
      const boat = s.vehicle([1.4, -0.4, 0], { kind: 'boat' });
      await s.at(mode === 'foot' ? -1.5 : 4, mode === 'foot' ? height : -1.4, 0);
      expect(s.player.enterVehicle(boat, 'driver')).toBe(true);
      s.run(3, () => s.player.vehicle === boat);
      expect(s.player.vehicle).toBe(boat);
      s.tap('enter-exit');
      s.run(3);
      expect(s.player.mode).toBe(mode);
      if (mode === 'foot') expect(s.player.position.y).toBeCloseTo(height, 1);
    }
  });

  it('jumps from the deck of a boat onto a high quay', async () => {
    s = await Stage.create();
    s.shore = 0;
    s.test.box([-50, -2.7, 0], [100, 10, 100]);
    s.test.platform([2.4, 0.4, 6], [1.8, 0.6, 0]);
    await s.at(2, 0.65, 0, Math.PI / 2);
    s.camera.yaw = Math.PI / 2;
    s.press('move-y+', 'jump');
    s.run(2.5, () => s.player.grounded && s.player.position.y > 2);
    expect(s.player.position.y).toBeCloseTo(2.3, 1);
  });

  it('climbs no wall on land that is higher than before', async () => {
    s.test.box([0, 1, -3], [20, 2, 2]);
    await s.at(0, 0, 0);
    for (let k = 0; k < 6; k++) {
      s.press('move-y+', 'jump');
      s.run(0.5);
      s.release('jump');
      s.run(0.5);
    }
    expect(s.player.position.y).toBeLessThan(1);
  });

  it('drowns slowly under water', async () => {
    s = await Stage.create();
    s.shore = -100;
    s.bed = 20;
    await s.at(0, -0.5, 0);
    s.press('crouch');
    s.run(25);
    expect(s.player.health).toBe(100);
    s.run(20);
    expect(s.player.health).toBeLessThan(100);
  });
});

describe('parachute', () => {
  it('opens in a long fall and lands without harm', async () => {
    await s.at(0, 200, 0);
    s.run(1.5);
    expect(s.heard).toContain('ui:help');
    s.tap('jump');
    s.run(1);
    expect(s.player.mode).toBe('parachute');
    s.run(8);
    expect(s.player.position.z).toBeLessThan(-50);
    // In circles, to stay over the floor of the test.
    s.press('move-x+');
    s.run(60, () => s.player.mode === 'foot');
    expect(s.player.mode).toBe('foot');
    expect(s.player.position.y).toBeCloseTo(0, 1);
    expect(s.player.health).toBe(100);
  });
});

describe('vehicles', () => {
  it('walks to the door, sits, drives and gets out', () => {
    const car = s.vehicle([3, 0, 0]);
    s.tap('enter-exit');
    s.run(8, () => s.player.mode === 'vehicle');
    expect(s.player.vehicle).toBe(car);
    expect(car.occupants.get('driver')).toBe(s.player);
    expect(s.doors).toEqual(['door.fl 1', 'door.fl 0']);
    s.press('throttle+', 'move-y+');
    s.run(0.2);
    s.release();
    s.tap('enter-exit');
    s.run(1.4);
    expect(s.player.mode).toBe('foot');
    // The free place the vehicles service has found, not where the clip ends.
    expect(s.player.position.x).toBeCloseTo(1.4, 1);
    expect(s.doors.slice(2)).toEqual(['door.fl 1', 'door.fl 0']);
    expect(s.player.position.y).toBeCloseTo(0, 1);
    expect(s.player.body.isEnabled()).toBe(true);
  });

  it('carries the picture smoothly to the seat: only the clip may move the origin at once', () => {
    s.vehicle([3, 0, 0]);
    s.tap('enter-exit');
    let last = { ...s.player.position }, jumps = 0;
    s.run(8, () => {
      if (s.player.mode === 'vehicle') return true;
      const p = s.player.position;
      if (Math.hypot(p.x - last.x, p.z - last.z) > 0.2) jumps++;
      last = { ...p };
    });
    expect(jumps).toBe(1);
  });

  it('pulls the driver out before taking the wheel', () => {
    const driver = { id: 9, kind: 'npc', tags: new Set() } as unknown as EntityRef, car = s.vehicle([3, 0, 0], { driver }), phases: string[] = [];
    let stood = false;
    s.events.on('player:boarding', ({ phase }) => phases.push(phase));
    s.tap('enter-exit');
    s.run(8, () => {
      if (phases.at(-1) === 'steal' && s.player.character.animation === 'pickup') stood = true;
      return s.player.mode === 'vehicle';
    });
    expect(phases).toEqual(['walk', 'steal', 'enter']);
    expect(stood).toBe(true);
    expect(car.occupants.get('driver')).toBe(s.player);
  });

  it('does not run against a wall in front of the door for long', () => {
    s.vehicle([4.5, 0, 0]);
    s.test.box([2, 1.5, 0], [0.3, 3, 9]);
    s.tap('enter-exit');
    const phases: string[] = [];
    s.events.on('player:boarding', ({ phase }) => phases.push(phase));
    s.run(3);
    expect(phases.at(-1)).toBe('cancelled');
    expect(s.player.mode).toBe('foot');
  });

  it('changes its mind when the player walks away', () => {
    s.vehicle([4.5, 0, 0]);
    s.tap('enter-exit');
    s.run(0.15);
    s.press('move-x-');
    s.run(1);
    expect(s.player.mode).toBe('foot');
    expect(s.player.position.x).toBeLessThan(-1);
  });

  it('takes the hands off the wheel when it dies at it', async () => {
    const car = s.vehicle([3, 0, 0]);
    s.tap('enter-exit');
    s.run(8, () => s.player.mode === 'vehicle');
    s.press('throttle+');
    s.run(0.2);
    expect(car.controls.throttle).toBe(1);
    s.player.damage({ amount: 500, type: 'bullet' });
    expect(car.controls.throttle).toBe(0);
    s.run(1);
    expect(car.controls.throttle).toBe(0);
    s.run(5);
    await new Promise((r) => setTimeout(r, 5));
    expect(s.player.mode).toBe('foot');
    expect(car.occupants.size).toBe(0);
  });

  it('is put out when the seat is lost', () => {
    const car = s.vehicle([3, 0, 0]);
    s.tap('enter-exit');
    s.run(8, () => s.player.mode === 'vehicle');
    (car.occupants as Map<string, EntityRef>).clear();
    s.run(2);
    expect(s.player.mode).toBe('foot');
    expect(s.player.vehicle).toBeNull();
  });
});

describe('activities', () => {
  it('sits still and stands up in front of the seat', () => {
    s.test.box([0, 0.225, -3], [1.6, 0.45, 0.4]);
    const sitting = s.player.beginActivity('bench', { position: [0, 0, -2.75], yaw: Math.PI, animation: 'sit' });
    s.press('move-y+');
    s.run(1);
    expect(s.player.mode).toBe('activity');
    expect(s.player.position.z).toBeCloseTo(-2.75, 3);
    s.release();
    sitting.end();
    s.run(0.3);
    expect(s.player.mode).toBe('foot');
    expect(s.player.position.z).toBeGreaterThan(-2.4);
    sitting.end();
    expect(s.player.mode).toBe('foot');
  });
});
