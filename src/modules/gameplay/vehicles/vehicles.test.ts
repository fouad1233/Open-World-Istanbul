import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { EntityRef, Vehicle, Vec3 } from '@contracts';
import type { VehicleActor } from './actor.ts';
import { crashLoss, runOverHarm } from './damage.ts';
import { shine } from './lamps.ts';
import { buildVehicle } from './model-parts.ts';
import { layOn, pitchOf, rollOf, setTurn, turn, unturn, yawOf } from './quat.ts';
import { aboutToHit } from './takeover.ts';
import { bend } from './view/dents.ts';
import { VehicleSystem } from './system.ts';
import { openYard, SEDAN, type TestYard } from './yard.ts';

const wall = (z: number) => [{ shape: 'box' as const, center: [0, -1, 0] as Vec3, halfExtents: [3000, 1, 3000] as Vec3 }, { shape: 'box' as const, center: [0, 2, z] as Vec3, halfExtents: [40, 3, 1] as Vec3 }];

describe('pure parts', () => {
  it('turns and lays on slopes', () => {
    const q = { x: 0, y: 0, z: 0, w: 1 }, p = { x: 0, y: 0, z: 0 };
    turn(setTurn(q, Math.PI / 2), 0, 0, -1, p);
    expect(p.x).toBeCloseTo(-1);
    expect(yawOf(setTurn(q, 1.2, 0.2, 0.1))).toBeCloseTo(1.2, 5);
    setTurn(q, -2, 0.4, -0.7);
    expect([yawOf(q), pitchOf(q), rollOf(q)].map((x) => +x.toFixed(5))).toEqual([-2, 0.4, -0.7]);
    turn(setTurn(q, 0, 0.3), 0, 0, -1, p);
    expect(p.y).toBeCloseTo(Math.sin(0.3));
    turn(setTurn(q, 0, 0, 0.3), 1, 0, 0, p);
    expect(p.y).toBeCloseTo(-Math.sin(0.3));
    // Up axis of the vehicle = normal of the slope, whatever the heading.
    for (const yaw of [0, 1, 2.5, -2]) {
      const n = [0.2, 1, -0.1] as Vec3, l = Math.hypot(...n);
      turn(layOn(q, yaw, n), 0, 1, 0, p);
      expect(p.x).toBeCloseTo(n[0] / l, 4);
      expect(p.z).toBeCloseTo(n[2] / l, 4);
      expect(yawOf(q)).toBeCloseTo(yaw, 1);
    }
    unturn(q, ...([p.x, p.y, p.z] as Vec3), p);
    expect(p.y).toBeCloseTo(1);
  });

  it('takes lamps out of the model and keeps the rest', () => {
    const near = buildVehicle(SEDAN, 0), far = buildVehicle(SEDAN, 1);
    expect(near.lamps.map((l) => l.kind).sort()).toEqual(['head', 'head', 'left', 'right', 'tail', 'tail']);
    expect(near.lamps.find((l) => l.kind === 'left')!.position[0]).toBeLessThan(0);
    expect(near.lamps.find((l) => l.kind === 'head')!.facing).toBe(-1);
    expect(near.data.nodes.map((n) => n.name)).toContain('door.fl/glass');
    expect(far.data.nodes).toHaveLength(1);
    expect(far.lampMesh!.indices.length).toBe(near.lampMesh!.indices.length);
  });

  it('switches lamps', () => {
    const p = new Float32Array(7), v = { lights: 'off', gear: 1, engineOn: true, siren: false, braking: true, indicators: 'left', alarm: false } as const;
    shine(v, 0, 0, 1, p);
    expect(p[1]).toBeGreaterThan(1);
    expect(p[2]).toBe(1);
    expect(p[3]).toBe(0);
    shine({ ...v, siren: true }, 0.02, 0, 1, p);
    expect(p[5]).toBe(1);
    expect(p[6]).toBe(0);
  });

  it('sees hits coming but lets cars pass each other', () => {
    const car = (x: number, z: number, yaw: number, vz: number) => ({ position: { x, y: 0, z }, velocity: { x: 0, y: 0, z: vz }, yaw, def: SEDAN });
    expect(aboutToHit(car(0, 0, 0, -20), car(2.2, -4, Math.PI, 20))).toBe(false);
    expect(aboutToHit(car(0, 0, 0, -20), car(0.5, -6, Math.PI, 20))).toBe(true);
    expect(aboutToHit(car(0, 0, 0, -20), car(0, -8, Math.PI / 2, 0))).toBe(false);
  });

  it('bends metal inwards, only near the blow and never too deep', () => {
    const n = 21, rest = new Float32Array(n * n * 3), normals = new Float32Array(n * n * 3);
    for (let i = 0; i < n * n; i++) {
      rest.set([(i % n) * 0.1 - 1, Math.floor(i / n) * 0.1 - 1, 0], i * 3);
      normals[i * 3 + 2] = -1;
    }
    const p = rest.slice(), blow = { at: { x: 0, y: 0, z: 0 }, way: { x: 0, y: 0, z: 1 }, radius: 0.6, depth: 0.2 };
    for (let i = 0; i < 10; i++) bend(p, normals, rest, blow, 0.25);
    const middle = Math.floor((n * n) / 2) * 3;
    expect(p[middle + 2]).toBeGreaterThan(0.1);
    for (let i = 0; i < p.length; i += 3) expect(Math.hypot(p[i]! - rest[i]!, p[i + 1]! - rest[i + 1]!, p[i + 2]! - rest[i + 2]!)).toBeLessThan(0.27);
    expect(p[2]).toBe(0);
    expect(normals.every(Number.isFinite)).toBe(true);
  });

  it('is fair: parking bumps are free, 100 km/h into a wall is nearly the end', () => {
    expect(crashLoss(1)).toBe(0);
    expect(crashLoss(50 / 3.6)).toBeGreaterThan(150);
    expect(crashLoss(50 / 3.6)).toBeLessThan(300);
    expect(crashLoss(100 / 3.6)).toBeGreaterThan(650);
    expect(crashLoss(100 / 3.6)).toBeLessThan(900);
    expect(runOverHarm(2)).toBe(0);
    expect(runOverHarm(45 / 3.6)).toBeGreaterThan(95);
  });
});

