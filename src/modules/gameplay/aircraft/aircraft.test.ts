import RAPIER from '@dimforge/rapier3d-compat';
import { beforeAll, describe, expect, it } from 'vitest';
import { Group, Object3D } from 'three/webgpu';
import type { InputService, ModelBuilderApi, ModelInstance, Vehicle, VehicleDef } from '@contracts';
import { HIDDEN_SCALE, highWingTrainer, newsHelicopter } from '@kit/aircraft/index.ts';
import { buildModel } from '@kit/model/index.ts';
import { HelicopterController } from './helicopter-controller.ts';
import { lesson } from './lesson.ts';
import { MovingParts } from './moving-parts.ts';
import { PlaneController } from './plane-controller.ts';
import { emptyReadout, read } from './readout.ts';
import { Bench, HELICOPTER_DEF, JET_DEF, SEAPLANE_DEF, TAIL_WHEEL_DEF, TRAINER, TRAINER_DEF, type Placement } from './test-bench.ts';

const DEG = Math.PI / 180;
const KMH = 3.6;

beforeAll(() => RAPIER.init());

const plane = (def: VehicleDef, at?: Placement, sea = false) => new Bench(def, (v, s) => new PlaneController(v, s), at, sea);
const helicopter = (at?: Placement) => new Bench(HELICOPTER_DEF, (v, s) => new HelicopterController(v, s), at);
const air = (c: PlaneController) => c.dynamics.flow.speed * KMH;

/** Full throttle, pulls at `rotate` km/h; ends 15 m up. */
function takeOff(b: Bench<PlaneController>, rotate: number, pull = 0.5): { run: number; seconds: number } {
  const c = b.vehicle.controls;
  let run = NaN;
  c.throttle = 1;
  const seconds = b.run(60, (p) => {
    c.pitch = air(p) > rotate ? pull : 0;
    if (Number.isNaN(run) && p.height > 0.4) run = -p.frame.origin.z;
    return p.height > 15;
  });
  c.pitch = 0;
  return { run, seconds };
}

describe('trainer plane', () => {
  it('rests on its wheels without creeping', () => {
    const b = plane(TRAINER_DEF);
    b.run(10);
    const f = b.craft.frame;
    expect(Math.abs(f.origin.y)).toBeLessThan(0.05);
    expect(Math.hypot(f.origin.x, f.origin.z)).toBeLessThan(0.05);
    expect(Math.abs(f.pitch)).toBeLessThan(1 * DEG);
  });

  it('leaves the runway after the run of a real four-seater, 200 to 400 m', () => {
    const b = plane(TRAINER_DEF), { run } = takeOff(b, 98);
    expect(run).toBeGreaterThan(200);
    expect(run).toBeLessThan(400);
  });

  it('climbs 3 to 5.5 m/s at full throttle without losing its speed', () => {
    const b = plane(TRAINER_DEF);
    takeOff(b, 98);
    b.vehicle.controls.pitch = 1;
    b.run(10);
    const from = b.craft.frame.origin.y;
    b.run(20);
    const rate = (b.craft.frame.origin.y - from) / 20;
    expect(rate).toBeGreaterThan(3);
    expect(rate).toBeLessThan(5.5);
    expect(air(b.craft)).toBeGreaterThan(TRAINER.stallSpeedKmh * 1.15);
    expect(b.craft.dynamics.buffet).toBeLessThan(0.05);
  });

  it('reaches its top speed within 7 % and holds its height with the stick let go', () => {
    const b = plane(TRAINER_DEF, { y: 300, speed: 50 });
    b.vehicle.controls.throttle = 1;
    b.run(120);
    expect(Math.abs(air(b.craft) / TRAINER.topSpeedKmh - 1)).toBeLessThan(0.07);
    expect(Math.abs(b.craft.frame.origin.y - 300)).toBeLessThan(12);
  });

  it('turns at 45 degrees of bank without losing height, and levels itself when let go', () => {
    const b = plane(TRAINER_DEF, { y: 300, speed: 50 }), c = b.vehicle.controls;
    c.throttle = 1;
    b.run(10);
    const from = b.craft.frame.origin.y;
    c.roll = 0.75;
    b.run(6);
    const start = b.craft.frame.yaw;
    b.run(4);
    const rate = -(b.craft.frame.yaw - start) / 4, v = b.craft.dynamics.flow.speed;
    expect(b.craft.frame.roll).toBeCloseTo(45 * DEG, 1);
    // Clean turn: g tan(bank) / v.
    expect(rate / (9.81 / v)).toBeGreaterThan(0.85);
    expect(rate / (9.81 / v)).toBeLessThan(1.15);
    expect(Math.abs(b.craft.dynamics.flow.slip)).toBeLessThan(4 * DEG);
    c.roll = 0;
    b.run(4);
    expect(Math.abs(b.craft.frame.roll)).toBeLessThan(2 * DEG);
    expect(Math.abs(b.craft.frame.origin.y - from)).toBeLessThan(8);
  });

  it('shakes before it stalls, stalls near its stall speed and comes back when the stick is let go', () => {
    const b = plane(TRAINER_DEF, { y: 800, speed: 36 }), c = b.vehicle.controls;
    b.craft.engine.lever = b.craft.engine.power = 0;
    c.brake = 1;
    let shook = NaN, stalled = NaN;
    // Below 1.25 times the stall speed the assistant lets the nose sink; a pilot who holds the height himself does stall.
    b.craft.assisted = false;
    let trim = 0;
    b.run(60, (p) => {
      const sink = -p.frame.velocity.y;
      trim += (0.1 * sink) / 60;
      c.pitch = Math.max(-1, Math.min(1, trim + 0.15 * sink));
      const d = p.dynamics;
      if (Number.isNaN(shook) && d.buffet > 0.15) shook = air(p);
      if (Number.isNaN(stalled) && d.stall > 0.3) stalled = air(p);
      return d.stall > 0.6;
    });
    expect(shook).toBeGreaterThan(stalled);
    expect(stalled / TRAINER.stallSpeedKmh).toBeGreaterThan(0.75);
    expect(stalled / TRAINER.stallSpeedKmh).toBeLessThan(1.08);
    expect(read(b.craft, emptyReadout()).stalled).toBe(true);

    const from = b.craft.frame.origin.y;
    b.craft.assisted = true;
    Object.assign(c, { pitch: 0, brake: 0, throttle: 1 });
    b.run(12);
    expect(b.craft.dynamics.stall).toBeLessThan(0.05);
    expect(Math.abs(b.craft.frame.velocity.y)).toBeLessThan(1);
    expect(from - b.craft.frame.origin.y).toBeLessThan(150);
  });

  it('flares by itself, touches softly and rolls out in 120 to 260 m', () => {
    const b = plane(TRAINER_DEF, { y: 40, speed: 33 }), c = b.vehicle.controls;
    b.craft.dynamics.flaps = 3;
    c.brake = 1;
    let sink = 0;
    const flight = b.run(60, (p) => {
      c.pitch = -0.2;
      if (!p.grounded) sink = -p.frame.velocity.y;
      return p.grounded;
    });
    expect(flight).toBeLessThan(40);
    expect(sink).toBeLessThan(1.8);
    c.pitch = 0;
    const touch = b.craft.frame.origin.z;
    b.run(40, (p) => p.speed < 0.3);
    const roll = touch - b.craft.frame.origin.z;
    expect(roll).toBeGreaterThan(120);
    expect(roll).toBeLessThan(260);
    expect(b.vehicle.health).toBe(1000);
  });

  it('glides down safely and lands by itself when the power is off and nobody holds the stick', () => {
    for (const flaps of [0, 3]) {
      const b = plane(TRAINER_DEF, { y: 200, speed: 45 }), stall = TRAINER.stallSpeedKmh;
      b.vehicle.controls.brake = 1;
      b.craft.dynamics.flaps = flaps;
      let slowest = Infinity, sink = 0;
      b.run(120, (p) => {
        if (p.height < 0.25) return true;
        if (p.height > 10) slowest = Math.min(slowest, air(p));
        sink = -b.vehicle.body.linvel().y;
      });
      expect(slowest).toBeGreaterThan(stall * (flaps ? 0.85 : 1.1));
      expect(sink).toBeLessThan(2.2);
      b.run(20);
      expect(b.vehicle.health).toBe(1000);
      expect(Math.abs(b.vehicle.body.linvel().z)).toBeLessThan(0.5);
    }
  });

  it('lands by itself without power also when it is as slow as a paramotor', () => {
    const slow = { ...TRAINER_DEF, physics: { ...TRAINER, mass: 230, thrust: 850, wingArea: 30, wingSpan: 10, stallSpeedKmh: 26, topSpeedKmh: 68, pitchRate: 0.55, rollRate: 0.8 } } as VehicleDef;
    const b = plane(slow, { y: 60, speed: 10 });
    b.vehicle.controls.brake = 1;
    b.run(90);
    expect(b.craft.height).toBeLessThan(0.1);
    expect(b.vehicle.health).toBeGreaterThan(900);
  });

  it('is caught before the ground when the stick stays pushed without power', () => {
    const b = plane(TRAINER_DEF, { y: 120, speed: 34 }), c = b.vehicle.controls;
    c.brake = 1;
    c.pitch = -1;
    let sink = 0;
    b.run(60, (p) => {
      if (!p.grounded) sink = -p.frame.velocity.y;
      return p.grounded;
    });
    expect(b.craft.grounded).toBe(true);
    expect(sink).toBeLessThan(2.2);
    expect(b.vehicle.health).toBe(1000);
  });

  it('keeps to the runway in an 8 m/s cross wind', () => {
    const b = plane(TRAINER_DEF);
    b.sky.wind.x = 8;
    const { run } = takeOff(b, 105);
    expect(run).toBeLessThan(450);
    expect(Math.abs(b.craft.frame.roll)).toBeLessThan(12 * DEG);
  });

  it('keeps to the runway with its small wheel under the tail as well', () => {
    const b = plane(TAIL_WHEEL_DEF);
    b.sky.wind.x = 3;
    takeOff(b, 105);
    expect(Math.abs(b.craft.frame.origin.x)).toBeLessThan(12);
  });

  it.each([['nose', TRAINER_DEF], ['tail', TAIL_WHEEL_DEF]])('steers to the right on the ground with its %s wheel', (_, def) => {
    const b = plane(def), c = b.vehicle.controls;
    c.throttle = 0.35;
    b.run(1);
    c.throttle = 0;
    c.steer = 1;
    b.run(8);
    expect(b.craft.frame.yaw).toBeLessThan(-0.5);
    expect(Math.abs(b.craft.frame.roll)).toBeLessThan(8 * DEG);
  });

  it('gives the same path at 30 and 60 pictures per second, and nearly the same with other steps', () => {
    const fly = (fps: number, step = 1 / 60) => {
      const b = plane(TRAINER_DEF, { y: 200, speed: 50 }), c = b.vehicle.controls;
      b.fixedDt = step;
      c.throttle = 1;
      b.run(20, (_, t) => {
        c.roll = t > 4 && t < 9 ? 0.6 : 0;
        c.pitch = t > 11 && t < 15 ? 0.4 : 0;
      }, fps);
      const { x, y, z } = b.craft.frame.origin;
      return [x, y, z] as const;
    };
    const far = (a: readonly number[], b: readonly number[]) => Math.hypot(a[0]! - b[0]!, a[1]! - b[1]!, a[2]! - b[2]!);
    const at60 = fly(60);
    // The stick moves with the picture, up to one picture later.
    expect(far(fly(30), at60)).toBeLessThan(6);
    expect(far(fly(60, 1 / 120), at60)).toBeLessThan(12);
  });

  it('loses a wing in a strike, pulls to that side, and is whole again after a repair', () => {
    const b = plane(TRAINER_DEF, { y: 400, speed: 50 }), f = b.craft.frame;
    b.run(1);
    b.craft.strike([f.origin.x + 5, f.origin.y + 2, f.origin.z], 6000);
    b.vehicle.health = 600;
    expect(b.craft.dynamics.health.right).toBeLessThan(0.6);
    expect(b.craft.dynamics.health.left).toBe(1);
    b.craft.assisted = false;
    b.run(1.5);
    expect(f.roll).toBeGreaterThan(8 * DEG);
    b.vehicle.health = 1000;
    b.run(0.1);
    expect(b.craft.dynamics.health.right).toBe(1);
  });

  it('is hurt by a hard landing and glides when the engine is shot', () => {
    const hard = plane(TRAINER_DEF, { y: 3, speed: 5 });
    hard.run(3);
    expect(hard.vehicle.health).toBeLessThan(900);

    const b = plane(TRAINER_DEF, { y: 500, speed: 45 });
    b.vehicle.health = 150;
    b.vehicle.controls.throttle = 1;
    b.vehicle.controls.pitch = -0.2;
    b.run(5);
    const { x, y, z } = b.craft.frame.origin;
    b.run(20);
    const o = b.craft.frame.origin, glide = Math.hypot(o.x - x, o.z - z) / (y - o.y);
    expect(b.craft.engine.failed).toBe(true);
    expect(glide).toBeGreaterThan(6);
    expect(glide).toBeLessThan(16);
  });

  it('is not flipped by a spin of the stick at any speed', () => {
    const b = plane(TRAINER_DEF, { y: 900, speed: 45 }), c = b.vehicle.controls;
    c.throttle = 1;
    let fastest = 0;
    b.run(60, (p, t) => {
      Object.assign(c, { pitch: Math.sin(t * 1.9), roll: Math.sin(t * 2.7 + 1), yaw: Math.sin(t * 1.1) });
      fastest = Math.max(fastest, Math.hypot(p.frame.spin.x, p.frame.spin.y, p.frame.spin.z));
      return p.height < 20;
    });
    expect(fastest).toBeLessThan(4);
    expect(Number.isFinite(b.craft.frame.origin.y)).toBe(true);
  });
});