describe('in the yard', () => {
  let yard: TestYard;
  beforeEach(async () => {
    yard = await openYard({ ground: wall(-60) });
  });
  afterEach(() => yard.kernel.dispose());
  const spawn = async (id: string, at: Vec3, extra: object = {}): Promise<VehicleActor> => yard.vehicles.spawn(id, { position: at, yaw: 0, ...extra });

  it('broken definitions are set aside, the others still spawn', async () => {
    await expect(spawn('nan', [0, 0, 0])).rejects.toThrow('mass');
    await expect(spawn('bad', [0, 0, 0])).rejects.toThrow('no idea how');
    await expect(spawn('bad', [0, 0, 0])).rejects.toThrow('out of order');
    expect([...yard.vehicles.broken.keys()].sort()).toEqual(['bad', 'nan']);
    expect((await spawn('sedan', [0, 0, 0])).alive).toBe(true);
  });

  it('a parked car sleeps, wakes when it is hit, and sleeps again', async () => {
    const parked = await spawn('sedan', [0, 0, -10], { mode: 'parked' }), car = await spawn('sedan', [0, 0, 0]);
    yard.run(1);
    expect(parked.body.isSleeping()).toBe(true);
    expect(parked.position.z).toBeCloseTo(-10, 3);
    car.body.setLinvel({ x: 0, y: 0, z: -10 }, true);
    const crashes: number[] = [];
    yard.ctx.events.on('vehicle:crash', (c) => crashes.push(c.impulse));
    yard.run(1.2);
    expect(parked.mode).toBe('dynamic');
    expect(parked.position.z).toBeLessThan(-10.5);
    expect(crashes.length).toBeGreaterThan(0);
    expect(car.health).toBeLessThan(1000);
    yard.run(8);
    expect(parked.mode).toBe('parked');
    expect(Math.abs(parked.position.y)).toBeLessThan(0.05);
  });

  it('changes from led to physics and back without a jump', async () => {
    const v = await spawn('sedan', [0, 0, 40], { mode: 'kinematic' });
    let z = 40, last = 40;
    yard.run(1, () => v.place([0, 0, (z -= 15 / 60)], 0, [0, 0, -15]));
    expect(v.speed).toBeCloseTo(15, 1);
    expect(v.rpm).toBeGreaterThan(900);
    last = v.position.z;
    v.mode = 'dynamic';
    let jump = 0;
    yard.run(0.5, () => {
      const step = last - v.position.z;
      if (step) jump = Math.max(jump, Math.abs(step - 0.25));
      last = v.position.z;
    });
    expect(jump).toBeLessThan(0.05);
    expect(v.speed).toBeGreaterThan(13);
    expect(Math.abs(v.position.y)).toBeLessThan(0.05);
    v.mode = 'kinematic';
    z = v.position.z;
    yard.run(0.5, () => v.place([0, 0, (z -= 0.25)], 0, [0, 0, -15]));
    expect(v.position.z).toBeCloseTo(z, 1);
  });

  it('a led car becomes a real one just before it is hit, and both feel it', async () => {
    const traffic = await spawn('sedan', [0, 0, -20], { mode: 'kinematic' }), car = await spawn('sedan', [0.4, 0, 20]);
    const modes: string[] = [];
    yard.ctx.events.on('vehicle:mode', ({ vehicle, mode }) => modes.push(`${vehicle === traffic ? 'traffic' : 'car'} ${mode}`));
    car.body.setLinvel({ x: 0, y: 0, z: -16 }, true);
    let z = -20;
    yard.run(2, () => traffic.mode === 'kinematic' && traffic.place([0, 0, (z += 10 / 60)], Math.PI, [0, 0, 10]));
    expect(modes[0]).toBe('traffic dynamic');
    expect(traffic.health).toBeLessThan(900);
    expect(car.health).toBeLessThan(900);
  });

  it('a led car that brushes a parked one leaves it where it is; a bump of traffic never burns it', async () => {
    const parked = await yard.vehicles.spawn('sedan', { position: [60, 0, 60], yaw: 0, mode: 'parked' }), led = await yard.vehicles.spawn('sedan', { position: [61.7, 0, 70], yaw: 0, mode: 'kinematic', tags: ['traffic'] });
    let z = 70;
    yard.run(4, () => led.place([61.7, 0, (z -= 5 / 60)], 0, [0, 0, -5]));
    expect(parked.mode).toBe('parked');
    expect(Math.hypot(parked.position.x - 60, parked.position.z - 60)).toBeLessThan(0.05);
    led.health = 260;
    led.mode = 'dynamic';
    led.body.setLinvel({ x: 0, y: 0, z: -30 }, true);
    const other = await yard.vehicles.spawn('sedan', { position: [61.7, 0, led.position.z - 7], yaw: 0, mode: 'dynamic', tags: ['traffic'] });
    yard.run(1);
    expect(Math.abs(other.velocity.z)).toBeGreaterThan(2);
    expect(led.burning || other.burning).toBe(false);
    for (const v of [parked, led, other]) yard.vehicles.despawn(v);
  });

  it('getting in starts the engine, getting out finds a free place', async () => {
    const v = await spawn('sedan', [0, 0, 0], { mode: 'parked' }), me = yard.person('player', [-2, 0, 0]), stolen: Array<EntityRef | null> = [];
    yard.ctx.events.on('vehicle:stolen', ({ from }) => stolen.push(from));
    expect(yard.vehicles.enter(me, v, 'driver')).toBe(true);
    expect(v.mode).toBe('dynamic');
    expect(v.engineOn).toBe(true);
    expect(v.driver).toBe(me);
    expect(stolen).toEqual([null]);
    expect(yard.vehicles.vehicleOf(me)).toBe(v);
    v.controls.throttle = 1;
    yard.run(2);
    expect(v.speed).toBeGreaterThan(5);
    const out = yard.vehicles.leave(me)!;
    expect(out[0]).toBeCloseTo(-1.45, 1);
    expect(out[1]).toBeCloseTo(0, 1);
    expect(v.driver).toBeNull();
    expect(v.engineOn).toBe(false);
    // The second time it is no theft any more.
    yard.vehicles.enter(me, v, 'driver');
    expect(stolen).toHaveLength(1);
  });

  it('gets out on the other side when a wall is in the way', async () => {
    yard.ctx.services.get('physics').addStatic([{ shape: 'box', center: [-1.4, 1, 0], halfExtents: [0.3, 1.5, 5] }], { position: [0, 0, 0], yaw: 0 });
    const v = await spawn('sedan', [0, 0, 0], { mode: 'parked' }), me = yard.person('player');
    yard.run(0.1);
    yard.vehicles.enter(me, v, 'driver');
    expect(yard.vehicles.leave(me)![0]).toBeGreaterThan(1);
  });

  it('a figure leans with the motorcycle and knows what it sits on', async () => {
    const moto = await spawn('moto', [0, 0, 0]), handle = { position: { x: 0, y: 0, z: 0 }, yaw: 0, tilt: { pitch: 0, roll: 0 }, mount: null as string | null, animation: '', play(a: string) { this.animation = a; } };
    const npc = Object.assign(yard.person('npc'), { handle });
    yard.vehicles.enter(npc, moto, 'driver');
    expect([handle.mount, handle.animation]).toEqual(['motorcycle', 'sit-ride']);
    moto.controls.throttle = 1;
    yard.run(2.5);
    Object.assign(moto.controls, { throttle: 0.3, steer: 1 });
    yard.run(1);
    expect(handle.tilt.roll).toBeGreaterThan(0.3);
    // The hips stay over the saddle: seen from above they are where the lean puts them.
    const hips = turn(moto.turn, 0, 0.8, 0.1, { x: 0, y: 0, z: 0 }), up = turn(moto.turn, 0, 0.8, 0, { x: 0, y: 0, z: 0 });
    expect(handle.position.x + up.x).toBeCloseTo(moto.position.x + hips.x, 1);
    expect(handle.position.z + up.z).toBeCloseTo(moto.position.z + hips.z, 1);
    yard.vehicles.leave(npc);
    expect([handle.mount, handle.tilt.roll]).toEqual([null, 0]);
  });

  it('a figure that can only stand upright keeps its hips on the saddle and never sits above an overturned car', async () => {
    const played: string[] = [], figure = () => ({ position: { x: 0, y: 0, z: 0 }, yaw: 0, play: (a: string) => void played.push(a), playClip: (c: string) => void played.push(c) });
    const moto = await spawn('moto', [0, 0, 0]), rider = Object.assign(yard.person('npc'), { handle: figure() });
    yard.vehicles.enter(rider, moto, 'driver');
    expect(played).toEqual(['sit-ride.motorcycle']);
    moto.controls.throttle = 1;
    yard.run(2.5);
    Object.assign(moto.controls, { throttle: 0.3, steer: 1 });
    yard.run(1);
    const hips = turn(moto.turn, 0, 0.8, 0.1, { x: 0, y: 0, z: 0 }), p = rider.handle.position;
    expect(Math.hypot(p.x - moto.position.x - hips.x, p.y + 0.8 - moto.position.y - hips.y, p.z - moto.position.z - hips.z)).toBeLessThan(0.02);
    const car = await spawn('sedan', [40, 0, 0]), driver = Object.assign(yard.person('npc'), { handle: figure() });
    yard.vehicles.enter(driver, car, 'driver');
    car.body.setTranslation({ x: 40, y: 2.2, z: 0 }, true);
    car.body.setRotation({ x: 0, y: 0, z: 1, w: 0 }, true);
    yard.run(3);
    // Sitting is 1.2 m tall: everything between the lining and the wheels, which are up now.
    expect(driver.handle.position.y).toBeGreaterThan(-0.1);
    expect(driver.handle.position.y).toBeLessThan(0.35);
  });

  it('pulls the driver out: the victim is named, and stands in the street', async () => {
    const v = await spawn('sedan', [0, 0, 0], { mode: 'kinematic' }), npc = yard.person('npc'), me = yard.person('player');
    let from: EntityRef | null | undefined;
    yard.ctx.events.on('vehicle:stolen', (e) => (from = e.from));
    yard.vehicles.enter(npc, v, 'driver');
    expect(from).toBeUndefined();
    expect(yard.vehicles.enter(me, v, 'driver')).toBe(false);
    // Whoever hears the event puts a pedestrian where the figure stands: beside the car, not on the seat.
    const handle = { position: { x: 0, y: 0, z: 0 }, yaw: 0, play() {} };
    let stands = 0;
    Object.assign(npc, { handle });
    yard.ctx.events.on('vehicle:left', () => (stands = Math.abs(handle.position.x)));
    expect(yard.vehicles.leave(npc)).not.toBeNull();
    expect(stands).toBeGreaterThan(1.1);
    expect(yard.vehicles.enter(me, v, 'driver')).toBe(true);
    expect(from).toBe(npc);
  });

  it('locked: the window breaks and most cars howl; owned: no theft', async () => {
    const me = yard.person('player');
    let howls = 0, thefts = 0;
    yard.ctx.events.on('vehicle:alarm', ({ active }) => (howls += active ? 1 : 0));
    yard.ctx.events.on('vehicle:stolen', () => thefts++);
    for (let i = 0; i < 12; i++) {
      const v = await spawn('sedan', [i * 4, 0, 0], { mode: 'parked', seed: i, tags: ['locked', 'owned'] });
      yard.vehicles.enter(me, v, 'driver');
      expect(v.locked).toBe(false);
    }
    expect(howls).toBeGreaterThan(4);
    expect(howls).toBeLessThan(12);
    expect(thefts).toBe(0);
  });

  it('burns for some seconds before it explodes, and takes a neighbour with it', async () => {
    const v = await spawn('sedan', [0, 0, 0], { mode: 'parked' }), other = await spawn('sedan', [3, 0, 0], { mode: 'parked' }), npc = yard.person('npc', [-4, 0, 0]);
    const blown: Vehicle[] = [];
    yard.ctx.events.on('vehicle:exploded', ({ vehicle }) => blown.push(vehicle));
    v.health = 149;
    let warning = 0;
    yard.run(12, (t) => (blown.length ? undefined : (warning = t)));
    expect(warning).toBeGreaterThan(6);
    expect(warning).toBeLessThan(9);
    expect(blown[0]).toBe(v);
    expect(v.alive).toBe(false);
    expect(other.health).toBeLessThan(500);
    expect(npc.harm).toBeGreaterThan(30);
    expect(v.position.y).toBeGreaterThan(-0.4);
    // Repair puts it on its wheels, also from the roof, and does not drop it from there.
    v.body.setRotation({ x: 0, y: 0, z: 1, w: 0 }, true);
    v.body.setTranslation({ x: v.position.x, y: 1.45, z: v.position.z }, true);
    yard.run(1);
    v.repair();
    expect(v.alive).toBe(true);
    let high = 0;
    yard.run(1, () => (high = Math.max(high, Math.abs(v.position.y))));
    expect(high).toBeLessThan(0.4);
    expect(turn(v.turn, 0, 1, 0, { x: 0, y: 0, z: 0 }).y).toBeGreaterThan(0.98);
  });

  it('hurts people it runs over, once, and only in front', async () => {
    const v = await spawn('sedan', [0, 0, 20]), front = yard.person('npc', [0.5, 0, 5]), beside = yard.person('npc', [1.4, 0, 5]);
    v.body.setLinvel({ x: 0, y: 0, z: -14 }, true);
    yard.run(1.5);
    expect(front.harm).toBeGreaterThan(80);
    expect(front.harm).toBeLessThan(160);
    expect(beside.harm).toBe(0);
  });

  it('a wall at 100 km/h breaks the car but not at once; the rider of a motorcycle flies', async () => {
    const v = await spawn('sedan', [10, 0, -48]);
    v.body.setLinvel({ x: 0, y: 0, z: -28 }, true);
    yard.run(4);
    expect(v.health).toBeGreaterThan(0);
    expect(v.health).toBeLessThan(420);
    const moto = await spawn('moto', [-10, 0, -40]), npc = yard.person('npc');
    yard.vehicles.enter(npc, moto, 'driver');
    let thrown: Vec3 | null = null;
    yard.ctx.events.on('vehicle:thrown', (e) => (thrown = e.velocity));
    moto.body.setLinvel({ x: 0, y: 0, z: -22 }, true);
    yard.run(2.5);
    expect(thrown![2]).toBeLessThan(-8);
    expect(moto.driver).toBeNull();
    expect(npc.harm).toBeGreaterThan(20);
  });
});