describe('left alone', () => {
  it('goes to sleep on its wheels or skids once the engine has stopped', () => {
    for (const b of [plane(TRAINER_DEF), helicopter()]) {
      b.run(8);
      Object.assign(b.vehicle, { driver: null, engineOn: false });
      b.run(14);
      expect(b.vehicle.mode).toBe('parked');
    }
  });
});

describe('other planes', () => {
  it('seaplane floats level, gets off the water within 700 m and lands on it again', () => {
    const b = plane(SEAPLANE_DEF, { y: 0.3 }, true), c = b.vehicle.controls;
    b.run(8);
    expect(Math.abs(b.craft.frame.pitch)).toBeLessThan(3 * DEG);
    expect(b.craft.water.load).toBeCloseTo(1, 1);
    const { run } = takeOff(b, 100, 0.8);
    expect(run).toBeLessThan(700);
    Object.assign(c, { throttle: 0, brake: 1 });
    b.run(90, (p) => {
      c.pitch = p.grounded ? 0 : -0.25;
      return p.grounded && p.speed < 2;
    });
    expect(b.craft.speed).toBeLessThan(2);
    expect(b.craft.frame.up.y).toBeGreaterThan(0.98);
    expect(b.vehicle.health).toBe(1000);
  });

  it('jet reaches its top speed within 7 % and folds its wheels', () => {
    const b = plane(JET_DEF, { y: 500, speed: 120 }), k = JET_DEF.physics;
    b.vehicle.controls.throttle = 1;
    b.craft.gearDown = false;
    b.run(150);
    expect(b.craft.dynamics.gearOut).toBe(0);
    expect(Math.abs(air(b.craft) / (k.type === 'plane' ? k.topSpeedKmh : 0) - 1)).toBeLessThan(0.07);
  });
});