describe('at sea', () => {
  it('floats, then sinks; the engine drowns', async () => {
    const yard = await openYard({ ground: [{ shape: 'box', center: [0, -41, 0], halfExtents: [500, 1, 500] }] });
    const v = await yard.vehicles.spawn('sedan', { position: [0, 1, 0], yaw: 0 }), me = yard.person('player');
    yard.vehicles.enter(me, v, 'driver');
    let sinking = 0, time = 0;
    yard.ctx.events.on('vehicle:sinking', () => (sinking = time));
    const y: number[] = [];
    yard.run(30, (t) => {
      time = t;
      if (Math.abs(t % 1) < 0.01) y.push(v.position.y);
    });
    expect(sinking).toBeGreaterThan(1);
    expect(sinking).toBeLessThan(6);
    expect(y[4]).toBeGreaterThan(-1.3);
    expect(y[29]).toBeLessThan(-5);
    expect(v.engineOn).toBe(false);
    yard.kernel.dispose();
  });

  it('leaves vehicles on low ground and in a tunnel below the sea alone', async () => {
    const yard = await openYard({ ground: [{ shape: 'box', center: [0, -41, 0], halfExtents: [500, 1, 500] }] }), physics = yard.ctx.services.get('physics');
    const v = await yard.vehicles.spawn('sedan', { position: [0, -39.9, 0], yaw: 0 }), me = yard.person('player');
    physics.setUnderground!(v.body, true);
    yard.vehicles.enter(me, v, 'driver');
    yard.run(4, () => (v.controls.throttle = 1));
    expect(v.submerged).toBe(0);
    expect(v.engineOn).toBe(true);
    expect(v.speed).toBeGreaterThan(8);
    yard.kernel.dispose();
  });

  it('a leaning bike on a road at sea level falls asleep on its stand', async () => {
    const yard = await openYard(), bike = await yard.vehicles.spawn('moto', { position: [0, 0.05, 0], yaw: 0 });
    yard.run(4);
    expect(bike.mode).toBe('parked');
    yard.kernel.dispose();
  });
});