describe('helicopter', () => {
  it('stands still on its skids, then lifts off when the rotor is up to speed', () => {
    const b = helicopter(), c = b.vehicle.controls;
    c.collective = 1;
    b.run(3);
    expect(b.craft.height).toBeLessThan(0.3);
    b.run(8);
    expect(b.craft.height).toBeGreaterThan(15);
  });

  it('hangs in the air with both hands off, in calm air and in 10 m/s of wind', () => {
    const b = helicopter({ y: 60 });
    b.run(6);
    Object.assign(b.sky.wind, { x: 8, z: -6 });
    b.run(10);
    const { x, y, z } = b.craft.frame.origin;
    b.run(20);
    const o = b.craft.frame.origin;
    expect(Math.hypot(o.x - x, o.z - z)).toBeLessThan(0.5);
    expect(Math.abs(o.y - y)).toBeLessThan(0.3);
    expect(Math.abs(b.craft.frame.roll)).toBeLessThan(10 * DEG);
  });

  it('reaches its top speed within 7 % and comes to a stop by itself', () => {
    const b = helicopter({ y: 100 }), c = b.vehicle.controls;
    c.pitch = -1;
    b.run(70);
    expect(Math.abs((b.craft.airspeed * KMH) / 240 - 1)).toBeLessThan(0.07);
    expect(Math.abs(b.craft.frame.origin.y - 100)).toBeLessThan(10);
    c.pitch = 0;
    b.run(25);
    expect(Math.hypot(b.craft.frame.velocity.x, b.craft.frame.velocity.z)).toBeLessThan(0.5);
  });

  it('turns on the spot when slow and with bank when fast', () => {
    const b = helicopter({ y: 100 }), c = b.vehicle.controls;
    b.run(1);
    c.yaw = -1;
    b.run(1);
    expect(b.craft.frame.yaw).toBeLessThan(-0.8);
    expect(Math.abs(b.craft.frame.roll)).toBeLessThan(5 * DEG);
    c.yaw = 0;
    c.pitch = -1;
    b.run(20);
    c.yaw = -1;
    b.run(4);
    expect(b.craft.frame.roll).toBeGreaterThan(20 * DEG);
  });

  it('lands on a roof and stays there', () => {
    const b = helicopter({ y: 45 }), c = b.vehicle.controls;
    b.block(0, 30, 0, 12);
    c.collective = -1;
    b.run(12);
    c.collective = 0;
    b.run(5);
    expect(b.craft.grounded).toBe(true);
    expect(b.craft.frame.origin.y).toBeCloseTo(30, 1);
    expect(b.vehicle.health).toBe(1000);
  });

  it('needs less power near the ground', () => {
    const power = (y: number) => {
      const b = helicopter({ y });
      b.run(8);
      return b.craft.power;
    };
    expect(power(0.8)).toBeLessThan(power(40) * 0.96);
  });

  it('comes down on a windmilling rotor when the engine is dead, slow enough to live', () => {
    const b = helicopter({ y: 120 });
    b.vehicle.health = 150;
    let sink = 0;
    b.run(40, (h) => {
      if (h.height > 0.2) sink = -h.frame.velocity.y;
      return h.grounded;
    });
    expect(b.craft.grounded).toBe(true);
    expect(sink).toBeLessThan(3);
  });

  it('turns round itself without its tail rotor', () => {
    const b = helicopter({ y: 100 }), f = b.craft.frame;
    b.run(2);
    b.craft.strike([f.origin.x, f.origin.y + 1.5, f.origin.z + 5], 9000);
    b.run(4);
    expect(b.craft.health.tail).toBeLessThan(0.4);
    expect(Math.abs(f.spin.y)).toBeGreaterThan(0.6);
  });
});

describe('first lesson', () => {
  const keys = {
    throttle: ['+KeyW', '+PadRT'], brake: ['+KeyS', '+PadLT'], pitch: ['+ArrowDown', '-ArrowUp', '-PadLY'], roll: ['+KeyD', '-KeyA', '+PadLX'], yaw: ['+KeyQ', '-KeyE', '+PadLB', '-PadRB'], collective: ['+KeyW', '-KeyS', '+PadRT', '-PadLT'],
  };
  const input = (device: InputService['device']) => ({ device, bindings: () => keys, keyLabel: (k: string) => k.replace(/^Key|^Pad/, '') }) as unknown as InputService;

  it('names the keys of the device in the hand, and wheels only where they fold', () => {
    const plane = lesson('plane', false, false, input('keyboard'));
    expect(plane.tr).toContain('W ile gazı aç');
    expect(plane.tr).toContain('A / D');
    expect(plane.tr).not.toContain('{gear}');
    expect(lesson('plane', true, true, input('gamepad')).en).toMatch(/throttle with RT.*on the water.*LX to bank.*\{gear\}/);
    expect(lesson('helicopter', false, false, input('gamepad')).tr).toContain('LB / RB dön');
    expect(lesson('helicopter', false, false, input('touch')).tr).not.toContain('?');
  });
});