describe('sixty vehicles', () => {
  it.each([false, true])('25 led, 6 driven with full physics, 29 parked cost little (pictures: %s)', async (pictures) => {
    const yard = await openYard({ pictures }), led: VehicleActor[] = [], driven: VehicleActor[] = [];
    for (let i = 0; i < 60; i++) {
      const v = await yard.vehicles.spawn('sedan', { position: [(i % 10) * 8, 0, Math.floor(i / 10) * 12], yaw: 0, mode: i < 25 ? 'kinematic' : i < 31 ? 'dynamic' : 'parked' });
      if (v.mode === 'kinematic') led.push(v);
      if (v.mode !== 'dynamic') continue;
      driven.push(v);
      yard.vehicles.enter(yard.person('npc'), v, 'driver');
      // In circles, so that every tyre works.
      Object.assign(v.controls, { throttle: 0.5, steer: 0.5 });
    }
    // In the street among them: about a third with all details.
    yard.camera.position.set(36, 1.7, 40);
    yard.run(1);
    await new Promise((r) => setTimeout(r, 200));
    let spent = 0;
    const V = yard.vehicles, samples: number[] = [];
    const time = (work: () => void): void => {
      const a = performance.now();
      work();
      spent += performance.now() - a;
    };
    const { fixedUpdate, postFixedUpdate, update, lateUpdate } = VehicleSystem.prototype;
    V.fixedUpdate = (dt) => time(() => fixedUpdate.call(V, dt));
    V.postFixedUpdate = (dt) => time(() => postFixedUpdate.call(V, dt));
    V.update = (dt) => time(() => update.call(V, dt));
    V.lateUpdate = (dt) => time(() => lateUpdate.call(V, dt));
    yard.run(5, () => {
      samples.push(spent);
      spent = 0;
      time(() => led.forEach((v) => v.place([v.position.x, 0, v.position.z - 0.2], 0, [0, 0, -12])));
    });
    samples.sort((a, b) => a - b);
    const median = samples[samples.length >> 1]!;
    console.log(`60 vehicles, pictures ${pictures} (${yard.stage?.counts.join('/') ?? '-'}): median ${median.toFixed(2)} ms, 90 % below ${samples[Math.floor(samples.length * 0.9)]!.toFixed(2)} ms`);
    // Or it would be the price of standing still.
    for (const v of driven) {
      expect(v.mode).toBe('dynamic');
      expect(v.speed).toBeGreaterThan(3);
    }
    // The median, because on a shared machine the mean measures the neighbours.
    expect(median).toBeLessThan(2);
    yard.kernel.dispose();
  });
});