describe('moving parts of the models from the kit', () => {
  const fit = (vehicle: Vehicle, draw: (b: ModelBuilderApi) => void): ((name: string) => Object3D) => {
    const root = new Group(), nodes = new Map<string, Object3D>([['root', root]]);
    for (const n of buildModel(draw).nodes) {
      if (n.name === 'root') continue;
      const o = new Object3D();
      o.position.fromArray(n.position);
      o.rotation.set(...n.rotation);
      nodes.get(n.parent ?? 'root')!.add(o);
      nodes.set(n.name, o);
    }
    Object.assign(vehicle, { model: { root, node: (name: string) => nodes.get(name) } as unknown as ModelInstance });
    return (name) => {
      const o = nodes.get(name);
      if (!o) throw new Error(`no node ${name}`);
      o.updateWorldMatrix(true, false);
      return o;
    };
  };
  /** Metres the trailing edge of a surface goes down. */
  const drop = (o: Object3D, before: Object3D) => before.localToWorld(before.position.clone().set(0, 0, 0.3)).y - o.localToWorld(o.position.clone().set(0, 0, 0.3)).y;

  it('moves the surfaces of the trainer the right way and blurs its propeller', () => {
    const b = plane(TRAINER_DEF, { y: 400, speed: 55 }), node = fit(b.vehicle, (m) => highWingTrainer(m)), parts = new MovingParts(b.vehicle);
    const names = ['aileron.l', 'aileron.r', 'elevator.left', 'elevator.right', 'flap.l', 'flap.r'], rest = new Map(names.map((n) => [n, node(n).clone()]));
    for (const [n, o] of rest) o.applyMatrix4(node(n).parent!.matrixWorld);
    const down = (n: string) => {
      const o = rest.get(n)!;
      o.updateMatrixWorld();
      return drop(node(n), o);
    };
    Object.assign(b.vehicle.controls, { throttle: 1, pitch: 0.8, roll: 0.8 });
    b.run(0.4);
    parts.update(b.craft, 1 / 60);
    // Stick back and to the right: elevators up, left aileron down, right one up.
    expect(down('elevator.left')).toBeLessThan(-0.01);
    expect(down('elevator.right')).toBeLessThan(-0.01);
    expect(down('aileron.l')).toBeGreaterThan(0.01);
    expect(down('aileron.r')).toBeLessThan(-0.01);
    expect(node('prop.blur').scale.x).toBe(HIDDEN_SCALE);
  });

  it('turns both rotors of the helicopter and shows their veils only at speed', () => {
    const b = helicopter({ y: 60 }), node = fit(b.vehicle, (m) => newsHelicopter(m)), parts = new MovingParts(b.vehicle), before = node('rotor.main').quaternion.clone();
    b.craft.rotor = 0.3;
    parts.update(b.craft, 1 / 60);
    expect(node('rotor.main').quaternion.angleTo(before)).toBeGreaterThan(0.05);
    expect(node('rotor.main.blur').scale.x).toBe(1);
    b.craft.rotor = 1;
    parts.update(b.craft, 1 / 60);
    expect(node('rotor.main.blur').scale.x).toBe(HIDDEN_SCALE);
    expect(node('rotor.tail.blur').scale.x).toBe(HIDDEN_SCALE);
  });
});

describe('height above the ground', () => {
  it.each([['plane', () => plane(TRAINER_DEF)], ['helicopter', () => helicopter()]] as const)('follows a %s that a script holds in the air', (_, make) => {
    const b = make();
    b.run(0.1);
    b.vehicle.mode = 'kinematic';
    b.vehicle.body.setTranslation({ x: 0, y: 190, z: 0 }, true);
    b.world.step();
    b.run(0.1);
    expect((b.craft as { height: number }).height).toBeGreaterThan(180);
  });
});
